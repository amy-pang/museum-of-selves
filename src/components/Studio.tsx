import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef, type RefObject } from 'react'
import type { Group, PerspectiveCamera } from 'three'
import type { Look } from '../figure/look'
import { Figure } from './Figure'

interface TurntableState {
  rotation: number
  spinning: boolean
}

interface Props {
  look: Look
  onReady: () => void
  /** Outfit pieces for the figure to wear. */
  children?: React.ReactNode
}

const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** Turns the figure: slow spin until it is dragged, then following the drag. */
function Turntable({ state, children }: { state: RefObject<TurntableState>; children: React.ReactNode }) {
  const group = useRef<Group>(null)
  useFrame((_, dt) => {
    const s = state.current
    if (s.spinning) s.rotation += dt * 0.36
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

function Room() {
  return (
    <>
      <color attach="background" args={['#1d4452']} />
      <hemisphereLight args={['#ffffff', '#5a4a3a', 1.9]} />
      <spotLight
        position={[2.5, 7, 5]}
        angle={0.42}
        penumbra={0.5}
        decay={0}
        intensity={4.2}
        color="#fff3e0"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0005}
      />
      <directionalLight position={[-4, 4, -3]} intensity={1.1} color="#9fd8ff" />
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[40, 40]} />
        <meshStandardMaterial color="#c4ad8c" roughness={0.85} />
      </mesh>
      <mesh position={[0, 8, -4]}>
        <planeGeometry args={[40, 20]} />
        <meshStandardMaterial color="#2a6275" roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.25, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[1, 1.05, 0.5, 64]} />
        <meshStandardMaterial color="#f4f1ec" />
      </mesh>
    </>
  )
}

export function Studio({ look, onReady, children }: Props) {
  const turntable = useRef<TurntableState>({ rotation: 0, spinning: !reducedMotion() })
  const drag = useRef<number | null>(null)
  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ position: [0, 1.9, 6.2], fov: 30, near: 0.1, far: 50 }}
      style={{ touchAction: 'pan-y', cursor: 'grab' }}
      onPointerDown={(e) => {
        drag.current = e.clientX
        turntable.current.spinning = false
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
      <Room />
      <group position={[0, 0.5, 0]}>
        <Turntable state={turntable}>
          <Figure look={look} onReady={onReady}>
            {children}
          </Figure>
        </Turntable>
      </group>
    </Canvas>
  )
}
