import { CanvasTexture, Shape, SRGBColorSpace, Vector3 } from 'three'
import { Capsule } from '../components/Capsule'
import { bodyField } from '../figure/body'
import { clamp, smax, smin, type Bounds, type Field, type Vec3 } from '../figure/sdf'

// Pieces and helpers used by more than one outfit.

export const TROUSER_BOUNDS: Bounds = { min: [-0.4, 0.06, -0.4], size: [0.8, 0.72, 0.8] }

/** Trousers with a rolled cuff. */
export function trouserField(x: number, y: number, z: number): number {
  const cuff = 0.01 * clamp((0.2 - y) / 0.015, 0, 1)
  const ax = Math.abs(x)
  // Keep clear of the hands, which hang beside the hips.
  return smax(bodyField(x, y, z) - 0.018 - cuff, Math.max(0.145 - y, y - 0.72, ax - 0.36), 0.012)
}

export const SHOE_BOUNDS: Bounds = { min: [-0.36, -0.03, -0.2], size: [0.72, 0.28, 0.54] }
const SOLE_TOP = 0.035

/** Sneaker uppers. */
export const shoeField = (x: number, y: number, z: number) =>
  smax(bodyField(x, y, z) - 0.016, Math.max(y - 0.165, SOLE_TOP - 0.01 - y), 0.012)
/** Sneaker soles. */
export const soleField = (x: number, y: number, z: number) =>
  smax(bodyField(x, Math.max(y, 0.04), z) - 0.026, Math.max(y - SOLE_TOP, 0.001 - y), 0.008)

/** A box with rounded edges: centre, half-size and corner radius. */
export function roundedBox(x: number, y: number, z: number, c: Vec3, half: Vec3, r: number): number {
  const qx = Math.abs(x - c[0]) - half[0] + r
  const qy = Math.abs(y - c[1]) - half[1] + r
  const qz = Math.abs(z - c[2]) - half[2] + r
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - r
}

/** The point on the front of a garment at a given x and y, for placing things on it. */
export function frontOf(garment: Field, x: number, y: number, lift = 0): Vec3 {
  let z = 0.5
  while (z > 0 && garment(x, y, z) > lift) z -= 0.002
  return [x, y, z]
}

/** Joins a list of points with thin rounded pieces. */
export function Cord({ points, radius, color }: { points: Vec3[]; radius: number; color: string }) {
  return points.slice(1).map((p, i) => (
    <Capsule key={i} from={points[i]} to={p} radius={radius}>
      <meshStandardMaterial color={color} roughness={0.7} />
    </Capsule>
  ))
}

/** A band of the drink: bottom height, top height and colour. Heights run from -0.1 to 0.055. */
export type DrinkLayer = readonly [number, number, string]

/** An iced drink in a clear cup, held in the right hand, with ice, a lid and a straw. */
export function IcedDrink({ layers, straw }: { layers: readonly DrinkLayer[]; straw: string }) {
  // The cup widens from 0.044 at the bottom to 0.06 at the top.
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
        <meshStandardMaterial color={straw} roughness={0.5} />
      </Capsule>
    </group>
  )
}

/** A simple block letter M, 1 unit wide and centred on the origin. */
export function blockM(): Shape {
  const half: [number, number][] = [
    [0, -0.12], [0.22, 0.4], [0.5, 0.4], [0.5, 0.2], [0.42, 0.2], [0.42, -0.2],
    [0.5, -0.2], [0.5, -0.4], [0.16, -0.4], [0.16, -0.2], [0.23, -0.2], [0.23, 0.02], [0, -0.4],
  ]
  // Right half from top centre notch to bottom, then the left half mirrored back up.
  const points = [...half, ...half.slice(1, -1).reverse().map(([x, y]) => [-x, y] as [number, number])]
  const shape = new Shape()
  points.forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y)))
  return shape
}

/** The direction a garment's surface faces at a point, for laying things flat on it. */
export function outwardAt(garment: Field, [x, y, z]: Vec3): Vector3 {
  const e = 0.01
  return new Vector3(
    garment(x + e, y, z) - garment(x - e, y, z),
    garment(x, y + e, z) - garment(x, y - e, z),
    garment(x, y, z + e) - garment(x, y, z - e),
  ).normalize()
}

/** Draws onto a canvas and returns it as a texture. */
export function drawTexture(width: number, height: number, draw: (c: CanvasRenderingContext2D) => void): CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (context) draw(context)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 8
  return texture
}

const SWEATER_HEM = 0.63
export const SWEATER_BOUNDS: Bounds = { min: [-0.64, 0.58, -0.46], size: [1.28, 0.7, 0.92] }

/** A soft long sleeve along the arm in body.ts, gathered at the cuff. */
function sleeveField(ax: number, y: number, z: number): number {
  const ux = 0.155, uy = -0.35, uz = 0.06
  const qx = ax - 0.3, qy = y - 1.1
  const len = Math.hypot(ux, uy, uz)
  const t = (qx * ux + qy * uy + z * uz) / (len * len)
  const h = clamp(t, 0, 1)
  const cuff = 0.016 * clamp((t - 0.78) / 0.05, 0, 1)
  const tube = Math.hypot(qx - ux * h, qy - uy * h, z - uz * h) - (0.116 - cuff)
  return smax(tube, (t - 0.94) * len, 0.02)
}

/** A plain crew-neck sweater. */
export function sweaterField(x: number, y: number, z: number): number {
  const yoke = smax(bodyField(x, y, z) - 0.027, 1.0 - y, 0.12)
  const band = 0.016 * clamp((SWEATER_HEM + 0.06 - y) / 0.02, 0, 1) // ribbed hem
  const rx = 0.36 - band, rz = 0.33 - band
  const middle = smax((Math.hypot(x / rx, z / rz) - 1) * rz, Math.max(SWEATER_HEM - y, y - 1.12), 0.04)
  const d = smin(smin(yoke, middle, 0.08), sleeveField(Math.abs(x), y, z), 0.03)
  return smax(d, y - 1.2, 0.015)
}

/** The sweater's ribbed crew neck. */
export const COLLAR_BOUNDS: Bounds = { min: [-0.5, 1.14, -0.45], size: [1, 0.1, 0.9] }
export const collarField = (x: number, y: number, z: number) =>
  smax(bodyField(x, y, z) - 0.036, Math.abs(y - 1.19) - 0.02, 0.015)

export const PACK_BOUNDS: Bounds = { min: [-0.36, 0.38, -0.82], size: [0.72, 0.76, 0.6] }

/** The main bag. It is deep enough to sit over the long hair at the back. */
export const packField = (x: number, y: number, z: number) =>
  roundedBox(x, y, z, [0, 0.76, -0.49], [0.28, 0.31, 0.21], 0.11)

/** The smaller pocket on the back of the bag. */
export const packPocketField = (x: number, y: number, z: number) =>
  roundedBox(x, y, z, [0, 0.64, -0.69], [0.2, 0.145, 0.065], 0.05)

export const STRAP_BOUNDS: Bounds = { min: [-0.42, 0.72, -0.12], size: [0.84, 0.52, 0.6] }

/** Shoulder straps: raised bands on a garment that curve out under the arms. */
export const strapsOn =
  (garment: Field): Field =>
  (x, y, z) => {
    const bend = clamp((0.96 - y) / 0.2, 0, 1)
    const band = Math.abs(Math.abs(x) - 0.25 - 0.07 * bend * bend) - 0.034
    return smax(garment(x, y, z) - 0.02, Math.max(band, 0.77 - y, -z), 0.012)
  }
