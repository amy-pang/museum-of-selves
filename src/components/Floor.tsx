import { useEffect, useMemo, type RefObject } from 'react'
import { HalfFloatType, Matrix4, PlaneGeometry, RepeatWrapping, type ShaderMaterial } from 'three'
import { Reflector } from 'three/examples/jsm/objects/Reflector.js'
import { once } from '../figure/sculpt'
import { drawTexture } from '../outfits/shared'
import { theme } from './theme'

const TILE = 3.2 // metres covered by one repeat of the boards

/** Wide pale oak boards. */
const oak = once(() => {
  const texture = drawTexture(1024, 1024, (c) => {
    let seed = 7
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    const boards = 8
    const w = 1024 / boards
    for (let i = 0; i < boards; i++) {
      // Two lengths of board in each row, with the joint in a different place every time.
      const joint = random() * 1024
      for (const [from, length] of [
        [joint - 1024, 600],
        [joint - 424, 424],
        [joint, 600],
        [joint + 600, 424],
      ]) {
        seed = 100 + i * 31 + (length === 600 ? 1 : 2) // the same board looks the same on both sides of a seam
        c.save()
        c.beginPath()
        c.rect(i * w, from, w, length)
        c.clip()
        c.fillStyle = `hsl(${32 + random() * 4} ${34 + random() * 8}% ${70 + random() * 6}%)`
        c.fillRect(i * w, from, w, length)
        for (let g = 0; g < 26; g++) {
          c.strokeStyle = `rgb(120 82 44 / ${0.03 + random() * 0.07})`
          c.lineWidth = 1 + random() * 2
          const x = (i + random()) * w
          const sway = random() * 14 - 7
          c.beginPath()
          c.moveTo(x, from)
          c.bezierCurveTo(x + sway, from + length / 3, x - sway, from + (length * 2) / 3, x, from + length)
          c.stroke()
        }
        c.strokeStyle = 'rgb(90 62 36 / 0.35)'
        c.lineWidth = 2
        c.strokeRect(i * w, from, w, length)
        c.restore()
      }
    }
  })
  texture.wrapS = texture.wrapT = RepeatWrapping
  return texture
})

const POLISH = {
  name: 'Polish',
  uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null } },
  vertexShader: `
    uniform mat4 textureMatrix;
    varying vec4 vUv; varying vec3 vView;
    void main() {
      vUv = textureMatrix * vec4(position, 1.0);
      vec4 p = modelViewMatrix * vec4(position, 1.0);
      vView = (inverse(viewMatrix) * vec4(p.xyz, 0.0)).xyz;
      gl_Position = projectionMatrix * p;
    }`,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    varying vec4 vUv; varying vec3 vView;
    void main() {
      vec2 uv = vUv.xy / vUv.w;
      vec3 sum = vec3(0.0);
      float total = 0.0;
      // Blurred, so it looks like waxed wood and not a mirror.
      for (int x = -3; x <= 3; x++) for (int y = -4; y <= 4; y++) {
        float w = exp(-float(x * x) * 0.2 - float(y * y) * 0.11);
        sum += min(texture2D(tDiffuse, uv + vec2(float(x) * 0.0018, float(y) * 0.0034)).rgb, vec3(1.0)) * w;
        total += w;
      }
      // Like real polish, it reflects more at a shallow angle.
      float shallow = pow(1.0 - abs(normalize(vView).y), 2.0);
      gl_FragColor = vec4(sum / total, mix(0.04, 0.3, shallow));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
}

interface FloorProps {
  width: number
  length: number
  /** Above zero while something in the room is moving. */
  stale: RefObject<number>
}

/** An oak floor with a soft sheen. It lies flat, centred on its own origin. */
export function Floor({ width, length, stale }: FloorProps) {
  const map = useMemo(() => {
    const texture = oak().clone()
    texture.repeat.set(width / TILE, length / TILE)
    return texture
  }, [width, length])

  const sheen = useMemo(() => {
    const made = new Reflector(new PlaneGeometry(width, length), {
      textureWidth: 1024,
      textureHeight: 1024,
      clipBias: 0.002,
      multisample: 0,
      shader: POLISH,
    })
    made.getRenderTarget().texture.type = HalfFloatType
    const material = made.material as ShaderMaterial
    material.transparent = true
    material.depthWrite = false
    made.renderOrder = -1
    // Drawing a reflection means drawing the room twice, so it is only redone when the view or
    // something in the room has moved, and now and then to catch anything else.
    const draw = made.onBeforeRender
    const seen = new Matrix4()
    let frame = 0
    made.onBeforeRender = (...args) => {
      const camera = args[2]
      const still = seen.equals(camera.matrixWorld) && stale.current === 0
      if (still && frame++ % 30 !== 0) return
      seen.copy(camera.matrixWorld)
      draw.apply(made, args)
    }
    return made
  }, [width, length, stale])
  useEffect(
    () => () => {
      sheen.dispose()
      sheen.geometry.dispose()
    },
    [sheen],
  )

  return (
    <group rotation={[-Math.PI / 2, 0, 0]}>
      <mesh receiveShadow>
        <planeGeometry args={[width, length]} />
        <meshStandardMaterial map={map} color={theme.boards} roughness={0.7} />
      </mesh>
      <primitive object={sheen} position={[0, 0, 0.004]} />
    </group>
  )
}
