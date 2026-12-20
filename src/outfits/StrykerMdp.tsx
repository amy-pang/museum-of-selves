import { useEffect, useMemo } from 'react'
import { CanvasTexture, Quaternion, Shape, SRGBColorSpace, Vector3 } from 'three'
import { Capsule } from '../components/Capsule'
import { bodyField } from '../figure/body'
import { DEFAULT_LOOK, type Look } from '../figure/look'
import { clamp, smax, smin, type Bounds, type Vec3 } from '../figure/sdf'
import { surfaceNets } from '../figure/surfaceNets'
import { toGeometry } from '../figure/useFigureGeometry'
import { blockM, Cord, frontOf, SHOE_BOUNDS, shoeField, soleField, TROUSER_BOUNDS, trouserField } from './shared'

/**
 * Outfit: Stryker MDP, a student project on tracking surgical instruments with computer vision.
 * Everyday computer science student clothes: a cream sweater with a block M, jeans,
 * sneakers, and headphones around the neck. The right hand holds a scalpel, framed by a
 * detection box. Beside it, a Raspberry Pi's camera module looks up at the scalpel. The left
 * hand holds a tablet showing the detections, next to a tray of suturing tools.
 */

const CREAM = '#efe6d3'
const CREAM_SHADE = '#ddd0b6'
const DENIM = '#38567c'
const ACCENT_BLUE = '#2b5c9e'
const MICHIGAN_BLUE = '#00274c'
const MAIZE = '#ffcb05'
const SHOE = '#f5f4f0'
const STEEL = '#c6ced6'
const DARK = '#23282e'
const TRACK_GREEN = '#4dff88'
const TRACK_YELLOW = '#ffd84d'
const TRACK_PINK = '#ff7ac0'
const DRAPE = '#3f7fb5'
const BOARD = '#1f8a4c'

/** The painted clothes underneath match, so no other colour shows at the edges. */
export const STRYKER_MDP_LOOK: Look = {
  ...DEFAULT_LOOK,
  outfit: { top: CREAM, bottom: DENIM },
}

const STEP = 0.015

// --- Sweater ----------------------------------------------------------------

const SWEATER_HEM = 0.63
const SWEATER_BOUNDS: Bounds = { min: [-0.64, 0.58, -0.46], size: [1.28, 0.7, 0.92] }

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

function sweaterField(x: number, y: number, z: number): number {
  const yoke = smax(bodyField(x, y, z) - 0.027, 1.0 - y, 0.12)
  const band = 0.016 * clamp((SWEATER_HEM + 0.06 - y) / 0.02, 0, 1) // ribbed hem
  const rx = 0.36 - band, rz = 0.33 - band
  const middle = smax((Math.hypot(x / rx, z / rz) - 1) * rz, Math.max(SWEATER_HEM - y, y - 1.12), 0.04)
  const d = smin(smin(yoke, middle, 0.08), sleeveField(Math.abs(x), y, z), 0.03)
  return smax(d, y - 1.2, 0.015)
}

/** Ribbed crew neck. */
const collarField = (x: number, y: number, z: number) =>
  smax(bodyField(x, y, z) - 0.036, Math.abs(y - 1.19) - 0.02, 0.015)

// --- Headphones -------------------------------------------------------------

const HEADPHONE_BLACK = '#0b0b0d'

/** Works out where the headphones touch the sweater, so nothing floats or tilts away. */
function fitHeadphones() {
  // Each ear cup lies flat: it faces straight out from the chest at that point.
  const [x, y, z] = frontOf(sweaterField, 0.2, 1.085)
  const e = 0.01
  const slope = (dx: number, dy: number, dz: number) =>
    sweaterField(x + dx, y + dy, z + dz) - sweaterField(x - dx, y - dy, z - dz)
  const out = new Vector3(slope(e, 0, 0), slope(0, e, 0), slope(0, 0, e)).normalize()

  // The band runs from one cup, round the back of the collar, to the other.
  const surface = (px: number, py: number, pz: number) =>
    Math.min(sweaterField(px, py, pz), collarField(px, py, pz), bodyField(px, py, pz))
  const start = Math.atan2(z, x)
  const count = 40
  const band = Array.from({ length: count + 1 }, (_, i): Vec3 => {
    const t = i / count
    const a = start - t * (Math.PI + 2 * start)
    const rise = clamp(Math.min(t, 1 - t) / 0.13, 0, 1)
    const py = y + 0.03 + (1.205 - y - 0.03) * rise * (2 - rise)
    let r = 0.6
    while (r > 0.1 && surface(r * Math.cos(a), py, r * Math.sin(a)) > 0.012) r -= 0.002
    return [r * Math.cos(a), py, r * Math.sin(a)]
  })
  const cups = [-1, 1].map((s) => ({
    position: [s * x, y, z] as Vec3,
    facing: new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), new Vector3(s * out.x, out.y, out.z)),
  }))
  return { band, cups }
}

/** All-black headphones resting around the neck. */
function Headphones({ fit }: { fit: ReturnType<typeof fitHeadphones> }) {
  return (
    <group>
      <Cord points={fit.band} radius={0.018} color={HEADPHONE_BLACK} />
      {fit.cups.map(({ position, facing }) => (
        <group key={position[0]} position={position} quaternion={facing}>
          {/* Cushion, pressed slightly into the sweater */}
          <mesh position={[0, 0, 0.008]} castShadow>
            <torusGeometry args={[0.05, 0.018, 16, 40]} />
            <meshStandardMaterial color={HEADPHONE_BLACK} roughness={0.85} />
          </mesh>
          {/* Rounded outer shell */}
          <mesh position={[0, 0, 0.014]} scale={[0.062, 0.062, 0.028]} castShadow>
            <sphereGeometry args={[1, 40, 24]} />
            <meshStandardMaterial color={HEADPHONE_BLACK} roughness={0.35} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

// --- Surgical instruments ---------------------------------------------------

const steel = <meshStandardMaterial color={STEEL} metalness={0.15} roughness={0.35} />

/** Where the right hand grips the scalpel, and the way it points from there. */
const GRIP = [-0.452, 0.635, 0.15] as const
const TILT = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), new Vector3(-0.4, 0.66, 0.64).normalize())

const BLADE = new Shape()
BLADE.moveTo(-0.014, 0)
BLADE.lineTo(-0.014, 0.1)
BLADE.quadraticCurveTo(0.018, 0.075, 0.018, 0.03)
BLADE.lineTo(0.012, 0)
BLADE.closePath()

/** Inside the group, y runs from the end of the handle up to the blade. */
function Scalpel() {
  return (
    <group position={GRIP} quaternion={TILT}>
      <mesh position={[0, 0.075, 0]} castShadow>
        <boxGeometry args={[0.032, 0.27, 0.016]} />
        {steel}
      </mesh>
      {[0.1, 0.12, 0.14, 0.16].map((y) => (
        <mesh key={y} position={[0, y, 0]}>
          <boxGeometry args={[0.034, 0.006, 0.018]} />
          <meshStandardMaterial color="#7d8790" roughness={0.5} />
        </mesh>
      ))}
      <mesh position={[0, 0.205, -0.003]} castShadow>
        <extrudeGeometry args={[BLADE, { depth: 0.006, bevelEnabled: false }]} />
        <meshStandardMaterial color="#eef3f6" metalness={0.1} roughness={0.2} />
      </mesh>
    </group>
  )
}

/** Scissors or a needle driver, lying flat and 0.2 long. `open` is how far the jaws part. */
function RingTool({ open }: { open: number }) {
  return (
    <group>
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh position={[s * 0.021, 0, 0.085]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.016, 0.005, 8, 24]} />
            {steel}
          </mesh>
          <Capsule from={[s * 0.015, 0, 0.07]} to={[-s * 0.002, 0, -0.03]} radius={0.0058}>
            {steel}
          </Capsule>
          <Capsule from={[-s * 0.002, 0, -0.03]} to={[-s * (0.003 + open), 0, -0.095]} radius={0.0062}>
            {steel}
          </Capsule>
        </group>
      ))}
    </group>
  )
}

const SUTURE: Vec3[] = [
  [0.027, 0, 0], [0.04, 0, 0.03], [0.02, 0, 0.055], [-0.012, 0, 0.045], [-0.02, 0, 0.07], [0.012, 0, 0.09],
]

/** Tray tilted toward the viewer: needle driver, forceps, scissors, and a curved needle with suture. */
function InstrumentTray() {
  return (
    <group position={[0.67, 0.085, 0.3]} rotation={[0.5, -0.2, 0, 'YXZ']}>
      <mesh castShadow receiveShadow>
        <boxGeometry args={[0.36, 0.024, 0.26]} />
        {steel}
      </mesh>
      <mesh position={[0, 0.0125, 0]} receiveShadow>
        <boxGeometry args={[0.33, 0.006, 0.23]} />
        <meshStandardMaterial color={DRAPE} roughness={0.9} />
      </mesh>
      {/* Foot that props up the back edge. */}
      <mesh position={[0, -0.055, -0.08]} rotation={[-0.5, 0, 0]}>
        <boxGeometry args={[0.26, 0.1, 0.02]} />
        {steel}
      </mesh>
      <group position={[0, 0.022, 0]}>
        <group position={[-0.125, 0, 0]}>
          <RingTool open={0} />
        </group>
        <group position={[-0.045, 0, 0]}>
          <RingTool open={0.014} />
        </group>
        {/* Forceps */}
        {[-1, 1].map((s) => (
          <Capsule key={s} from={[0.03, 0, 0.095]} to={[0.03 + s * 0.014, 0, -0.09]} radius={0.0055}>
            {steel}
          </Capsule>
        ))}
        <group position={[0.105, 0, -0.045]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.027, 0.004, 8, 28, Math.PI * 1.15]} />
            {steel}
          </mesh>
          <Cord points={SUTURE} radius={0.0035} color="#2c2350" />
        </group>
      </group>
    </group>
  )
}

// --- Raspberry Pi -----------------------------------------------------------

const RIG_X = -0.74
const CAMERA: Vec3 = [RIG_X, 0.47, 0.12]
/** Turns the camera so its lens looks straight at the scalpel. */
const CAMERA_AIM = new Quaternion().setFromUnitVectors(
  new Vector3(0, 0, 1),
  new Vector3(-0.54, 0.79, 0.31).sub(new Vector3(...CAMERA)).normalize(),
)

/** One block on the circuit board. */
function Part({ at, size, color }: { at: Vec3; size: [number, number, number]; color: string }) {
  return (
    <mesh position={at} castShadow>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} roughness={0.45} />
    </mesh>
  )
}

/** A Raspberry Pi on a small stand, with a ribbon cable up to its camera module. */
function CameraRig() {
  return (
    <group>
      <mesh position={[RIG_X, 0.012, 0.08]} castShadow receiveShadow>
        <cylinderGeometry args={[0.1, 0.11, 0.024, 40]} />
        <meshStandardMaterial color={DARK} roughness={0.5} />
      </mesh>
      <Capsule from={[RIG_X, 0.02, 0.08]} to={[RIG_X, 0.455, 0.1]} radius={0.011}>
        <meshStandardMaterial color={DARK} roughness={0.5} />
      </Capsule>
      <group position={[RIG_X, 0.22, 0.118]}>
        <Part at={[0, 0, 0]} size={[0.25, 0.165, 0.01]} color={BOARD} />
        <Part at={[-0.03, -0.005, 0.01]} size={[0.045, 0.045, 0.012]} color="#c3c9ce" />
        <Part at={[0.03, 0.005, 0.009]} size={[0.03, 0.036, 0.009]} color="#17191c" />
        {/* Header pins along the top */}
        <Part at={[-0.025, 0.067, 0.012]} size={[0.17, 0.018, 0.014]} color="#17191c" />
        {Array.from({ length: 10 }, (_, i) => (
          <Part key={i} at={[-0.1 + i * 0.0167, 0.067, 0.021]} size={[0.005, 0.011, 0.008]} color="#e2b64a" />
        ))}
        {/* USB and network ports on the right, power and video along the bottom */}
        {[0.05, 0.0, -0.052].map((y) => (
          <Part key={y} at={[0.1, y, 0.02]} size={[0.062, 0.042, 0.032]} color="#d3d8dc" />
        ))}
        {[0.05, 0.0, -0.052].map((y) => (
          <Part key={y} at={[0.1, y, 0.0365]} size={[0.046, 0.024, 0.002]} color="#2b3036" />
        ))}
        <Part at={[-0.085, -0.073, 0.011]} size={[0.026, 0.018, 0.014]} color="#d3d8dc" />
        <Part at={[-0.04, -0.073, 0.011]} size={[0.03, 0.018, 0.014]} color="#d3d8dc" />
        <mesh position={[-0.108, -0.04, 0.008]}>
          <sphereGeometry args={[0.006, 12, 8]} />
          <meshBasicMaterial color={TRACK_GREEN} toneMapped={false} />
        </mesh>
      </group>
      {/* Ribbon cable */}
      <mesh position={[RIG_X, 0.38, 0.122]} rotation={[0.02, 0, 0]}>
        <boxGeometry args={[0.042, 0.16, 0.004]} />
        <meshStandardMaterial color="#f1f3f4" roughness={0.5} />
      </mesh>
      {/* Camera module: the lens points along +z. */}
      <group position={CAMERA} quaternion={CAMERA_AIM}>
        <Part at={[0, 0, 0]} size={[0.095, 0.095, 0.012]} color={BOARD} />
        <Part at={[0, 0, 0.014]} size={[0.05, 0.05, 0.018]} color="#17191c" />
        <mesh position={[0, 0, 0.032]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.021, 0.021, 0.026, 28]} />
          <meshStandardMaterial color="#2b3036" roughness={0.4} />
        </mesh>
        <mesh position={[0, 0, 0.046]}>
          <circleGeometry args={[0.015, 24]} />
          <meshStandardMaterial color="#3d6fb0" roughness={0.08} />
        </mesh>
      </group>
    </group>
  )
}

// --- Drawn screens ----------------------------------------------------------

/** Draws onto a canvas and returns it as a texture. */
function drawTexture(width: number, height: number, draw: (c: CanvasRenderingContext2D) => void): CanvasTexture {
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

/** A name tag for a detection, as drawn by an object detector. */
function drawLabel(c: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, color: string) {
  c.font = `bold ${size}px ui-monospace, Menlo, monospace`
  c.fillStyle = color
  c.fillRect(x, y, c.measureText(text).width + size * 0.6, size * 1.3)
  c.fillStyle = '#06210f'
  c.textBaseline = 'middle'
  c.fillText(text, x + size * 0.3, y + size * 0.69)
}

/** The camera's view: instruments on a blue drape, each with its detection box. */
function drawScreen(c: CanvasRenderingContext2D) {
  c.fillStyle = '#2f6b9c'
  c.fillRect(0, 0, 640, 440)

  const line = (points: number[][], width: number, color: string) => {
    c.strokeStyle = color
    c.lineWidth = width
    c.lineCap = c.lineJoin = 'round'
    c.beginPath()
    points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)))
    c.stroke()
  }
  const ring = (x: number, y: number) => {
    c.beginPath()
    c.arc(x, y, 19, 0, Math.PI * 2)
    c.stroke()
  }
  const metal = '#dfe6eb'
  // Scalpel
  line([[110, 375], [110, 220]], 24, metal)
  line([[106, 205], [110, 135]], 14, '#ffffff')
  // Needle driver
  line([[292, 345], [322, 215], [322, 125]], 13, metal)
  line([[352, 345], [322, 215], [326, 125]], 13, metal)
  ring(286, 362)
  ring(358, 362)
  // Curved needle with suture
  c.strokeStyle = '#ffffff'
  c.lineWidth = 11
  c.beginPath()
  c.arc(530, 215, 52, Math.PI * 0.95, Math.PI * 2.1)
  c.stroke()
  line([[580, 232], [560, 300], [500, 290], [490, 350], [560, 365]], 6, '#1d1740')

  const box = (x: number, y: number, w: number, h: number, color: string, text: string) => {
    c.strokeStyle = color
    c.lineWidth = 8
    c.strokeRect(x, y, w, h)
    drawLabel(c, text, x - 4, y - 46, 34, color)
  }
  box(50, 105, 120, 295, TRACK_GREEN, 'scalpel')
  box(242, 105, 160, 295, TRACK_YELLOW, 'driver')
  box(455, 140, 150, 260, TRACK_PINK, 'suture')
}

/** Tablet facing forward, in the left hand. */
function Tablet({ screen }: { screen: CanvasTexture }) {
  return (
    <group position={[0.52, 0.7, 0.245]} rotation={[-0.2, 0.12, -0.05]}>
      <mesh castShadow>
        <boxGeometry args={[0.34, 0.245, 0.018]} />
        <meshStandardMaterial color={DARK} roughness={0.4} />
      </mesh>
      <mesh position={[0, 0, 0.0095]}>
        <planeGeometry args={[0.312, 0.2145]} />
        <meshBasicMaterial map={screen} toneMapped={false} />
      </mesh>
    </group>
  )
}

/** Corner brackets of a detection box, floating around the scalpel. */
function DetectionBox({ label }: { label: CanvasTexture }) {
  const [w, h, arm] = [0.15, 0.205, 0.06] // half-width, half-height, bracket length
  return (
    <group position={[-0.545, 0.765, 0.33]}>
      {[-1, 1].flatMap((sx) =>
        [-1, 1].flatMap((sy) => {
          const corner: Vec3 = [sx * w, sy * h, 0]
          const ends: Vec3[] = [[sx * (w - arm), sy * h, 0], [sx * w, sy * (h - arm), 0]]
          return ends.map((end, i) => (
            <Capsule key={`${sx} ${sy} ${i}`} from={corner} to={end} radius={0.0055}>
              <meshBasicMaterial color={TRACK_GREEN} toneMapped={false} />
            </Capsule>
          ))
        }),
      )}
      <mesh position={[-w + 0.11, h + 0.034, 0]}>
        <planeGeometry args={[0.23, 0.04]} />
        <meshBasicMaterial map={label} toneMapped={false} />
      </mesh>
    </group>
  )
}

// --- Outfit -----------------------------------------------------------------

function buildOutfit() {
  return {
    sweater: toGeometry(surfaceNets(sweaterField, SWEATER_BOUNDS, STEP)),
    collar: toGeometry(surfaceNets(collarField, { min: [-0.5, 1.14, -0.45], size: [1, 0.1, 0.9] }, 0.012)),
    trousers: toGeometry(surfaceNets(trouserField, TROUSER_BOUNDS, STEP)),
    shoes: toGeometry(surfaceNets(shoeField, SHOE_BOUNDS, STEP)),
    soles: toGeometry(surfaceNets(soleField, SHOE_BOUNDS, 0.012)),
    headphones: fitHeadphones(),
    letter: blockM(),
    letterAt: frontOf(sweaterField, 0, 0.9),
    // Lean the letter to match the slope of the chest.
    letterTilt: Math.atan2(frontOf(sweaterField, 0, 0.97)[2] - frontOf(sweaterField, 0, 0.83)[2], 0.14),
  }
}

/** Wear it by placing it inside a Figure that uses STRYKER_MDP_LOOK. */
export function StrykerMdp() {
  const outfit = useMemo(buildOutfit, [])
  const textures = useMemo(
    () => ({
      screen: drawTexture(640, 440, drawScreen),
      label: drawTexture(460, 80, (c) => {
        c.fillStyle = TRACK_GREEN
        c.fillRect(0, 0, 460, 80)
        drawLabel(c, 'scalpel 0.97', 10, 5, 54, TRACK_GREEN)
      }),
    }),
    [],
  )
  useEffect(() => () => Object.values(textures).forEach((t) => t.dispose()), [textures])

  return (
    <group>
      {(
        [
          [outfit.sweater, CREAM, 0.95],
          [outfit.collar, CREAM_SHADE, 0.95],
          [outfit.trousers, DENIM, 0.85],
          [outfit.shoes, SHOE, 0.6],
          [outfit.soles, ACCENT_BLUE, 0.6],
        ] as const
      ).map(([geometry, color, roughness]) => (
        <mesh key={geometry.uuid} geometry={geometry} castShadow receiveShadow>
          <meshStandardMaterial color={color} roughness={roughness} />
        </mesh>
      ))}
      {/* Block M: blue, with a maize edge showing behind it. */}
      <group position={outfit.letterAt} rotation={[outfit.letterTilt, 0, 0]}>
        {(
          [
            [0.215, 0.222, 0.005, MAIZE],
            [0.19, 0.19, 0.011, MICHIGAN_BLUE],
          ] as const
        ).map(([width, height, front, color]) => (
          <mesh key={color} position={[0, 0, front - 0.03]} scale={[width, height, 1]}>
            <extrudeGeometry args={[outfit.letter, { depth: 0.03, bevelEnabled: false }]} />
            <meshStandardMaterial color={color} roughness={0.7} />
          </mesh>
        ))}
      </group>
      <Headphones fit={outfit.headphones} />
      <Scalpel />
      <CameraRig />
      <InstrumentTray />
      <DetectionBox label={textures.label} />
      <Tablet screen={textures.screen} />
    </group>
  )
}
