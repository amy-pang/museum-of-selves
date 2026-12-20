import { useLayoutEffect } from 'react'
import { BufferAttribute } from 'three'
import { HEAD_CENTER } from '../figure/body'
import { COLORS, paintBody, type Look } from '../figure/look'
import { useFigureGeometry } from '../figure/useFigureGeometry'
import { Eyes } from './Eyes'

interface Props {
  look: Look
  onReady?: () => void
  /** Outfit pieces worn on top of the body. */
  children?: React.ReactNode
}

export function Figure({ look, onReady, children }: Props) {
  const geometry = useFigureGeometry()
  const single = look.finish === 'single'

  useLayoutEffect(() => {
    if (!geometry) return
    const colors = geometry.body.getAttribute('color') as BufferAttribute
    const positions = geometry.body.getAttribute('position') as BufferAttribute
    paintBody(colors.array as Float32Array, positions.array as Float32Array, geometry.bodyRegions, look)
    colors.needsUpdate = true
    onReady?.()
  }, [geometry, look, onReady])

  if (!geometry) return null
  const hair = single ? COLORS.single : COLORS.hair

  return (
    <group>
      <mesh geometry={geometry.body} castShadow receiveShadow>
        <meshStandardMaterial vertexColors roughness={0.58} />
      </mesh>
      <mesh geometry={geometry.hair} castShadow receiveShadow>
        <meshStandardMaterial color={hair} roughness={0.5} />
      </mesh>
      <group position={HEAD_CENTER}>
        <Eyes style={look.eyes} single={single} />
        {!single &&
          ([-1, 1] as const).map((s) => (
            <mesh key={s} position={[s * 0.31, -0.17, 0.452]} rotation={[0, s * 0.6, 0]}>
              <circleGeometry args={[0.07, 20]} />
              <meshStandardMaterial color={COLORS.blush} transparent opacity={0.18} />
            </mesh>
          ))}
      </group>
      {children}
    </group>
  )
}
