import { useLayoutEffect, useMemo } from 'react'
import { BufferAttribute, BufferGeometry } from 'three'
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

  // Every figure shares the same sculpted body, but has its own paint.
  const body = useMemo(() => {
    if (!geometry) return null
    const { position, normal } = geometry.body.attributes
    const own = new BufferGeometry()
    own.setAttribute('position', position)
    own.setAttribute('normal', normal)
    own.setAttribute('color', new BufferAttribute(new Float32Array(position.count * 3), 3))
    own.setIndex(geometry.body.index)
    own.boundingSphere = geometry.body.boundingSphere
    return own
  }, [geometry])

  useLayoutEffect(() => {
    if (!geometry || !body) return
    const colors = body.getAttribute('color') as BufferAttribute
    const positions = body.getAttribute('position') as BufferAttribute
    paintBody(colors.array as Float32Array, positions.array as Float32Array, geometry.bodyRegions, look)
    colors.needsUpdate = true
    onReady?.()
  }, [geometry, body, look, onReady])

  if (!geometry || !body) return null
  const hair = single ? COLORS.single : COLORS.hair

  return (
    <group>
      <mesh geometry={body} castShadow receiveShadow>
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
