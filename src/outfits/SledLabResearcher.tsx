import { useEffect, useMemo } from 'react'
import { Quaternion, Shape, Vector3, type BufferGeometry, type CanvasTexture } from 'three'
import { Capsule } from '../components/Capsule'
import { DEFAULT_LOOK, type Look } from '../figure/look'
import { smin, type Bounds, type Vec3 } from '../figure/sdf'
import { surfaceNets } from '../figure/surfaceNets'
import { toGeometry } from '../figure/useFigureGeometry'
import {
  blockM,
  COLLAR_BOUNDS,
  collarField,
  drawTexture,
  frontOf,
  outwardAt,
  roundedBox,
  SHOE_BOUNDS,
  shoeField,
  soleField,
  SWEATER_BOUNDS,
  sweaterField,
  TROUSER_BOUNDS,
  trouserField,
} from './shared'

/**
 * Outfit: a SLED lab researcher at the University of Michigan, in multi-agent systems and NLP.
 * Navy sweater with a maize block M, khaki trousers and white sneakers. The left hand
 * holds a paper. On the stand, three robot agents solve an Einstein puzzle together: which
 * coloured shape goes in which bin? The information is asymmetric, so each one holds a
 * different clue and they can only solve it by sharing.
 */

const NAVY = '#12305a'
const NAVY_SHADE = '#0b2142'
const MAIZE = '#ffcb05'
const KHAKI = '#b49a70'
const WHITE = '#f5f4f0'
const INK = '#1a2233'

/** The painted clothes underneath match, so no other colour shows at the edges. */
export const SLED_LAB_RESEARCHER_LOOK: Look = {
  ...DEFAULT_LOOK,
  outfit: { top: NAVY, bottom: KHAKI },
}

const STEP = 0.015

// --- Robot agents -----------------------------------------------------------

type Kind = 'ball' | 'cube' | 'pyramid'
const SHAPE_COLORS: Record<Kind, string> = { ball: '#e0453a', cube: '#35a853', pyramid: '#3b78e0' }

interface Agent {
  position: Vec3
  turn: number
  color: string
  /** What only this agent knows: a shape, how it relates to a bin, and the bin. */
  clue: [Kind, '→' | '≠', string]
}

/**
 * The three agents. With one shape per bin, no single clue is enough, but together they are:
 * the ball goes in A, the cube isn't in B so it goes in C, and that leaves the pyramid for B.
 */
const AGENTS: Agent[] = [
  { position: [-0.79, 0, 0.14], turn: 0.4, color: '#f2b705', clue: ['ball', '→', 'A'] },
  { position: [-0.47, 0, 0.62], turn: 0.25, color: '#35b5a6', clue: ['cube', '≠', 'B'] },
  { position: [0.7, 0, 0.42], turn: -0.35, color: '#f0725c', clue: ['pyramid', '→', '?'] },
]

/** Draws a shape flat: a circle, square or triangle, centred on x, y. */
function drawShape(c: CanvasRenderingContext2D, kind: Kind, x: number, y: number, size: number) {
  const r = size / 2
  c.fillStyle = SHAPE_COLORS[kind]
  c.beginPath()
  if (kind === 'ball') c.arc(x, y, r, 0, Math.PI * 2)
  else if (kind === 'cube') c.rect(x - r * 0.9, y - r * 0.9, size * 0.9, size * 0.9)
  else {
    c.moveTo(x, y - r)
    c.lineTo(x + r * 1.1, y + r * 0.9)
    c.lineTo(x - r * 1.1, y + r * 0.9)
  }
  c.fill()
}

const ROBOT_BOUNDS: Bounds = { min: [-0.14, -0.01, -0.1], size: [0.28, 0.3, 0.2] }

/** A little robot standing at y = 0 and facing +z: rounded body, big head, two feet. */
function robotField(x: number, y: number, z: number): number {
  const ax = Math.abs(x)
  const head = roundedBox(x, y, z, [0, 0.2, 0], [0.095, 0.065, 0.07], 0.04)
  const body = roundedBox(x, y, z, [0, 0.085, 0], [0.06, 0.055, 0.048], 0.03)
  const foot = roundedBox(ax, y, z, [0.034, 0.02, 0.008], [0.026, 0.02, 0.038], 0.015)
  return smin(Math.min(head, smin(body, foot, 0.01)), body, 0.015)
}

function Robot({ geometry, color }: { geometry: BufferGeometry; color: string }) {
  return (
    <group>
      <mesh geometry={geometry} castShadow receiveShadow>
        <meshStandardMaterial color={color} roughness={0.45} />
      </mesh>
      {/* Face screen with glowing eyes */}
      <mesh position={[0, 0.2, 0.066]}>
        <boxGeometry args={[0.138, 0.078, 0.014]} />
        <meshStandardMaterial color={INK} roughness={0.25} />
      </mesh>
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh position={[s * 0.034, 0.203, 0.074]} scale={[1, 1.35, 0.4]}>
            <sphereGeometry args={[0.012, 16, 12]} />
            <meshBasicMaterial color="#bff6ff" toneMapped={false} />
          </mesh>
          <Capsule from={[s * 0.064, 0.105, 0.005]} to={[s * 0.088, 0.065, 0.025]} radius={0.013}>
            <meshStandardMaterial color={color} roughness={0.45} />
          </Capsule>
        </group>
      ))}
      <Capsule from={[0, 0.26, 0]} to={[0, 0.295, 0]} radius={0.005}>
        <meshStandardMaterial color={INK} roughness={0.5} />
      </Capsule>
      <mesh position={[0, 0.305, 0]}>
        <sphereGeometry args={[0.014, 16, 12]} />
        <meshBasicMaterial color={MAIZE} toneMapped={false} />
      </mesh>
    </group>
  )
}

/** A speech bubble outline with its tail pointing down to the origin. */
function bubbleShape(): Shape {
  const [w, bottom, top, r] = [0.125, 0.032, 0.132, 0.034] // half-width, edges, corner radius
  const s = new Shape()
  s.moveTo(0, 0)
  s.lineTo(0.026, bottom)
  s.lineTo(w - r, bottom)
  s.quadraticCurveTo(w, bottom, w, bottom + r)
  s.lineTo(w, top - r)
  s.quadraticCurveTo(w, top, w - r, top)
  s.lineTo(-w + r, top)
  s.quadraticCurveTo(-w, top, -w, top - r)
  s.lineTo(-w, bottom + r)
  s.quadraticCurveTo(-w, bottom, -w + r, bottom)
  s.lineTo(-0.014, bottom)
  s.closePath()
  return s
}

function Bubble({ shape, text }: { shape: Shape; text: CanvasTexture }) {
  return (
    <group position={[0, 0.332, 0]}>
      <mesh castShadow>
        <extrudeGeometry args={[shape, { depth: 0.014, bevelEnabled: false, curveSegments: 8 }]} />
        <meshStandardMaterial color="#ffffff" roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.082, 0.0155]}>
        <planeGeometry args={[0.22, 0.08]} />
        <meshBasicMaterial map={text} transparent toneMapped={false} />
      </mesh>
    </group>
  )
}

// --- The puzzle: shapes and bins --------------------------------------------

const BINS = ['A', 'B', 'C']
const BIN_GAP = 0.165
const BINS_CENTER: Vec3 = [-0.02, 0, 0.74]

/** An open box with its letter on the front. */
function Bin({ label }: { label: CanvasTexture }) {
  const [w, h, d, wall] = [0.14, 0.105, 0.12, 0.008]
  const sides: [Vec3, Vec3][] = [
    [[0, wall / 2, 0], [w, wall, d]],
    [[0, h / 2, d / 2], [w, h, wall]],
    [[0, h / 2, -d / 2], [w, h, wall]],
    [[w / 2, h / 2, 0], [wall, h, d + wall]],
    [[-w / 2, h / 2, 0], [wall, h, d + wall]],
  ]
  return (
    <group>
      {sides.map(([at, size], i) => (
        <mesh key={i} position={at} castShadow receiveShadow>
          <boxGeometry args={size} />
          <meshStandardMaterial color="#8d97a8" roughness={0.7} />
        </mesh>
      ))}
      <mesh position={[0, h / 2, d / 2 + wall / 2 + 0.001]}>
        <planeGeometry args={[0.08, 0.08]} />
        <meshStandardMaterial map={label} roughness={0.7} />
      </mesh>
    </group>
  )
}

function Piece({ kind, position, turn = 0 }: { kind: Kind; position: Vec3; turn?: number }) {
  return (
    <mesh position={position} rotation={[0, turn, 0]} castShadow receiveShadow>
      {kind === 'ball' && <sphereGeometry args={[0.046, 32, 20]} />}
      {kind === 'cube' && <boxGeometry args={[0.076, 0.076, 0.076]} />}
      {kind === 'pyramid' && <coneGeometry args={[0.062, 0.092, 4]} />}
      <meshStandardMaterial color={SHAPE_COLORS[kind]} roughness={0.45} flatShading={kind === 'pyramid'} />
    </mesh>
  )
}

/** Dots hopping from an agent to the bins: its piece of the puzzle, being shared. */
function clueDots([x, , z]: Vec3): Vec3[] {
  const toX = BINS_CENTER[0] + Math.sign(x - BINS_CENTER[0]) * BIN_GAP * 1.35
  const toZ = BINS_CENTER[2] - 0.03
  const count = Math.max(Math.round(Math.hypot(toX - x, toZ - z) / 0.062), 4)
  return Array.from({ length: count - 1 }, (_, i) => {
    const t = (i + 1) / count
    return [x + (toX - x) * t, 0.08 + 0.4 * t * (1 - t), z + (toZ - z) * t]
  })
}

// --- Paper ------------------------------------------------------------------

/** First page of a paper: title, the puzzle's logic grid half filled in, and text. */
function drawPaper(c: CanvasRenderingContext2D) {
  c.fillStyle = '#fffdf8'
  c.fillRect(0, 0, 420, 560)
  c.fillStyle = INK
  c.textAlign = 'center'
  c.font = 'bold 58px Georgia, serif'
  c.fillText('Einstein', 210, 74)
  c.fillText('Puzzle', 210, 134)

  // Logic grid: a column per bin, a row per shape. The last step is still open.
  const [x0, y0, w, h] = [50, 160, 80, 54]
  const rows: [Kind, string[]][] = [
    ['ball', ['✓', '✗', '✗']],
    ['cube', ['✗', '✗', '?']],
    ['pyramid', ['✗', '?', '?']],
  ]
  const marks: Record<string, string> = { '✓': '#1f9d55', '✗': '#c9504a', '?': INK }
  c.textBaseline = 'middle'
  c.font = 'bold 40px system-ui, sans-serif'
  c.strokeStyle = '#8891a1'
  c.lineWidth = 4
  for (let row = 0; row < 4; row++) for (let col = 0; col < 4; col++) c.strokeRect(x0 + col * w, y0 + row * h, w, h)
  c.fillStyle = INK
  BINS.forEach((bin, i) => c.fillText(bin, x0 + (i + 1.5) * w, y0 + h / 2 + 3))
  rows.forEach(([kind, cells], row) => {
    const y = y0 + (row + 1.5) * h
    drawShape(c, kind, x0 + w / 2, y, 38)
    cells.forEach((mark, i) => {
      c.fillStyle = marks[mark]
      c.fillText(mark, x0 + (i + 1.5) * w, y + 3)
    })
  })
  c.fillStyle = '#9aa1ae'
  for (const x of [35, 222]) for (let row = 0; row < 7; row++) c.fillRect(x, 404 + row * 20, row === 6 ? 100 : 163, 9)
}

function Paper({ page }: { page: CanvasTexture }) {
  return (
    <group position={[0.5, 0.655, 0.215]} rotation={[-0.1, 0.12, -0.06]}>
      {[0, 1, 2].map((i) => (
        <mesh key={i} position={[i * 0.004, -i * 0.003, -i * 0.005]} rotation={[0, 0, -i * 0.025]} castShadow>
          <boxGeometry args={[0.225, 0.3, 0.003]} />
          <meshStandardMaterial color="#fbf8f0" roughness={0.9} />
        </mesh>
      ))}
      <mesh position={[0, 0, 0.0022]}>
        <planeGeometry args={[0.225, 0.3]} />
        <meshStandardMaterial map={page} roughness={0.9} />
      </mesh>
    </group>
  )
}

// --- Outfit -----------------------------------------------------------------

function buildOutfit() {
  const letterAt = frontOf(sweaterField, 0, 0.91)
  return {
    sweater: toGeometry(surfaceNets(sweaterField, SWEATER_BOUNDS, STEP)),
    collar: toGeometry(surfaceNets(collarField, COLLAR_BOUNDS, 0.012)),
    trousers: toGeometry(surfaceNets(trouserField, TROUSER_BOUNDS, STEP)),
    shoes: toGeometry(surfaceNets(shoeField, SHOE_BOUNDS, STEP)),
    soles: toGeometry(surfaceNets(soleField, SHOE_BOUNDS, 0.012)),
    robot: toGeometry(surfaceNets(robotField, ROBOT_BOUNDS, 0.007)),
    bubble: bubbleShape(),
    letter: blockM(),
    letterAt,
    letterFacing: new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), outwardAt(sweaterField, letterAt)),
  }
}

/** An agent's clue, such as: red circle → A. */
const drawClue = ([kind, relation, bin]: Agent['clue']) =>
  drawTexture(330, 120, (c) => {
    drawShape(c, kind, 72, 60, 78)
    c.fillStyle = INK
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = 'bold 76px system-ui, sans-serif'
    c.fillText(relation, 168, 62)
    c.fillText(bin, 264, 64)
  })

const drawBinLabel = (letter: string) =>
  drawTexture(128, 128, (c) => {
    c.fillStyle = '#ffffff'
    c.fillRect(0, 0, 128, 128)
    c.fillStyle = INK
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = 'bold 104px system-ui, sans-serif'
    c.fillText(letter, 64, 70)
  })

/** Wear it by placing it inside a Figure that uses SLED_LAB_RESEARCHER_LOOK. */
export function SledLabResearcher() {
  const outfit = useMemo(buildOutfit, [])
  const textures = useMemo(
    () => ({
      page: drawTexture(420, 560, drawPaper),
      clues: AGENTS.map((agent) => drawClue(agent.clue)),
      bins: BINS.map(drawBinLabel),
    }),
    [],
  )
  useEffect(() => () => [textures.page, ...textures.clues, ...textures.bins].forEach((t) => t.dispose()), [textures])

  return (
    <group>
      {(
        [
          [outfit.sweater, NAVY, 0.95],
          [outfit.collar, NAVY_SHADE, 0.95],
          [outfit.trousers, KHAKI, 0.85],
          [outfit.shoes, WHITE, 0.6],
          [outfit.soles, MAIZE, 0.6],
        ] as const
      ).map(([geometry, color, roughness]) => (
        <mesh key={geometry.uuid} geometry={geometry} castShadow receiveShadow>
          <meshStandardMaterial color={color} roughness={roughness} />
        </mesh>
      ))}
      <group position={outfit.letterAt} quaternion={outfit.letterFacing}>
        <mesh position={[0, 0, -0.022]} scale={[0.21, 0.21, 1]}>
          <extrudeGeometry args={[outfit.letter, { depth: 0.032, bevelEnabled: false }]} />
          <meshStandardMaterial color={MAIZE} roughness={0.8} />
        </mesh>
      </group>
      <Paper page={textures.page} />
      {AGENTS.map((agent, i) => (
        <group key={agent.color} position={agent.position} rotation={[0, agent.turn, 0]}>
          <Robot geometry={outfit.robot} color={agent.color} />
          <Bubble shape={outfit.bubble} text={textures.clues[i]} />
        </group>
      ))}
      {AGENTS.map((agent) =>
        clueDots(agent.position).map((position, i) => (
          <mesh key={`${agent.color} ${i}`} position={position}>
            <sphereGeometry args={[0.011, 12, 10]} />
            <meshBasicMaterial color={agent.color} toneMapped={false} />
          </mesh>
        )),
      )}
      {BINS.map((bin, i) => (
        <group key={bin} position={[BINS_CENTER[0] + (i - 1) * BIN_GAP, 0, BINS_CENTER[2]]}>
          <Bin label={textures.bins[i]} />
        </group>
      ))}
      {/* The ball is already sorted into A; the other two are waiting. */}
      <Piece kind="ball" position={[BINS_CENTER[0] - BIN_GAP, 0.105, BINS_CENTER[2]]} />
      <Piece kind="cube" position={[0.29, 0.038, 0.82]} turn={0.35} />
      <Piece kind="pyramid" position={[0.42, 0.046, 0.76]} turn={0.9} />
    </group>
  )
}
