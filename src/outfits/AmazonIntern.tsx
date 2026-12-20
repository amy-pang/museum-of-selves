import { useMemo } from 'react'
import { QuadraticBezierCurve3, Quaternion, Vector3, type BufferGeometry } from 'three'
import { Capsule } from '../components/Capsule'
import { bodyField } from '../figure/body'
import { DEFAULT_LOOK, type Look } from '../figure/look'
import { clamp, smax, smin, type Bounds, type Vec3 } from '../figure/sdf'
import { surfaceNets } from '../figure/surfaceNets'
import { toGeometry } from '../figure/useFigureGeometry'

/**
 * Outfit: an Amazon software engineering intern in Seattle.
 * Navy hoodie with an orange smile, jeans, white sneakers and a badge on a lanyard,
 * plus a grey backpack, an iced latte and a banana.
 */

const NAVY = '#232f3e'
const ORANGE = '#ff9900'
const DENIM = '#4f739e'
const WHITE = '#f5f4f0'
const GREY = '#7d838b'
const DARK_GREY = '#555a62'
const BADGE_BLUE = '#1f74d0'
const LANYARD = '#5cb3ff'

/** The painted clothes underneath: a white tee shows at the hoodie's neck. */
export const AMAZON_INTERN_LOOK: Look = {
  ...DEFAULT_LOOK,
  outfit: { top: WHITE, bottom: DENIM },
}

const STEP = 0.015

// --- Clothes ----------------------------------------------------------------

const HOODIE_HEM = 0.64
const HOODIE_BOUNDS: Bounds = { min: [-0.64, 0.58, -0.46], size: [1.28, 0.72, 0.92] }

/** A sleeve that follows the arm in body.ts and gathers into a cuff at the wrist. */
function sleeveField(ax: number, y: number, z: number): number {
  const ux = 0.155, uy = -0.35, uz = 0.06
  const qx = ax - 0.3, qy = y - 1.1
  const len = Math.hypot(ux, uy, uz)
  const t = (qx * ux + qy * uy + z * uz) / (len * len)
  const h = clamp(t, 0, 1)
  const cuff = 0.014 * clamp((t - 0.78) / 0.05, 0, 1)
  const tube = Math.hypot(qx - ux * h, qy - uy * h, z - uz * h) - (0.118 - cuff)
  return smax(tube, (t - 0.94) * len, 0.02)
}

function hoodieField(x: number, y: number, z: number): number {
  const ax = Math.abs(x)
  const yoke = smax(bodyField(x, y, z) - 0.03, 1.0 - y, 0.12)

  // Boxy middle, gathered into a ribbed band at the hem.
  const band = 0.016 * clamp((HOODIE_HEM + 0.06 - y) / 0.02, 0, 1)
  const rx = 0.362 - band, rz = 0.332 - band
  const middle = smax((Math.hypot(x / rx, z / rz) - 1) * rz, Math.max(HOODIE_HEM - y, y - 1.12), 0.04)

  let d = smin(smin(yoke, middle, 0.08), sleeveField(ax, y, z), 0.03)
  d = smax(d, y - 1.19, 0.02)

  // Front pocket: a slightly raised patch with slanted sides.
  const pocket = Math.max(ax - 0.2 + Math.max(y - 0.74, 0) * 0.7, 0.715 - y, y - 0.825, 0.05 - z)
  d = Math.min(d, smax(d - 0.013, pocket, 0.01))

  // The hood, lying folded around the neck.
  const ring = (Math.hypot(x / 0.35, (z + 0.005) / 0.3) - 1) * 0.31
  return smin(d, Math.hypot(ring, (y - 1.165) * 0.9) - 0.045, 0.02)
}

const JEANS_BOUNDS: Bounds = { min: [-0.4, 0.06, -0.4], size: [0.8, 0.72, 0.8] }

function jeansField(x: number, y: number, z: number): number {
  const cuff = 0.01 * clamp((0.2 - y) / 0.015, 0, 1)
  const ax = Math.abs(x)
  // Keep clear of the hands, which hang beside the hips.
  return smax(bodyField(x, y, z) - 0.018 - cuff, Math.max(0.145 - y, y - 0.72, ax - 0.36), 0.012)
}

const SHOE_BOUNDS: Bounds = { min: [-0.36, -0.03, -0.2], size: [0.72, 0.28, 0.54] }
const SOLE_TOP = 0.035

const shoeField = (x: number, y: number, z: number) =>
  smax(bodyField(x, y, z) - 0.016, Math.max(y - 0.165, SOLE_TOP - 0.01 - y), 0.012)
const soleField = (x: number, y: number, z: number) =>
  smax(bodyField(x, Math.max(y, 0.04), z) - 0.026, Math.max(y - SOLE_TOP, 0.001 - y), 0.008)

// --- Backpack ---------------------------------------------------------------

const PACK_BOUNDS: Bounds = { min: [-0.36, 0.38, -0.82], size: [0.72, 0.76, 0.6] }

/** A box with rounded edges: centre, half-size and corner radius. */
function roundedBox(x: number, y: number, z: number, c: Vec3, half: Vec3, r: number): number {
  const qx = Math.abs(x - c[0]) - half[0] + r
  const qy = Math.abs(y - c[1]) - half[1] + r
  const qz = Math.abs(z - c[2]) - half[2] + r
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - r
}

/** The main bag. It is deep enough to sit over the long hair at the back. */
const packField = (x: number, y: number, z: number) =>
  roundedBox(x, y, z, [0, 0.76, -0.49], [0.28, 0.31, 0.21], 0.11)

/** The smaller pocket on the back of the bag. */
const packPocketField = (x: number, y: number, z: number) =>
  roundedBox(x, y, z, [0, 0.64, -0.69], [0.2, 0.145, 0.065], 0.05)

const STRAP_BOUNDS: Bounds = { min: [-0.42, 0.72, -0.12], size: [0.84, 0.52, 0.6] }

/** Shoulder straps: raised bands on the hoodie that curve out under the arms. */
function strapField(x: number, y: number, z: number): number {
  const bend = clamp((0.96 - y) / 0.2, 0, 1)
  const band = Math.abs(Math.abs(x) - 0.25 - 0.07 * bend * bend) - 0.034
  return smax(hoodieField(x, y, z) - 0.02, Math.max(band, 0.77 - y, -z), 0.012)
}

// --- Banana -----------------------------------------------------------------

const BANANA_BOUNDS: Bounds = { min: [-0.14, -0.21, -0.06], size: [0.2, 0.42, 0.12] }
const BANANA_CURVE = 0.2 // radius of the bend
const BANANA_HALF_ANGLE = 0.85

/** A tapered arc, standing along y and bulging toward +x. */
function bananaField(x: number, y: number, z: number): number {
  const a = clamp(Math.atan2(y, x + BANANA_CURVE), -BANANA_HALF_ANGLE, BANANA_HALF_ANGLE)
  const t = a / BANANA_HALF_ANGLE
  const r = 0.042 * Math.sqrt(1 - 0.8 * t * t * t * t)
  return Math.hypot(x + BANANA_CURVE - BANANA_CURVE * Math.cos(a), y - BANANA_CURVE * Math.sin(a), z) - r
}

/** The point on the front of the hoodie at a given x and y, for placing things on it. */
function onHoodie(x: number, y: number, lift = 0): Vec3 {
  let z = 0.5
  while (z > 0 && hoodieField(x, y, z) > lift) z -= 0.002
  return [x, y, z]
}

// --- Details ----------------------------------------------------------------

const SMILE = new QuadraticBezierCurve3(new Vector3(-0.5, 0.1, 0), new Vector3(0, -0.38, 0), new Vector3(0.42, 0.06, 0))

/** A simple smile with an arrow tip, 1 unit wide, facing +z. */
function Smile() {
  return (
    <group>
      <mesh>
        <tubeGeometry args={[SMILE, 24, 0.055, 10]} />
        <meshStandardMaterial color={ORANGE} roughness={0.5} />
      </mesh>
      <mesh position={[0.45, 0.1, 0]} rotation={[0, 0, -0.75]}>
        <coneGeometry args={[0.14, 0.24, 20]} />
        <meshStandardMaterial color={ORANGE} roughness={0.5} />
      </mesh>
    </group>
  )
}

/** A blue ID badge with a photo and a name line. */
function Badge({ position }: { position: Vec3 }) {
  return (
    <group position={position}>
      <mesh castShadow>
        <boxGeometry args={[0.1, 0.132, 0.012]} />
        <meshStandardMaterial color={BADGE_BLUE} roughness={0.4} />
      </mesh>
      {/* Photo: a tiny head with dark hair. */}
      <mesh position={[0, 0.014, 0.0065]}>
        <circleGeometry args={[0.028, 24]} />
        <meshStandardMaterial color="#14120f" />
      </mesh>
      <mesh position={[0, 0.01, 0.0075]}>
        <circleGeometry args={[0.018, 24]} />
        <meshStandardMaterial color="#eac0a0" />
      </mesh>
      <mesh position={[0, -0.038, 0.0065]}>
        <planeGeometry args={[0.064, 0.01]} />
        <meshStandardMaterial color={WHITE} />
      </mesh>
    </group>
  )
}

/** Iced latte in the right hand: milk at the bottom, coffee on top, ice and a straw. */
function IcedLatte() {
  // Each layer: bottom, top and colour. The cup widens from 0.044 to 0.06.
  const layers = [
    [-0.1, -0.055, '#f0dfc6'],
    [-0.055, 0.0, '#d3a97c'],
    [0.0, 0.055, '#a8713f'],
  ] as const
  const radiusAt = (y: number) => 0.044 + (0.016 * (y + 0.105)) / 0.21
  const ice: [Vec3, number][] = [
    [[0.02, 0.062, 0.02], 0.4],
    [[-0.022, 0.066, 0.016], 1.1],
    [[0.002, 0.06, -0.026], 0.2],
    [[0.004, 0.082, 0.004], 0.8],
  ]
  return (
    <group position={[-0.455, 0.675, 0.205]} rotation={[0.08, 0, 0.06]}>
      {layers.map(([y0, y1, color]) => (
        <mesh key={color} position={[0, (y0 + y1) / 2, 0]}>
          <cylinderGeometry args={[radiusAt(y1) - 0.003, radiusAt(y0) - 0.003, y1 - y0, 32]} />
          <meshStandardMaterial color={color} roughness={0.35} />
        </mesh>
      ))}
      {ice.map(([position, turn], i) => (
        <mesh key={i} position={position} rotation={[turn, turn * 2, 0.3]}>
          <boxGeometry args={[0.027, 0.027, 0.027]} />
          <meshStandardMaterial color="#eef6fa" roughness={0.15} />
        </mesh>
      ))}
      {/* Clear cup and lid */}
      <mesh castShadow>
        <cylinderGeometry args={[0.06, 0.044, 0.21, 32]} />
        <meshStandardMaterial color="#ffffff" transparent opacity={0.22} roughness={0.1} depthWrite={false} />
      </mesh>
      <mesh position={[0, 0.109, 0]}>
        <cylinderGeometry args={[0.058, 0.064, 0.014, 32]} />
        <meshStandardMaterial color="#e9f1f4" transparent opacity={0.75} roughness={0.2} />
      </mesh>
      <Capsule from={[0, 0.06, 0]} to={[-0.022, 0.2, 0.012]} radius={0.0075}>
        <meshStandardMaterial color="#2f8f5b" roughness={0.5} />
      </Capsule>
    </group>
  )
}

/** Where the left hand grips the banana, and the way the banana points from there. */
const BANANA_GRIP = [0.452, 0.625, 0.14] as const
const BANANA_TILT = new Quaternion().setFromUnitVectors(
  new Vector3(0, 1, 0),
  new Vector3(0.42, 0.62, 0.66).normalize(),
)

function Banana({ geometry }: { geometry: BufferGeometry }) {
  const tip = (sign: number, extra: number): Vec3 => {
    const a = sign * (BANANA_HALF_ANGLE + extra)
    return [BANANA_CURVE * (Math.cos(a) - 1), BANANA_CURVE * Math.sin(a), 0]
  }
  return (
    <group position={BANANA_GRIP} quaternion={BANANA_TILT}>
      <group position={[0, 0.085, 0]}>
        <mesh geometry={geometry} castShadow receiveShadow>
          <meshStandardMaterial color="#ffd83a" roughness={0.55} />
        </mesh>
        <Capsule from={tip(1, 0)} to={tip(1, 0.26)} radius={0.012}>
          <meshStandardMaterial color="#8a7a2c" roughness={0.8} />
        </Capsule>
        <Capsule from={tip(-1, 0)} to={tip(-1, 0.1)} radius={0.01}>
          <meshStandardMaterial color="#4a3820" roughness={0.9} />
        </Capsule>
      </group>
    </group>
  )
}

// --- Outfit -----------------------------------------------------------------

function buildOutfit() {
  // The lanyard is a chain of short pieces that follow the hoodie's surface.
  const strand = (side: number) =>
    Array.from({ length: 9 }, (_, i) => {
      const t = i / 8
      return onHoodie(side * (0.2 - 0.195 * t), 1.17 - 0.2 * t, 0.004)
    })
  const string = (side: number) => [1.13, 1.09, 1.05, 1.01].map((y) => onHoodie(side * 0.075, y, 0.005))
  const [bx, by, bz] = onHoodie(0, 0.9, 0.012)
  return {
    hoodie: toGeometry(surfaceNets(hoodieField, HOODIE_BOUNDS, STEP)),
    jeans: toGeometry(surfaceNets(jeansField, JEANS_BOUNDS, STEP)),
    shoes: toGeometry(surfaceNets(shoeField, SHOE_BOUNDS, STEP)),
    soles: toGeometry(surfaceNets(soleField, SHOE_BOUNDS, 0.012)),
    straps: toGeometry(surfaceNets(strapField, STRAP_BOUNDS, 0.012)),
    pack: toGeometry(surfaceNets(packField, PACK_BOUNDS, 0.018)),
    packPocket: toGeometry(surfaceNets(packPocketField, PACK_BOUNDS, 0.018)),
    banana: toGeometry(surfaceNets(bananaField, BANANA_BOUNDS, 0.008)),
    strands: [strand(-1), strand(1)],
    strings: [string(-1), string(1)],
    badge: [bx, by, bz] as Vec3,
    smile: onHoodie(0.145, 0.985, 0.002),
  }
}

/** Joins a list of points with thin rounded pieces. */
function Cord({ points, radius, color }: { points: Vec3[]; radius: number; color: string }) {
  return points.slice(1).map((p, i) => (
    <Capsule key={i} from={points[i]} to={p} radius={radius}>
      <meshStandardMaterial color={color} roughness={0.7} />
    </Capsule>
  ))
}

/** Wear it by placing it inside a Figure that uses AMAZON_INTERN_LOOK. */
export function AmazonIntern() {
  const outfit = useMemo(buildOutfit, [])
  return (
    <group>
      {(
        [
          [outfit.hoodie, NAVY, 0.9],
          [outfit.jeans, DENIM, 0.85],
          [outfit.shoes, WHITE, 0.6],
          [outfit.soles, ORANGE, 0.6],
          [outfit.straps, DARK_GREY, 0.85],
          [outfit.pack, GREY, 0.85],
          [outfit.packPocket, DARK_GREY, 0.85],
        ] as const
      ).map(([geometry, color, roughness]) => (
        <mesh key={geometry.uuid} geometry={geometry} castShadow receiveShadow>
          <meshStandardMaterial color={color} roughness={roughness} />
        </mesh>
      ))}
      {outfit.strings.map((points, i) => (
        <Cord key={i} points={points} radius={0.007} color={WHITE} />
      ))}
      {outfit.strands.map((points, i) => (
        <Cord key={i} points={points} radius={0.01} color={LANYARD} />
      ))}
      <Badge position={outfit.badge} />
      <group position={outfit.smile} rotation={[-0.05, 0.38, 0]} scale={0.105}>
        <Smile />
      </group>
      <IcedLatte />
      <Banana geometry={outfit.banana} />
    </group>
  )
}
