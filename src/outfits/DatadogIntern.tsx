import { useMemo } from 'react'
import { bodyField } from '../figure/body'
import { DEFAULT_LOOK, type Look } from '../figure/look'
import { clamp, smax, smin, type Bounds, type Vec3 } from '../figure/sdf'
import { surfaceNets } from '../figure/surfaceNets'
import { toGeometry } from '../figure/useFigureGeometry'
import {
  Cord,
  frontOf,
  IcedDrink,
  SHOE_BOUNDS,
  shoeField,
  soleField,
  TROUSER_BOUNDS,
  trouserField,
  type DrinkLayer,
} from './shared'

/**
 * Outfit: a Datadog intern.
 * Purple tee with a dog face, dark trousers, white sneakers and a clip-on badge,
 * plus a laptop with a dashboard graph and an iced coffee.
 */

const PURPLE = '#632ca6'
const DEEP_PURPLE = '#43207a'
const LILAC = '#a27be0'
const CHARCOAL = '#34363d'
const WHITE = '#f5f4f0'
const BLACK = '#121014'

/** The painted clothes underneath match, so no other colour shows at the edges. */
export const DATADOG_INTERN_LOOK: Look = {
  ...DEFAULT_LOOK,
  outfit: { top: PURPLE, bottom: CHARCOAL },
}

const STEP = 0.015

// --- Tee --------------------------------------------------------------------

const TEE_HEM = 0.65
const TEE_BOUNDS: Bounds = { min: [-0.6, 0.6, -0.44], size: [1.2, 0.68, 0.88] }

/** A loose short sleeve along the upper half of the arm in body.ts. */
function sleeveField(ax: number, y: number, z: number): number {
  const ux = 0.155, uy = -0.35, uz = 0.06
  const qx = ax - 0.3, qy = y - 1.1
  const len = Math.hypot(ux, uy, uz)
  const t = (qx * ux + qy * uy + z * uz) / (len * len)
  const h = clamp(t, 0, 1)
  const tube = Math.hypot(qx - ux * h, qy - uy * h, z - uz * h) - (0.106 + 0.03 * h)
  return smax(tube, (t - 0.56) * len, 0.015)
}

function teeField(x: number, y: number, z: number): number {
  const yoke = smax(bodyField(x, y, z) - 0.022, 1.0 - y, 0.12)
  const rx = 0.35, rz = 0.318
  const middle = smax((Math.hypot(x / rx, z / rz) - 1) * rz, Math.max(TEE_HEM - y, y - 1.12), 0.03)
  const d = smin(smin(yoke, middle, 0.08), sleeveField(Math.abs(x), y, z), 0.03)
  return smax(d, y - 1.2, 0.015)
}

/** Ribbed crew neck. */
const collarField = (x: number, y: number, z: number) =>
  smax(bodyField(x, y, z) - 0.032, Math.abs(y - 1.19) - 0.02, 0.015)

// --- Details ----------------------------------------------------------------

/** One flattened disc of the dog face printed on the tee. */
function Dab({ at, size, color, turn = 0 }: { at: Vec3; size: [number, number]; color: string; turn?: number }) {
  return (
    <mesh position={at} rotation={[0, 0, turn]} scale={[size[0], size[1], 0.006]}>
      <sphereGeometry args={[1, 32, 16]} />
      <meshStandardMaterial color={color} roughness={0.6} />
    </mesh>
  )
}

/** A simple dog face, facing +z. */
function DogFace() {
  return (
    <group>
      <Dab at={[0, 0, 0]} size={[0.075, 0.068]} color={WHITE} />
      <Dab at={[-0.074, 0.012, 0.003]} size={[0.023, 0.052]} color={LILAC} turn={-0.35} />
      <Dab at={[0.074, 0.012, 0.003]} size={[0.023, 0.052]} color={LILAC} turn={0.35} />
      <Dab at={[-0.027, 0.014, 0.006]} size={[0.009, 0.012]} color={BLACK} />
      <Dab at={[0.027, 0.014, 0.006]} size={[0.009, 0.012]} color={BLACK} />
      <Dab at={[0, -0.016, 0.007]} size={[0.016, 0.011]} color={BLACK} />
    </group>
  )
}

/** Badge clipped near the hem of the tee. */
function Badge({ position }: { position: Vec3 }) {
  return (
    <group position={position} rotation={[0, 0.55, 0]}>
      <mesh castShadow>
        <boxGeometry args={[0.078, 0.1, 0.01]} />
        <meshStandardMaterial color={WHITE} roughness={0.4} />
      </mesh>
      <mesh position={[0, 0.036, 0.0015]}>
        <boxGeometry args={[0.078, 0.028, 0.01]} />
        <meshStandardMaterial color={LILAC} roughness={0.4} />
      </mesh>
      <mesh position={[0, -0.002, 0.0056]}>
        <circleGeometry args={[0.02, 24]} />
        <meshStandardMaterial color={BLACK} />
      </mesh>
      <mesh position={[0, -0.005, 0.0062]}>
        <circleGeometry args={[0.0125, 24]} />
        <meshStandardMaterial color="#eac0a0" />
      </mesh>
      <mesh position={[0, -0.036, 0.0056]}>
        <planeGeometry args={[0.05, 0.008]} />
        <meshStandardMaterial color={PURPLE} />
      </mesh>
      <mesh position={[0, 0.056, 0]}>
        <boxGeometry args={[0.02, 0.024, 0.014]} />
        <meshStandardMaterial color="#b9bec4" metalness={0.4} roughness={0.35} />
      </mesh>
    </group>
  )
}

/** The graph on the laptop lid: a line with a spike, like a monitoring dashboard. */
const GRAPH: Vec3[] = [
  [-0.13, -0.03, 0], [-0.085, -0.012, 0], [-0.045, -0.028, 0], [-0.005, 0.045, 0],
  [0.035, -0.02, 0], [0.08, 0.005, 0], [0.13, 0.03, 0],
]

/** Closed laptop, carried by its top edge in the left hand. */
function Laptop() {
  return (
    <group position={[0.418, 0.51, 0.09]} rotation={[0, -0.12, 0]}>
      <mesh castShadow receiveShadow>
        <boxGeometry args={[0.024, 0.27, 0.38]} />
        <meshStandardMaterial color="#b9bec4" metalness={0.35} roughness={0.4} />
      </mesh>
      <group position={[0.0125, -0.055, 0]} rotation={[0, Math.PI / 2, 0]}>
        <mesh>
          <boxGeometry args={[0.31, 0.125, 0.004]} />
          <meshStandardMaterial color={DEEP_PURPLE} roughness={0.5} />
        </mesh>
        <group position={[0, -0.005, 0.003]}>
          <Cord points={GRAPH} radius={0.005} color={WHITE} />
        </group>
      </group>
    </group>
  )
}

/** Iced coffee: dark all the way down, a little lighter where the ice melts. */
const ICED_COFFEE: readonly DrinkLayer[] = [
  [-0.1, 0.02, '#3b1f12'],
  [0.02, 0.055, '#5a321c'],
]

// --- Outfit -----------------------------------------------------------------

function buildOutfit() {
  return {
    tee: toGeometry(surfaceNets(teeField, TEE_BOUNDS, STEP)),
    collar: toGeometry(surfaceNets(collarField, { min: [-0.5, 1.14, -0.45], size: [1, 0.1, 0.9] }, 0.012)),
    trousers: toGeometry(surfaceNets(trouserField, TROUSER_BOUNDS, STEP)),
    shoes: toGeometry(surfaceNets(shoeField, SHOE_BOUNDS, STEP)),
    soles: toGeometry(surfaceNets(soleField, SHOE_BOUNDS, 0.012)),
    face: frontOf(teeField, 0, 0.95, 0.008),
    // Lean the print to match the slope of the chest.
    faceTilt: Math.atan2(frontOf(teeField, 0, 1.03)[2] - frontOf(teeField, 0, 0.87)[2], 0.16),
    badge: frontOf(teeField, 0.2, 0.735, 0.008),
  }
}

/** Wear it by placing it inside a Figure that uses DATADOG_INTERN_LOOK. */
export function DatadogIntern() {
  const outfit = useMemo(buildOutfit, [])
  return (
    <group>
      {(
        [
          [outfit.tee, PURPLE, 0.85],
          [outfit.collar, DEEP_PURPLE, 0.85],
          [outfit.trousers, CHARCOAL, 0.85],
          [outfit.shoes, WHITE, 0.6],
          [outfit.soles, LILAC, 0.6],
        ] as const
      ).map(([geometry, color, roughness]) => (
        <mesh key={geometry.uuid} geometry={geometry} castShadow receiveShadow>
          <meshStandardMaterial color={color} roughness={roughness} />
        </mesh>
      ))}
      <group position={outfit.face} rotation={[outfit.faceTilt, 0, 0]} scale={1.25}>
        <DogFace />
      </group>
      <Badge position={outfit.badge} />
      <Laptop />
      <IcedDrink layers={ICED_COFFEE} straw={LILAC} />
    </group>
  )
}
