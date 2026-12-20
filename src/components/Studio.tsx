import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef, type RefObject } from 'react'
import type { Group, PerspectiveCamera } from 'three'
import type { Look } from '../figure/look'
import { Figure } from './Figure'

export type View = 'front' | 'side' | 'back'
const VIEW_ANGLE: Record<View, number> = { front: 0, side: -Math.PI / 2, back: Math.PI }

export interface TurntableState {
  rotation: number
  spinning: boolean
  /** Angle to ease toward, or null to stay put. */
  target: number | null
}

interface Props {
  look: Look
  lightsOff: boolean
  turntable: RefObject<TurntableState>
  onReady: () => void
}

const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** Turns the figure: slow spin, easing to a chosen view, or following a drag. */
function Turntable({ state, children }: { state: RefObject<TurntableState>; children: React.ReactNode }) {
  const group = useRef<Group>(null)
  useFrame((_, dt) => {
    const s = state.current
    if (s.spinning) s.rotation += dt * 0.36
    if (s.target !== null) {
      const k = reducedMotion() ? 1 : 1 - Math.pow(0.0005, dt) // frame-rate independent easing
      s.rotation += (s.target - s.rotation) * k
      if (Math.abs(s.target - s.rotation) < 0.001) s.target = null
    }
    if (group.current) group.current.rotation.y = s.rotation
  })
  return <group ref={group}>{children}</group>
}

/** Widens the lens on tall, narrow screens so the whole figure fits. */
function ResponsiveCamera() {
  const camera = useThree((s) => s.camera) as PerspectiveCamera
  const aspect = useThree((s) => s.size.width / s.size.height)
  useEffect(() => {
    camera.fov = aspect < 0.9 ? 44 : 30
    camera.lookAt(0, 1.45, 0)
    camera.updateProjectionMatrix()
  }, [camera, aspect])
  return null
}

function Room({ lightsOff }: { lightsOff: boolean }) {
  const d = lightsOff
  return (
    <>
      <color attach="background" args={[d ? '#071116' : '#1d4452']} />
      <hemisphereLight args={['#ffffff', '#5a4a3a', d ? 0.15 : 1.9]} />
      <spotLight
        position={[2.5, 7, 5]}
        angle={0.42}
        penumbra={0.5}
        decay={0}
        intensity={d ? 0.35 : 4.2}
        color="#fff3e0"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0005}
      />
      <directionalLight position={[-4, 4, -3]} intensity={d ? 0.15 : 1.1} color="#9fd8ff" />
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[40, 40]} />
        <meshStandardMaterial color="#c4ad8c" roughness={0.85} />
      </mesh>
      <mesh position={[0, 8, -4]}>
        <planeGeometry args={[40, 20]} />
        <meshStandardMaterial color={d ? '#0d2530' : '#2a6275'} roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.25, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[1, 1.05, 0.5, 64]} />
        <meshStandardMaterial color="#f4f1ec" />
      </mesh>
    </>
  )
}

export function Studio({ look, lightsOff, turntable, onReady }: Props) {
  const drag = useRef<number | null>(null)
  const stop = () => {
    turntable.current.spinning = false
    turntable.current.target = null
  }
  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ position: [0, 1.9, 6.2], fov: 30, near: 0.1, far: 50 }}
      style={{ touchAction: 'pan-y', cursor: 'grab' }}
      onPointerDown={(e) => {
        drag.current = e.clientX
        stop()
        ;(e.target as Element).setPointerCapture?.(e.pointerId)
      }}
      onPointerMove={(e) => {
        if (drag.current === null) return
        turntable.current.rotation += (e.clientX - drag.current) * 0.012
        drag.current = e.clientX
      }}
      onPointerUp={() => (drag.current = null)}
      onPointerCancel={() => (drag.current = null)}
    >
      <ResponsiveCamera />
      <Room lightsOff={lightsOff} />
      <group position={[0, 0.5, 0]}>
        <Turntable state={turntable}>
          <Figure look={look} glow={lightsOff} onReady={onReady} />
        </Turntable>
      </group>
    </Canvas>
  )
}

/** The nearest whole turn plus the chosen view, so the figure never spins the long way round. */
export function angleFor(view: View, current: number) {
  return Math.round(current / (2 * Math.PI)) * 2 * Math.PI + VIEW_ANGLE[view]
}
