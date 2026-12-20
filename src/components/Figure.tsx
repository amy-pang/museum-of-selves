import { useLayoutEffect } from 'react'
import { BufferAttribute } from 'three'
import { HEAD_CENTER } from '../figure/body'
import { COLORS, paintBody, type Look } from '../figure/look'
import { useFigureGeometry } from '../figure/useFigureGeometry'
import { Eyes } from './Eyes'

interface Props {
  look: Look
  /** Lights-off mode: the figure glows softly in its own colours. */
  glow: boolean
  onReady?: () => void
}

/** Makes the glow follow the painted colours, so clothes still show with the lights off. */
const glowInVertexColors = (shader: { fragmentShader: string }) => {
  shader.fragmentShader = shader.fragmentShader.replace(
    'vec3 totalEmissiveRadiance = emissive;',
    'vec3 totalEmissiveRadiance = emissive * vColor.rgb;',
  )
}

export function Figure({ look, glow, onReady }: Props) {
  const geometry = useFigureGeometry()
  const single = look.finish === 'single'
  const glowAmount = glow ? (single ? 0.8 : 0.4) : 0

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
        <meshStandardMaterial
          vertexColors
          roughness={0.58}
          emissive="#ffffff"
          emissiveIntensity={glowAmount}
          onBeforeCompile={glowInVertexColors}
        />
      </mesh>
      <mesh geometry={geometry.hair} castShadow receiveShadow>
        <meshStandardMaterial color={hair} roughness={0.5} emissive={hair} emissiveIntensity={glowAmount} />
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
    </group>
  )
}
