import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { Vector3, type Group, type PerspectiveCamera } from 'three'
import type { OutfitEntry } from '../outfits'
import { drawTexture } from '../outfits/shared'
import type { Section } from '../sections'
import { clamp, reducedMotion, SERIF, useFontsReady } from './common'
import { Glass } from './Glass'
import { Figure } from './Figure'
import { Arch, FIGURE_RADIUS, HALL_CENTER_Z, LobbyRoom, OnCurve } from './LobbyRoom'
import { theme } from './theme'

const SPACING = 0.323 // radians between neighbouring figures
const FOV = 36
const HALF_FOV = Math.tan(((FOV / 2) * Math.PI) / 180)

/** Where everyone stands, and how much room the whole display takes up. */
interface Layout {
  angles: number[]
  halfWidth: number
  /** How far back the outermost figures stand. */
  z: number
}

function layOut(count: number): Layout {
  const angles = Array.from({ length: count }, (_, i) => (i - (count - 1) / 2) * SPACING)
  const last = angles[count - 1]
  return {
    angles,
    halfWidth: FIGURE_RADIUS * Math.sin(last) + 2.1,
    z: HALL_CENTER_Z - FIGURE_RADIUS * Math.cos(last),
  }
}

/** What dragging has changed. Kept outside React state because it updates every frame. */
interface Drag {
  /** Sideways steps in the lobby, for screens too narrow to show everyone. */
  pan: number
  /** How far the figure being viewed has been turned. */
  turn: number
}

/** Glides between the view of the whole lobby and a view of one figure. */
function CameraWalk({ layout, focus, drag }: { layout: Layout; focus: number | null; drag: RefObject<Drag> }) {
  const camera = useThree((s) => s.camera) as PerspectiveCamera
  const aspect = useThree((s) => s.size.width / s.size.height)
  const look = useRef<Vector3 | null>(null)
  const goal = useMemo(() => ({ position: new Vector3(), look: new Vector3() }), [])

  useFrame((_, dt) => {
    if (focus === null) {
      const distance = clamp(layout.halfWidth / (HALF_FOV * aspect), 12.5, 20)
      const hidden = Math.max(layout.halfWidth - distance * HALF_FOV * aspect, 0)
      drag.current.pan = clamp(drag.current.pan, -hidden, hidden)
      goal.position.set(drag.current.pan, 3, layout.z + distance)
      goal.look.set(drag.current.pan, 2.75, layout.z)
    } else {
      const angle = layout.angles[focus]
      const distance = Math.max(6.7, 1.3 / (HALF_FOV * aspect) + 0.8)
      const radius = FIGURE_RADIUS - distance
      goal.position.set(radius * Math.sin(angle), 2, HALL_CENTER_Z - radius * Math.cos(angle))
      goal.look.set(FIGURE_RADIUS * Math.sin(angle), 1.42, HALL_CENTER_Z - FIGURE_RADIUS * Math.cos(angle))
    }
    const k = !look.current || reducedMotion() ? 1 : 1 - Math.pow(0.02, dt)
    look.current ??= goal.look.clone()
    camera.position.lerp(goal.position, k)
    look.current.lerp(goal.look, k)
    camera.lookAt(look.current)
  })
  return null
}

/**
 * The hall stands still, so its shadows are only redrawn when something has changed.
 * That keeps the lobby smooth with this many detailed figures.
 */
export function StillShadows({ stale }: { stale: RefObject<number> }) {
  const gl = useThree((s) => s.gl)
  useEffect(() => {
    gl.shadowMap.autoUpdate = false
    return () => {
      gl.shadowMap.autoUpdate = true
    }
  }, [gl])
  useFrame(() => {
    if (stale.current > 0) {
      gl.shadowMap.needsUpdate = true
      stale.current--
    }
  })
  return null
}

/** The name above a figure, and the caption on its pedestal. */
function useLabels({ title, caption }: OutfitEntry, fontsReady: boolean) {
  const labels = useMemo(
    () => ({
      sign: drawTexture(1024, 160, (c) => {
        c.fillStyle = '#ffffff'
        c.textAlign = 'center'
        c.textBaseline = 'middle'
        c.font = `84px ${SERIF}`
        c.fillText(title, 512, 84, 800)
      }),
      captionText: drawTexture(1024, 288, (c) => {
        c.fillStyle = theme.ink
        c.textAlign = 'center'
        c.textBaseline = 'middle'
        c.font = '76px Inter, system-ui, sans-serif'
        c.fillText(caption, 512, 144, 1000)
      }),
    }),
    // Drawn again once the web font has arrived.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [title, caption, fontsReady],
  )
  useEffect(
    () => () => {
      labels.sign.dispose()
      labels.captionText.dispose()
    },
    [labels],
  )
  return labels
}

interface ExhibitProps {
  outfit: OutfitEntry
  index: number
  angle: number
  /** Figures are placed one at a time, so the page stays responsive while loading. */
  placed: boolean
  focused: boolean
  /** True in the view of the whole lobby, where the figure under the pointer is highlighted. */
  browsing: boolean
  fontsReady: boolean
  drag: RefObject<Drag>
  stale: RefObject<number>
  onPlaced: (index: number) => void
  onPick: (index: number) => void
}

function Exhibit({ outfit, index, angle, placed, focused, browsing, fontsReady, drag, stale, onPlaced, onPick }: ExhibitProps) {
  const labels = useLabels(outfit, fontsReady)
  const turntable = useRef<Group>(null)
  const [hovered, setHovered] = useState(false)
  const onReady = useCallback(() => onPlaced(index), [onPlaced, index])

  useFrame((_, dt) => {
    const group = turntable.current
    if (!group) return
    if (focused) {
      if (group.rotation.y === drag.current.turn) return
      group.rotation.y = drag.current.turn
    } else {
      if (group.rotation.y === 0) return
      // Turn back to face the room, by the shortest way round.
      const rest = Math.atan2(Math.sin(group.rotation.y), Math.cos(group.rotation.y))
      group.rotation.y = Math.abs(rest) < 0.002 || reducedMotion() ? 0 : rest * Math.pow(0.02, dt)
    }
    stale.current = 2
  })

  return (
    <>
      <Arch angle={angle} color={outfit.arch} />
      <OnCurve angle={angle} radius={FIGURE_RADIUS}>
        <mesh position={[0, 0.25, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[1, 1.05, 0.5, 64]} />
          <meshStandardMaterial color={theme.plinth} roughness={0.85} />
        </mesh>
        {/* The glass case, with a metal ring at the foot and the top */}
        <mesh position={[0, 1.82, 0]}>
          <cylinderGeometry args={[0.99, 0.99, 2.64, 64, 1, true]} />
          <Glass />
        </mesh>
        {[0.5, 3.14].map((y) => (
          <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.99, 0.008, 8, 96]} />
            <meshStandardMaterial color={theme.metal} roughness={0.3} metalness={0.5} />
          </mesh>
        ))}
        <mesh position={[0, 0.25, 0]}>
          <cylinderGeometry args={[1.018, 1.043, 0.27, 32, 1, true, -0.52, 1.04]} />
          <meshBasicMaterial map={labels.captionText} transparent toneMapped={false} />
        </mesh>
        {browsing && hovered && (
          <mesh position={[0, 0.008, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[1.12, 1.15, 96]} />
            <meshBasicMaterial color={theme.ink} toneMapped={false} />
          </mesh>
        )}
        <mesh position={[0, 3.46, -1.75]}>
          <planeGeometry args={[2.2, 0.344]} />
          <meshBasicMaterial map={labels.sign} transparent toneMapped={false} />
        </mesh>
        <group ref={turntable} position={[0, 0.5, 0]}>
          {placed && (
            <Figure look={outfit.look} onReady={onReady}>
              <outfit.Pieces />
            </Figure>
          )}
        </group>
        {/* A simple invisible shape catches the pointer, which is much faster than testing the figure itself. */}
        <mesh
          position={[0, 1.5, 0]}
          visible={false}
          onClick={(e) => {
            e.stopPropagation()
            if (e.delta < 6) onPick(index)
          }}
          onPointerOver={(e) => {
            e.stopPropagation()
            setHovered(true)
          }}
          onPointerOut={() => setHovered(false)}
        >
          <cylinderGeometry args={[1.1, 1.1, 3, 16]} />
        </mesh>
      </OnCurve>
    </>
  )
}

interface LobbyProps {
  section: Section
  /** Goes back out to the hallway. */
  onLeave: () => void
}

/** One exhibit: a curved hall with a section's figures on display. Pick a figure to walk up to it. */
export function Lobby({ section, onLeave }: LobbyProps) {
  const { outfits, title } = section
  const layout = useMemo(() => layOut(outfits.length), [outfits])
  const [focus, setFocus] = useState<number | null>(null)
  const [placing, setPlacing] = useState(0) // the figure being placed; everyone before it is done
  const fontsReady = useFontsReady()
  const drag = useRef<Drag>({ pan: 0, turn: 0 })
  const stale = useRef(3)
  const lastX = useRef<number | null>(null)

  const walkTo = useCallback((index: number | null) => {
    setFocus((current) => {
      if (current !== index) drag.current.turn = 0
      return index
    })
  }, [])

  const onPlaced = useCallback((index: number) => {
    stale.current = 3
    // A short pause lets the browser draw the new figure before starting the next.
    setTimeout(() => setPlacing((n) => Math.max(n, index + 1)), 30)
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (focus === null) {
        if (e.key === 'Escape') onLeave()
        return
      }
      if (e.key === 'Escape') walkTo(null)
      if (e.key === 'ArrowLeft') walkTo(Math.max(focus - 1, 0))
      if (e.key === 'ArrowRight') walkTo(Math.min(focus + 1, outfits.length - 1))
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [focus, walkTo, onLeave, outfits])

  const loading = placing < outfits.length
  return (
    <main
      className="viewport lobby"
      onPointerDown={(e) => (lastX.current = e.clientX)}
      onPointerMove={(e) => {
        if (lastX.current === null || e.buttons === 0) return
        const dx = e.clientX - lastX.current
        lastX.current = e.clientX
        if (focus === null) drag.current.pan -= dx * 0.018
        else drag.current.turn += dx * 0.012
      }}
      onPointerUp={() => (lastX.current = null)}
      onPointerCancel={() => (lastX.current = null)}
    >
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ position: [0, 3, 14], fov: FOV, near: 0.1, far: 80 }}
        style={{ touchAction: 'pan-y' }}
        onPointerMissed={() => walkTo(null)}
      >
        <StillShadows stale={stale} />
        <CameraWalk layout={layout} focus={focus} drag={drag} />
        <LobbyRoom stale={stale} title={title} figureAngles={layout.angles} fontsReady={fontsReady} />
        {outfits.map((outfit, i) => (
          <Exhibit
            key={outfit.name}
            outfit={outfit}
            index={i}
            angle={layout.angles[i]}
            placed={i <= placing}
            focused={focus === i}
            browsing={focus === null}
            fontsReady={fontsReady}
            drag={drag}
            stale={stale}
            onPlaced={onPlaced}
            onPick={walkTo}
          />
        ))}
      </Canvas>

      {/* For keyboards and screen readers: hidden until one of the buttons has focus. */}
      <nav className="exhibit-list" aria-label="Figurines">
        {outfits.map((outfit, i) => (
          <button key={outfit.name} aria-pressed={focus === i} onClick={() => walkTo(i)}>
            {outfit.title}
          </button>
        ))}
      </nav>

      <button className="back" onClick={() => (focus === null ? onLeave() : walkTo(null))}>
        ← Back to {focus === null ? 'hallway' : section.name === 'all' ? 'everyone' : title}
      </button>
      <p className="hint" role="status">
        {loading
          ? `Placing the figurines… ${placing + 1} of ${outfits.length}`
          : focus === null
            ? 'Click a figurine to walk up to it'
            : 'Drag to turn the figurine'}
      </p>
    </main>
  )
}
