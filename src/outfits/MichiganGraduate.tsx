import { useMemo } from 'react'
import { DoubleSide, Quaternion, Shape, Vector3 } from 'three'
import { Capsule } from '../components/Capsule'
import { bodyField } from '../figure/body'
import { DEFAULT_LOOK, type Look } from '../figure/look'
import { clamp, smax, smin, type Bounds } from '../figure/sdf'
import { surfaceNets } from '../figure/surfaceNets'
import { toGeometry } from '../figure/useFigureGeometry'

/**
 * Sample outfit: a University of Michigan graduate.
 * Black cap and gown, a maize stole with blue ends and block Ms, a maize tassel,
 * and a rolled diploma in the right hand.
 */

const MAIZE = '#ffcb05'
const BLUE = '#00274c'
const BLACK = '#17181c'

/** The painted clothes underneath: a white shirt shows at the gown's V-neck. */
export const MICHIGAN_GRADUATE_LOOK: Look = {
  ...DEFAULT_LOOK,
  outfit: { top: '#f7f6f2', bottom: BLUE },
}

const STEP = 0.015
const HEM = 0.27

// --- Gown -------------------------------------------------------------------

const GOWN_BOUNDS: Bounds = { min: [-0.68, 0.2, -0.48], size: [1.36, 1.1, 0.96] }

/** A wide sleeve that follows the arm, flares toward the wrist and stops above the hand. */
function sleeveField(ax: number, y: number, z: number): number {
  const ux = 0.155, uy = -0.35, uz = 0.06 // shoulder to wrist, matching the arm in body.ts
  const qx = ax - 0.3, qy = y - 1.1
  const len = Math.hypot(ux, uy, uz)
  const t = (qx * ux + qy * uy + z * uz) / (len * len)
  const h = clamp(t, 0, 1)
  const tube = Math.hypot(qx - ux * h, qy - uy * h, z - uz * h) - (0.105 + 0.045 * h)
  return smax(tube, (t - 0.9) * len, 0.02)
}

function gownField(x: number, y: number, z: number): number {
  const ax = Math.abs(x)
  const body = bodyField(x, y, z)

  // Shoulders hug the body; below them the gown falls in a gently flaring skirt.
  const yoke = smax(body - 0.03, 1.0 - y, 0.12)
  const flare = clamp((1.15 - y) / (1.15 - HEM), 0, 1)
  const rx = 0.335 + 0.065 * flare
  const rz = 0.325 + 0.055 * flare
  const folds = 0.008 * flare * Math.cos(14 * Math.atan2(x / rx, z / rz))
  const skirt = smax((Math.hypot(x / rx, z / rz) - 1) * rz - folds, Math.max(HEM - y, y - 1.12), 0.04)

  let d = smin(smin(yoke, skirt, 0.08), sleeveField(ax, y, z), 0.03)
  d = smax(d, y - 1.19, 0.02) // collar
  const vNeck = Math.max(ax - (y - 1.03) * 0.55, 0.05 - z)
  return smax(d, -vNeck, 0.01)
}

// --- Stole ------------------------------------------------------------------

const STOLE_X = 0.165
const STOLE_HALF_WIDTH = 0.058
const STOLE_END = 0.52
const STOLE_BOUNDS: Bounds = { min: [-0.3, 0.46, -0.1], size: [0.6, 0.82, 0.6] }

/** Two flat bands lying on the front of the gown, over the shoulders. */
function stoleField(x: number, y: number, z: number): number {
  const band = Math.abs(Math.abs(x) - STOLE_X) - STOLE_HALF_WIDTH
  return smax(gownField(x, y, z) - 0.018, Math.max(band, STOLE_END - y, -z), 0.012)
}

/** How far forward the stole's surface is at a point, for placing things on it. */
function stoleFront(x: number, y: number): number {
  let z = 0.5
  while (z > 0 && gownField(x, y, z) > 0.018) z -= 0.002
  return z
}

/** Height where the maize changes to the blue end bands. */
const STOLE_BLUE_TOP = 0.6

// --- Shoes ------------------------------------------------------------------

const SHOE_BOUNDS: Bounds = { min: [-0.36, -0.03, -0.2], size: [0.72, 0.28, 0.52] }

function shoeField(x: number, y: number, z: number): number {
  return smax(bodyField(x, y, z) - 0.014, Math.max(y - 0.16, -0.002 - y), 0.015)
}

// --- Block M ----------------------------------------------------------------

/** A simple block letter M, 1 unit wide and centred on the origin. */
function blockM(): Shape {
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

// --- Cap --------------------------------------------------------------------

const BOARD_Y = 2.335
const TASSEL = [0.365, 0.365] as const // x, z where the cord drops off the board's edge

function Cap() {
  const [tx, tz] = TASSEL
  const top = BOARD_Y + 0.026
  return (
    <group>
      {/* Skullcap: the top slice of an ellipsoid just outside the hair. */}
      <mesh position={[0, 1.7, -0.01]} scale={[0.66, 0.63, 0.65]} castShadow receiveShadow>
        <sphereGeometry args={[1, 64, 24, 0, Math.PI * 2, 0, 0.88]} />
        <meshStandardMaterial color={BLACK} roughness={0.85} side={DoubleSide} />
      </mesh>
      {/* Mortarboard, with a corner pointing forward. */}
      <mesh position={[0, BOARD_Y, 0]} rotation={[0, Math.PI / 4, 0]} castShadow receiveShadow>
        <boxGeometry args={[1, 0.03, 1]} />
        <meshStandardMaterial color={BLACK} roughness={0.85} />
      </mesh>
      <mesh position={[0, top, 0]}>
        <sphereGeometry args={[0.028, 16, 12]} />
        <meshStandardMaterial color={BLACK} roughness={0.7} />
      </mesh>
      {/* Tassel, worn on the wearer's left. */}
      <Capsule from={[0, top, 0]} to={[tx, top, tz]} radius={0.009}>
        <meshStandardMaterial color={MAIZE} roughness={0.6} />
      </Capsule>
      <Capsule from={[tx, top, tz]} to={[tx, top - 0.2, tz]} radius={0.009}>
        <meshStandardMaterial color={MAIZE} roughness={0.6} />
      </Capsule>
      <mesh position={[tx, top - 0.2, tz]}>
        <sphereGeometry args={[0.024, 16, 12]} />
        <meshStandardMaterial color={BLUE} roughness={0.6} />
      </mesh>
      <mesh position={[tx, top - 0.29, tz]} castShadow>
        <cylinderGeometry args={[0.018, 0.034, 0.16, 16]} />
        <meshStandardMaterial color={MAIZE} roughness={0.8} />
      </mesh>
    </group>
  )
}

// --- Diploma ----------------------------------------------------------------

const PAPER = '#f6eed8'
/** Where the right hand grips the scroll, and the way the scroll points from there. */
const GRIP = [-0.452, 0.625, 0.135] as const
const SCROLL_TILT = new Quaternion().setFromUnitVectors(
  new Vector3(0, 1, 0),
  new Vector3(-0.42, 0.6, 0.68).normalize(),
)
const SCROLL_RADIUS = 0.04
const SCROLL_BELOW = 0.085 // length on each side of the grip
const SCROLL_ABOVE = 0.3

/** A rolled diploma tied with a ribbon. Inside the group, y runs along the scroll. */
function Diploma() {
  const length = SCROLL_ABOVE + SCROLL_BELOW
  const middle = (SCROLL_ABOVE - SCROLL_BELOW) / 2
  return (
    <group position={GRIP} quaternion={SCROLL_TILT}>
      <mesh position={[0, middle, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[SCROLL_RADIUS, SCROLL_RADIUS, length, 40]} />
        <meshStandardMaterial color={PAPER} roughness={0.75} />
      </mesh>
      {/* Rings on both ends suggest the rolled-up paper. */}
      {[SCROLL_ABOVE, -SCROLL_BELOW].map((y) =>
        [0.03, 0.018].map((r) => (
          <mesh key={`${y} ${r}`} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[r, 0.0022, 8, 32]} />
            <meshStandardMaterial color="#b59f72" roughness={0.8} />
          </mesh>
        )),
      )}
      <mesh position={[0, 0.16, 0]} castShadow>
        <cylinderGeometry args={[SCROLL_RADIUS + 0.004, SCROLL_RADIUS + 0.004, 0.045, 40]} />
        <meshStandardMaterial color={BLUE} roughness={0.5} />
      </mesh>
      <mesh position={[0, 0.16, 0]}>
        <cylinderGeometry args={[SCROLL_RADIUS + 0.006, SCROLL_RADIUS + 0.006, 0.017, 40]} />
        <meshStandardMaterial color={MAIZE} roughness={0.5} />
      </mesh>
    </group>
  )
}

// --- Outfit -----------------------------------------------------------------

function buildOutfit() {
  const stoleBounds = (y0: number, y1: number): Bounds => ({
    min: [STOLE_BOUNDS.min[0], y0, STOLE_BOUNDS.min[2]],
    size: [STOLE_BOUNDS.size[0], y1 - y0, STOLE_BOUNDS.size[2]],
  })
  const top = STOLE_BOUNDS.min[1] + STOLE_BOUNDS.size[1]
  const maize = (x: number, y: number, z: number) => Math.max(stoleField(x, y, z), STOLE_BLUE_TOP - y)
  const blue = (x: number, y: number, z: number) => Math.max(stoleField(x, y, z), y - STOLE_BLUE_TOP)
  return {
    gown: toGeometry(surfaceNets(gownField, GOWN_BOUNDS, STEP)),
    stole: toGeometry(surfaceNets(maize, stoleBounds(STOLE_BLUE_TOP - 0.04, top), 0.012)),
    stoleEnds: toGeometry(surfaceNets(blue, stoleBounds(STOLE_BOUNDS.min[1], STOLE_BLUE_TOP + 0.04), 0.012)),
    shoes: toGeometry(surfaceNets(shoeField, SHOE_BOUNDS, STEP)),
    letter: blockM(),
    letterZ: stoleFront(STOLE_X, 0.7),
  }
}

/** Wear it by placing it inside a Figure that uses MICHIGAN_GRADUATE_LOOK. */
export function MichiganGraduate() {
  const outfit = useMemo(buildOutfit, [])
  return (
    <group>
      <mesh geometry={outfit.gown} castShadow receiveShadow>
        <meshStandardMaterial color={BLACK} roughness={0.8} />
      </mesh>
      <mesh geometry={outfit.stole} castShadow receiveShadow>
        <meshStandardMaterial color={MAIZE} roughness={0.6} />
      </mesh>
      <mesh geometry={outfit.stoleEnds} castShadow receiveShadow>
        <meshStandardMaterial color={BLUE} roughness={0.6} />
      </mesh>
      <mesh geometry={outfit.shoes} castShadow receiveShadow>
        <meshStandardMaterial color={BLACK} roughness={0.35} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * STOLE_X, 0.7, outfit.letterZ - 0.008]} rotation={[0, s * 0.42, 0]} scale={[0.092, 0.092, 1]}>
          <extrudeGeometry args={[outfit.letter, { depth: 0.014, bevelEnabled: false }]} />
          <meshStandardMaterial color={BLUE} roughness={0.6} />
        </mesh>
      ))}
      <Cap />
      <Diploma />
    </group>
  )
}
