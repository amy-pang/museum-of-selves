import { useEffect, useMemo, type RefObject } from 'react'
import { DoubleSide, Shape } from 'three'
import { drawTexture } from '../outfits/shared'
import { SERIF } from './common'
import { Floor } from './Floor'
import { Plant } from './Plant'
import { Spot } from './Spot'
import { theme } from './theme'

// Each exhibit is a curved hall. Everything is placed by its angle around HALL_CENTER_Z.
export const HALL_CENTER_Z = 3
export const FIGURE_RADIUS = 9.5
const WALL_RADIUS = 11.7
const WALL_HEIGHT = 11

/** Places something on the hall's curve, facing the middle of the room. */
export function OnCurve({ angle, radius, children }: { angle: number; radius: number; children: React.ReactNode }) {
  return (
    <group
      position={[radius * Math.sin(angle), 0, HALL_CENTER_Z - radius * Math.cos(angle)]}
      rotation={[0, -angle, 0]}
    >
      {children}
    </group>
  )
}

function archShape(width: number, height: number): Shape {
  const r = width / 2
  const s = new Shape()
  s.moveTo(-r, 0)
  s.lineTo(r, 0)
  s.lineTo(r, height - r)
  s.absarc(0, height - r, r, 0, Math.PI, false)
  s.closePath()
  return s
}

const ARCH = archShape(2.5, 3.95)
const ARCH_EDGE = archShape(2.62, 4.01)

/** A painted arch on the wall behind one figure, with a raised plaster edge. */
export function Arch({ angle, color }: { angle: number; color: string }) {
  return (
    <OnCurve angle={angle} radius={WALL_RADIUS}>
      <mesh castShadow receiveShadow>
        <extrudeGeometry args={[ARCH_EDGE, { depth: 0.2, bevelEnabled: false, curveSegments: 48 }]} />
        <meshStandardMaterial color={theme.wall} roughness={0.9} />
      </mesh>
      <mesh position={[0, 0, 0.205]} receiveShadow>
        <shapeGeometry args={[ARCH, 48]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={theme.glow} roughness={0.95} />
      </mesh>
    </OnCurve>
  )
}

/** The name of the exhibit, high on the wall. */
function WallTitle({ title, fontsReady }: { title: string; fontsReady: boolean }) {
  const texture = useMemo(
    () =>
      drawTexture(2048, 400, (c) => {
        c.fillStyle = theme.ink
        c.textAlign = 'center'
        c.textBaseline = 'middle'
        c.font = `230px ${SERIF}`
        c.fillText(title, 1024, 205, 2000)
      }),
    // Drawn again once the web font has arrived.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [title, fontsReady],
  )
  useEffect(() => () => texture.dispose(), [texture])
  return (
    <mesh position={[0, 6.3, HALL_CENTER_Z - WALL_RADIUS + 1.05]}>
      <planeGeometry args={[9.6, 1.875]} />
      <meshBasicMaterial map={texture} transparent toneMapped={false} />
    </mesh>
  )
}

interface LobbyRoomProps {
  title: string
  figureAngles: number[]
  fontsReady: boolean
  stale: RefObject<number>
}

/** The empty hall: oak floor, curved plaster wall, title and plants. */
export function LobbyRoom({ title, figureAngles, fontsReady, stale }: LobbyRoomProps) {
  return (
    <group>
      <color attach="background" args={[theme.wall]} />
      <hemisphereLight args={theme.ambient} />
      <directionalLight
        position={[4, 13, 13]}
        intensity={theme.sun.intensity}
        color={theme.sun.color}
        castShadow
        shadow-mapSize={[4096, 4096]}
        shadow-camera-left={-12}
        shadow-camera-right={12}
        shadow-camera-top={12}
        shadow-camera-bottom={-12}
        shadow-camera-far={42}
        shadow-bias={-0.0004}
        shadow-normalBias={0.06}
      />

      <Floor width={40} length={40} stale={stale} />
      <mesh position={[0, WALL_HEIGHT / 2, HALL_CENTER_Z]} receiveShadow>
        <cylinderGeometry
          args={[WALL_RADIUS, WALL_RADIUS, WALL_HEIGHT, 96, 1, true, Math.PI - 1.45, 2.9]}
        />
        <meshStandardMaterial color={theme.wall} roughness={0.95} side={DoubleSide} />
      </mesh>
      {[-1, 1].map((s) => (
        <OnCurve key={s} angle={s * (figureAngles[figureAngles.length - 1] + 0.3)} radius={FIGURE_RADIUS + 0.9}>
          <Plant />
        </OnCurve>
      ))}
      {figureAngles.map((angle) => (
        <OnCurve key={angle} angle={angle} radius={FIGURE_RADIUS}>
          <Spot from={[0.8, 6.6, 4.2]} to={[0, 1.5, 0]} intensity={150} angle={0.45} />
        </OnCurve>
      ))}
      <WallTitle title={title} fontsReady={fontsReady} />
    </group>
  )
}
