import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react'
import { BackSide, Path, Shape, QuadraticBezierCurve3, Vector3, type Group, type PerspectiveCamera } from 'three'
import { drawTexture } from '../outfits/shared'
import { SECTIONS, type Section } from '../sections'
import { clamp, reducedMotion, SERIF, useFontsReady } from './common'
import { Figure } from './Figure'
import { Glass } from './Glass'
import { Floor } from './Floor'
import { StillShadows } from './Lobby'
import { Plant } from './Plant'
import { Spot } from './Spot'
import { theme } from './theme'

// The hallway runs away from the viewer along -z, with doors on both sides.
const HALF_WIDTH = 3.4
const HEIGHT = 5.4
const WALL_THICKNESS = 0.3
const DOOR_WIDTH = 2.4
const DOOR_HEIGHT = 3.3
const ROW_SPACING = 4.6 // between one pair of doors and the next
const NEAR_END = 30 // behind the viewer
const ROWS = Math.ceil(SECTIONS.length / 2)
const FAR_END = -(ROWS - 1) * ROW_SPACING - 5.2
const LENGTH = NEAR_END - FAR_END

const SKYLIGHT = 3.4 // width

const EYE = 1.95
const WALK_SECONDS = 1.7

type Side = -1 | 1
const sideOf = (index: number): Side => (index % 2 ? 1 : -1)
const doorZ = (index: number) => -Math.floor(index / 2) * ROW_SPACING

/** Places something on a side wall. Inside, +z points into the hallway and x runs along the wall. */
function OnWall({ side, z = 0, children }: { side: Side; z?: number; children: ReactNode }) {
  return (
    <group position={[side * HALF_WIDTH, 0, z]} rotation={[0, (-side * Math.PI) / 2, 0]}>
      {children}
    </group>
  )
}

/** One long, thick wall, with an opening for each of its doors. */
function SideWall({ side }: { side: Side }) {
  const shape = useMemo(() => {
    const ends = [side * FAR_END, side * NEAR_END].sort((a, b) => a - b)
    const shape = new Shape()
    shape.moveTo(ends[0], 0).lineTo(ends[1], 0).lineTo(ends[1], HEIGHT).lineTo(ends[0], HEIGHT).closePath()
    SECTIONS.forEach((_, i) => {
      if (sideOf(i) !== side) return
      const x = side * doorZ(i)
      const r = DOOR_WIDTH / 2
      const hole = new Path()
      hole.moveTo(x - r, 0.001).lineTo(x + r, 0.001).lineTo(x + r, DOOR_HEIGHT).lineTo(x - r, DOOR_HEIGHT).closePath()
      shape.holes.push(hole)
    })
    return shape
  }, [side])

  return (
    <OnWall side={side}>
      <mesh position={[0, 0, -WALL_THICKNESS]} receiveShadow>
        <extrudeGeometry args={[shape, { depth: WALL_THICKNESS, bevelEnabled: false }]} />
        <meshStandardMaterial color={theme.wall} roughness={0.95} />
      </mesh>
    </OnWall>
  )
}

/** The outline of one door, hinged at x = 0. `inset` shrinks it evenly. */
function doorOutline<T extends Path>(path: T, inset: number): T {
  const right = DOOR_WIDTH / 2 - inset
  const top = DOOR_HEIGHT - inset
  path.moveTo(inset, inset).lineTo(right, inset).lineTo(right, top).lineTo(inset, top).closePath()
  return path
}

const GLASS = doorOutline(new Shape(), 0.04)
const FRAME = doorOutline(new Shape(), 0.005)
FRAME.holes.push(doorOutline(new Path(), 0.04))

/** One half of a glass double door in a slim bronze frame. */
function DoorLeaf() {
  return (
    <>
      <mesh position={[0, 0, -0.02]} castShadow>
        <extrudeGeometry args={[FRAME, { depth: 0.04, bevelEnabled: false }]} />
        <meshStandardMaterial color={theme.metal} roughness={0.5} metalness={0.2} />
      </mesh>
      <mesh>
        <shapeGeometry args={[GLASS]} />
        <Glass sheen={0.1} />
      </mesh>
      <mesh position={[DOOR_WIDTH / 2 - 0.11, 1.3, 0.07]}>
        <capsuleGeometry args={[0.018, 0.7, 6, 16]} />
        <meshStandardMaterial color={theme.metal} roughness={0.4} metalness={0.3} />
      </mesh>
    </>
  )
}

// The room behind each pair of doors reaches further down the hallway, the way the viewer looks in.
const ROOM_DEPTH = 2.5
const ROOM_WIDTH = 4.4
const ROOM_SHIFT = 1

/** What can be seen through the glass: a painted gallery, with one figure from the exhibit. */
function PreviewRoom({ section, index, placed, onPlaced }: PreviewProps) {
  const side = sideOf(index)
  const z = doorZ(index)
  const outfit = section.outfits.find((entry) => entry.name === section.preview) ?? section.outfits[0]
  const onReady = useCallback(() => onPlaced(index), [onPlaced, index])
  const figure: [number, number, number] = [side * (HALF_WIDTH + WALL_THICKNESS + 1.2), 0, z - 2.05]
  return (
    <>
      <mesh position={[side * (HALF_WIDTH + WALL_THICKNESS + ROOM_DEPTH / 2), 2, z - ROOM_SHIFT]}>
        <boxGeometry args={[ROOM_DEPTH, 4, ROOM_WIDTH]} />
        <meshStandardMaterial
          color={section.color}
          emissive={section.color}
          emissiveIntensity={theme.glow}
          roughness={0.95}
          side={BackSide}
        />
      </mesh>
      <mesh position={[side * (HALF_WIDTH + (ROOM_DEPTH + WALL_THICKNESS) / 2), 0.004, z - ROOM_SHIFT]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[ROOM_DEPTH + WALL_THICKNESS, ROOM_WIDTH]} />
        <meshStandardMaterial color={theme.galleryFloor} roughness={0.8} />
      </mesh>
      <Spot
        from={[side * (HALF_WIDTH + WALL_THICKNESS + 0.3), 3.8, z + 0.6]}
        to={[figure[0], 1.1, figure[2]]}
        intensity={60}
        angle={0.7}
      />
      <group position={figure} rotation={[0, Math.atan2(-figure[0], 8.6), 0]} scale={0.8}>
        <mesh position={[0, 0.2, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[1, 1.02, 0.4, 64]} />
          <meshStandardMaterial color={theme.plinth} roughness={0.85} />
        </mesh>
        {placed && (
          <group position={[0, 0.4, 0]}>
            <Figure look={outfit.look} onReady={onReady}>
              <outfit.Pieces />
            </Figure>
          </group>
        )}
      </group>
    </>
  )
}

interface PreviewProps {
  section: Section
  index: number
  placed: boolean
  onPlaced: (index: number) => void
}

/** The sign by a door. It faces down the hallway so it can be read from a distance. */
function DoorSign({ section, fontsReady }: { section: Section; fontsReady: boolean }) {
  const texture = useMemo(
    () =>
      drawTexture(1024, 320, (c) => {
        c.fillStyle = section.color
        c.fillRect(0, 0, 1024, 320)
        c.textAlign = 'center'
        c.textBaseline = 'middle'
        c.fillStyle = theme.ink
        c.font = `180px ${SERIF}`
        c.fillText(section.title, 512, 168, 920)
      }),
    // Drawn again once the web font has arrived.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [section, fontsReady],
  )
  useEffect(() => () => texture.dispose(), [texture])
  return (
    <>
      <mesh castShadow>
        <boxGeometry args={[1.6, 0.5, 0.04]} />
        <meshStandardMaterial color={section.color} roughness={0.8} />
      </mesh>
      <mesh position={[0, 0, 0.022]}>
        <planeGeometry args={[1.6, 0.5]} />
        <meshBasicMaterial map={texture} toneMapped={false} />
      </mesh>
    </>
  )
}

interface DoorwayProps {
  section: Section
  index: number
  ajar: boolean
  open: boolean
  fontsReady: boolean
  stale: RefObject<number>
  onHover: (over: boolean) => void
  onPick: () => void
}

function Doorway({ section, index, ajar, open, fontsReady, stale, onHover, onPick }: DoorwayProps) {
  const left = useRef<Group>(null)
  const right = useRef<Group>(null)
  const side = sideOf(index)
  const z = doorZ(index)

  useFrame((_, dt) => {
    if (!left.current || !right.current) return
    const goal = open ? 1.5 : ajar ? 0.4 : 0
    if (Math.abs(goal - left.current.rotation.y) < 0.001) return
    stale.current = 2
    const k = reducedMotion() ? 1 : 1 - Math.pow(open ? 0.01 : 0.004, dt)
    left.current.rotation.y += (goal - left.current.rotation.y) * k
    right.current.rotation.y = -left.current.rotation.y
  })

  return (
    <>
      <OnWall side={side} z={z}>
        {/* Doors, opening away from the hallway */}
        <group ref={left} position={[-DOOR_WIDTH / 2, 0, -WALL_THICKNESS + 0.03]}>
          <DoorLeaf />
        </group>
        <group ref={right} position={[DOOR_WIDTH / 2, 0, -WALL_THICKNESS + 0.03]}>
          <group scale={[-1, 1, 1]}>
            <DoorLeaf />
          </group>
        </group>
        {/* A simple invisible shape catches the pointer. */}
        <mesh
          position={[0, DOOR_HEIGHT / 2, 0.1]}
          visible={false}
          onClick={(e) => {
            e.stopPropagation()
            onPick()
          }}
          onPointerOver={(e) => {
            e.stopPropagation()
            onHover(true)
          }}
          onPointerOut={() => onHover(false)}
        >
          <boxGeometry args={[DOOR_WIDTH + 0.2, DOOR_HEIGHT, 0.3]} />
        </mesh>
      </OnWall>

      <group position={[side * (HALF_WIDTH - 0.8), 3.95, z]}>
        <DoorSign section={section} fontsReady={fontsReady} />
        <mesh
          visible={false}
          onClick={(e) => {
            e.stopPropagation()
            onPick()
          }}
          onPointerOver={(e) => {
            e.stopPropagation()
            onHover(true)
          }}
          onPointerOut={() => onHover(false)}
        >
          <boxGeometry args={[1.6, 0.5, 0.1]} />
        </mesh>
      </group>
    </>
  )
}

/** The far wall: the name, an oak bench and a plant. */
function EndWall({ fontsReady }: { fontsReady: boolean }) {
  const texture = useMemo(
    () =>
      drawTexture(2048, 480, (c) => {
        c.fillStyle = theme.ink
        c.textAlign = 'center'
        c.textBaseline = 'middle'
        c.font = `380px ${SERIF}`
        c.fillText('Amy Pang', 1024, 250, 2000)
      }),
    // Drawn again once the web font has arrived.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [fontsReady],
  )
  useEffect(() => () => texture.dispose(), [texture])
  return (
    <group position={[0, 0, FAR_END]}>
      <mesh position={[0, HEIGHT / 2, 0]} receiveShadow>
        <planeGeometry args={[HALF_WIDTH * 2, HEIGHT + 1]} />
        <meshStandardMaterial color={theme.wall} roughness={0.95} />
      </mesh>
      <mesh position={[0, 3, 0.02]}>
        <planeGeometry args={[4.8, 1.125]} />
        <meshBasicMaterial map={texture} transparent toneMapped={false} />
      </mesh>
      <mesh position={[0, 0.47, 0.8]} castShadow receiveShadow>
        <boxGeometry args={[2.5, 0.1, 0.6]} />
        <meshStandardMaterial color={theme.bench} roughness={0.7} />
      </mesh>
      {[-1.05, 1.05].map((x) => (
        <mesh key={x} position={[x, 0.21, 0.8]} castShadow receiveShadow>
          <boxGeometry args={[0.1, 0.42, 0.6]} />
          <meshStandardMaterial color={theme.bench} roughness={0.7} />
        </mesh>
      ))}
      <group position={[2.55, 0, 0.8]} scale={0.95}>
        <Plant />
      </group>
    </group>
  )
}

function HallwayRoom({ fontsReady, stale }: { fontsReady: boolean; stale: RefObject<number> }) {
  const middle = (NEAR_END + FAR_END) / 2
  return (
    <>
      <color attach="background" args={[theme.wall]} />
      <hemisphereLight args={theme.ambient} />
      {/* The ceiling casts no shadow, so this reads as daylight from above. */}
      <directionalLight
        position={[1.5, 12, 8]}
        intensity={theme.sun.intensity}
        color={theme.sun.color}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-9}
        shadow-camera-right={9}
        shadow-camera-top={12}
        shadow-camera-bottom={-12}
        shadow-camera-far={40}
        shadow-bias={-0.0004}
        shadow-normalBias={0.04}
      />

      <group position={[0, 0, middle]}>
        <Floor width={HALF_WIDTH * 2} length={LENGTH} stale={stale} />
      </group>

      {/* The ceiling, open along the middle to a long skylight crossed by slim white fins */}
      <mesh position={[0, HEIGHT + 0.22, middle]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[SKYLIGHT, LENGTH]} />
        <meshBasicMaterial color={theme.skylight} toneMapped={false} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[(s * (HALF_WIDTH + SKYLIGHT / 2)) / 2, HEIGHT + 0.25, middle]}>
          <boxGeometry args={[HALF_WIDTH - SKYLIGHT / 2, 0.5, LENGTH]} />
          <meshStandardMaterial color={theme.ceiling} roughness={0.95} />
        </mesh>
      ))}
      {Array.from({ length: Math.floor(LENGTH / 1.6) }, (_, i) => (
        <mesh key={i} position={[0, HEIGHT + 0.11, FAR_END + 0.8 + i * 1.6]}>
          <boxGeometry args={[SKYLIGHT, 0.22, 0.08]} />
          <meshStandardMaterial color={theme.ceiling} roughness={0.95} />
        </mesh>
      ))}

      {SECTIONS.map((section, i) => (
        <Spot
          key={section.name}
          from={[sideOf(i) * 0.6, HEIGHT - 0.1, doorZ(i) + 0.4]}
          to={[sideOf(i) * HALF_WIDTH, 1.8, doorZ(i)]}
          intensity={34}
          angle={0.7}
        />
      ))}
      <Spot from={[0, HEIGHT - 0.1, FAR_END + 3.6]} to={[0, 2.4, FAR_END]} intensity={75} angle={0.8} />

      <SideWall side={-1} />
      <SideWall side={1} />
      <EndWall fontsReady={fontsReady} />
    </>
  )
}

/** Stands where the nearest doors fit the screen, then walks through the chosen one. */
function CameraWalk({ entering, onArrive }: { entering: number | null; onArrive: () => void }) {
  const camera = useThree((s) => s.camera) as PerspectiveCamera
  const aspect = useThree((s) => s.size.width / s.size.height)
  const walk = useRef(0)

  // Tall screens get a wider lens, so both doors still fit.
  const fov = aspect < 1 ? 68 : 46
  const distance = clamp(HALF_WIDTH / (Math.tan((fov * Math.PI) / 360) * aspect * 0.92), 5.4, 20)
  useEffect(() => {
    camera.fov = fov
    camera.updateProjectionMatrix()
  }, [camera, fov])

  useFrame((_, dt) => {
    const start = new Vector3(0, EYE, DOOR_WIDTH / 2 + distance)
    const look = new Vector3(0, EYE + 0.1, FAR_END)
    if (entering === null) {
      camera.position.copy(start)
      camera.lookAt(look)
      return
    }
    if (walk.current >= 1) return
    // Long frames are capped so a slow moment doesn't skip the walk.
    walk.current = reducedMotion() ? 1 : Math.min(walk.current + Math.min(dt, 0.2) / WALK_SECONDS, 1)
    const t = walk.current
    const side = sideOf(entering)
    const z = doorZ(entering)
    const path = new QuadraticBezierCurve3(
      start,
      new Vector3(-side * 0.6, 1.8, z + 0.6),
      new Vector3(side * (HALF_WIDTH - 0.2), 1.7, z),
    )
    camera.position.copy(path.getPoint(t * t * (3 - 2 * t)))
    const turn = Math.min(t / 0.7, 1)
    camera.lookAt(look.lerp(new Vector3(side * (HALF_WIDTH + 2), 1.6, z), turn * turn * (3 - 2 * turn)))
    if (t >= 1) onArrive()
  })
  return null
}

/** The way in: a hallway with one door for each section of the resume. */
export function Hallway({ onEnter }: { onEnter: (section: Section) => void }) {
  const [hovered, setHovered] = useState<number | null>(null)
  const [entering, setEntering] = useState<number | null>(null)
  const fontsReady = useFontsReady()
  // The figures behind the glass are made one at a time, once the hallway is on screen.
  const [placing, setPlacing] = useState(-1)
  const stale = useRef(3)
  useEffect(() => {
    const timer = setTimeout(() => setPlacing(0), 400)
    return () => clearTimeout(timer)
  }, [])
  const onPlaced = useCallback((index: number) => {
    stale.current = 3
    setTimeout(() => setPlacing((n) => Math.max(n, index + 1)), 30)
  }, [])
  const pick = (index: number) => setEntering((current) => current ?? index)
  const hover = (index: number, over: boolean) =>
    setHovered((current) => (over ? index : current === index ? null : current))

  return (
    <main className={`viewport lobby hallway${hovered !== null ? ' pointing' : ''}`}>
      <Canvas shadows dpr={[1, 2]} camera={{ position: [0, EYE, 8], fov: 46, near: 0.05, far: 80 }}>
        <CameraWalk
          entering={entering}
          onArrive={() => {
            if (entering !== null) onEnter(SECTIONS[entering])
          }}
        />
        <StillShadows stale={stale} />
        <HallwayRoom fontsReady={fontsReady} stale={stale} />
        {SECTIONS.map((section, i) => (
          <PreviewRoom key={section.name} section={section} index={i} placed={i <= placing} onPlaced={onPlaced} />
        ))}
        {SECTIONS.map((section, i) => (
          <Doorway
            key={section.name}
            section={section}
            index={i}
            ajar={hovered === i}
            open={entering === i}
            fontsReady={fontsReady}
            stale={stale}
            onHover={(over) => hover(i, over)}
            onPick={() => pick(i)}
          />
        ))}
      </Canvas>

      {/* For keyboards and screen readers: hidden until one of the buttons has focus. */}
      <nav className="exhibit-list" aria-label="Exhibits">
        {SECTIONS.map((section, i) => (
          <button key={section.name} onFocus={() => hover(i, true)} onBlur={() => hover(i, false)} onClick={() => pick(i)}>
            {section.title}
          </button>
        ))}
      </nav>

      {entering === null && <p className="hint">Choose a door to see an exhibit</p>}
      <div className={`fade${entering !== null ? ' on' : ''}`} />
    </main>
  )
}
