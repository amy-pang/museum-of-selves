import { useEffect, useMemo } from 'react'
import { Quaternion, Shape, Vector3, type CanvasTexture } from 'three'
import { DEFAULT_LOOK, type Look } from '../figure/look'
import { surfaceNets } from '../figure/surfaceNets'
import { toGeometry } from '../figure/useFigureGeometry'
import {
  COLLAR_BOUNDS,
  collarField,
  drawTexture,
  frontOf,
  outwardAt,
  PACK_BOUNDS,
  packField,
  packPocketField,
  SHOE_BOUNDS,
  shoeField,
  soleField,
  STRAP_BOUNDS,
  strapsOn,
  SWEATER_BOUNDS,
  sweaterField,
  TROUSER_BOUNDS,
  trouserField,
} from './shared'

/**
 * Outfit: a Harvard master's student in computational science and engineering.
 * Cream sweater with a crimson block H, dark trousers, sneakers and a black
 * backpack. The left hand holds an open laptop, showing a code editor and a terminal.
 */

// Darker than the official #a51c30, because the studio lights brighten it.
const CRIMSON = '#7d1424'
const BLACK = '#141518'
const SOFT_BLACK = '#222429'
const CREAM = '#eadfc6'
const CREAM_SHADE = '#d6c8a8'
const WHITE = '#f5f4f0'
const CHARCOAL = '#33353b'
const SILVER = '#c3c8cd'

/** The painted clothes underneath match, so no other colour shows at the edges. */
export const HARVARD_MASTERS_LOOK: Look = {
  ...DEFAULT_LOOK,
  outfit: { top: CREAM, bottom: CHARCOAL },
}

const STEP = 0.015

/** A simple block letter H, 1 unit wide and centred on the origin. */
function blockH(): Shape {
  const quarter: [number, number][] = [
    [0.12, 0.1], [0.12, 0.3], [0.06, 0.3], [0.06, 0.5], [0.5, 0.5], [0.5, 0.3], [0.42, 0.3],
  ]
  const flip = (sx: number, sy: number, points: [number, number][]) =>
    points.map(([x, y]): [number, number] => [sx * x, sy * y])
  const back = [...quarter].reverse()
  const points = [...quarter, ...flip(1, -1, back), ...flip(-1, -1, quarter), ...flip(-1, 1, back)]
  const shape = new Shape()
  points.forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y)))
  shape.closePath()
  return shape
}

// --- Laptop -----------------------------------------------------------------

const CODE_COLORS = { key: '#ff7ab2', name: '#82cfff', text: '#e6e9ef', value: '#ffd479' } as const

/** Binary search in Python. Each line is an indent followed by coloured words. */
const CODE: [number, ...[keyof typeof CODE_COLORS, string][]][] = [
  [0, ['key', 'def '], ['name', 'search'], ['text', '(a, x):']],
  [1, ['text', 'lo, hi = '], ['value', '0'], ['text', ', '], ['name', 'len'], ['text', '(a)']],
  [1, ['key', 'while '], ['text', 'lo < hi:']],
  [2, ['text', 'm = (lo + hi) // '], ['value', '2']],
  [2, ['key', 'if '], ['text', 'a[m] < x: lo = m + '], ['value', '1']],
  [2, ['key', 'else'], ['text', ': hi = m']],
  [1, ['key', 'return '], ['text', 'lo']],
]

/** A code editor with a terminal underneath. */
function drawScreen(c: CanvasRenderingContext2D) {
  c.fillStyle = '#1b1f2a'
  c.fillRect(0, 0, 640, 420)

  // Title bar with window buttons and a file tab
  c.fillStyle = '#2b3040'
  c.fillRect(0, 0, 640, 40)
  ;['#ff5f57', '#febc2e', '#28c840'].forEach((color, i) => {
    c.fillStyle = color
    c.beginPath()
    c.arc(26 + i * 28, 20, 9, 0, Math.PI * 2)
    c.fill()
  })
  c.textBaseline = 'middle'
  c.font = '20px ui-monospace, Menlo, monospace'
  c.fillStyle = '#b8bfcc'
  c.fillText('search.py', 124, 21)

  c.font = 'bold 25px ui-monospace, Menlo, monospace'
  CODE.forEach(([indent, ...words], row) => {
    const y = 64 + row * 35
    c.fillStyle = '#5b6275'
    c.fillText(String(row + 1), 18, y)
    let x = 56 + indent * 44
    for (const [kind, word] of words) {
      c.fillStyle = CODE_COLORS[kind]
      c.fillText(word, x, y)
      x += c.measureText(word).width
    }
  })

  // Terminal
  c.fillStyle = '#0d1017'
  c.fillRect(0, 308, 640, 112)
  c.fillStyle = '#e6e9ef'
  c.fillText('$ pytest', 18, 338)
  c.fillStyle = '#4dff88'
  c.fillText('12 passed', 18, 382)
  c.fillRect(170, 369, 14, 26)
}

/** Open laptop held at the hinge by the left hand, with the screen facing forward. */
function Laptop({ screen }: { screen: CanvasTexture }) {
  const silver = <meshStandardMaterial color={SILVER} metalness={0.15} roughness={0.4} />
  return (
    <group position={[0.535, 0.615, 0.2]} rotation={[0.14, 0.1, 0]}>
      <mesh position={[0, 0, 0.11]} castShadow receiveShadow>
        <boxGeometry args={[0.34, 0.016, 0.22]} />
        {silver}
      </mesh>
      {[0.045, 0.073, 0.101].map((z) => (
        <mesh key={z} position={[0, 0.009, z]}>
          <boxGeometry args={[0.29, 0.004, 0.02]} />
          <meshStandardMaterial color="#2a2d33" roughness={0.7} />
        </mesh>
      ))}
      <mesh position={[0, 0.009, 0.17]}>
        <boxGeometry args={[0.11, 0.003, 0.06]} />
        <meshStandardMaterial color="#a9afb5" roughness={0.5} />
      </mesh>
      <group rotation={[-0.32, 0, 0]}>
        <mesh position={[0, 0.115, 0]} castShadow>
          <boxGeometry args={[0.34, 0.23, 0.012]} />
          {silver}
        </mesh>
        <mesh position={[0, 0.115, 0.0065]}>
          <planeGeometry args={[0.318, 0.2087]} />
          <meshBasicMaterial map={screen} toneMapped={false} />
        </mesh>
      </group>
    </group>
  )
}

// --- Outfit -----------------------------------------------------------------

function buildOutfit() {
  const letterAt = frontOf(sweaterField, 0, 0.91)
  return {
    sweater: toGeometry(surfaceNets(sweaterField, SWEATER_BOUNDS, STEP)),
    collar: toGeometry(surfaceNets(collarField, COLLAR_BOUNDS, 0.012)),
    straps: toGeometry(surfaceNets(strapsOn(sweaterField), STRAP_BOUNDS, 0.012)),
    pack: toGeometry(surfaceNets(packField, PACK_BOUNDS, 0.018)),
    packPocket: toGeometry(surfaceNets(packPocketField, PACK_BOUNDS, 0.018)),
    trousers: toGeometry(surfaceNets(trouserField, TROUSER_BOUNDS, STEP)),
    shoes: toGeometry(surfaceNets(shoeField, SHOE_BOUNDS, STEP)),
    soles: toGeometry(surfaceNets(soleField, SHOE_BOUNDS, 0.012)),
    letter: blockH(),
    letterAt,
    letterFacing: new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), outwardAt(sweaterField, letterAt)),
  }
}

/** Wear it by placing it inside a Figure that uses HARVARD_MASTERS_LOOK. */
export function HarvardMasters() {
  const outfit = useMemo(buildOutfit, [])
  const screen = useMemo(() => drawTexture(640, 420, drawScreen), [])
  useEffect(() => () => screen.dispose(), [screen])

  return (
    <group>
      {(
        [
          [outfit.sweater, CREAM, 0.95],
          [outfit.collar, CREAM_SHADE, 0.95],
          [outfit.straps, BLACK, 0.85],
          [outfit.pack, BLACK, 0.85],
          [outfit.packPocket, SOFT_BLACK, 0.85],
          [outfit.trousers, CHARCOAL, 0.85],
          [outfit.shoes, WHITE, 0.6],
          [outfit.soles, CRIMSON, 0.6],
        ] as const
      ).map(([geometry, color, roughness]) => (
        <mesh key={geometry.uuid} geometry={geometry} castShadow receiveShadow>
          <meshStandardMaterial color={color} roughness={roughness} />
        </mesh>
      ))}
      <group position={outfit.letterAt} quaternion={outfit.letterFacing}>
        <mesh position={[0, 0, -0.022]} scale={[0.19, 0.2, 1]}>
          <extrudeGeometry args={[outfit.letter, { depth: 0.032, bevelEnabled: false }]} />
          <meshStandardMaterial color={CRIMSON} roughness={0.9} />
        </mesh>
      </group>
      <Laptop screen={screen} />
    </group>
  )
}
