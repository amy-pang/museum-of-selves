import { useMemo } from 'react'
import { DoubleSide } from 'three'

/** Clear glass: nearly invisible face on, brighter where it curves away, with a faint diagonal sheen. */
export function Glass({ sheen = 0 }: { sheen?: number }) {
  return (
    <shaderMaterial
      transparent
      depthWrite={false}
      side={DoubleSide}
      uniforms={useMemo(() => ({ sheen: { value: sheen } }), [sheen])}
      vertexShader={`
        varying vec3 vNormal; varying vec3 vView; varying vec2 vUv;
        void main() {
          vec4 p = modelViewMatrix * vec4(position, 1.0);
          vNormal = normalMatrix * normal; vView = -p.xyz; vUv = uv;
          gl_Position = projectionMatrix * p;
        }`}
      fragmentShader={`
        uniform float sheen;
        varying vec3 vNormal; varying vec3 vView; varying vec2 vUv;
        void main() {
          float facing = abs(dot(normalize(vNormal), normalize(vView)));
          float d = vUv.x * 0.5 + vUv.y;
          float streak = smoothstep(0.78, 0.8, d) * smoothstep(1.0, 0.98, d)
                       + smoothstep(1.04, 1.05, d) * smoothstep(1.1, 1.09, d);
          float alpha = 0.02 + 0.4 * pow(1.0 - facing, 4.0) + sheen * streak;
          gl_FragColor = vec4(1.0, 1.0, 1.0, alpha);
        }`}
    />
  )
}
