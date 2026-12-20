import { capsule, ellipsoid, smax, smin, sphere, type Bounds, type Vec3 } from './sdf'

/** Which part of the body a surface point belongs to. Used to paint clothes. */
export const Region = { Head: 0, Torso: 1, Arm: 2, Hand: 3, Leg: 4, Foot: 5 } as const
export type Region = (typeof Region)[keyof typeof Region]

// Proportions, in figure units (feet at y = 0, head centre at y = 1.68).
export const HEAD_CENTER = [0, 1.68, 0] as const
const HEAD_RADII = [0.58, 0.54, 0.56] as const

export const BODY_BOUNDS: Bounds = { min: [-0.7, -0.03, -0.62], size: [1.4, 2.33, 1.24] }

/** Raw distances to each part from the last bodyField call, indexed by Region. */
export const partDistances = new Float64Array(6)

// Fingers from front (index) to back (little): knuckle, tip and thickness.
// The palm faces the thigh, so the fingers sit side by side along z.
const FINGERS: readonly (readonly [Vec3, Vec3, number])[] = [
  [[0.478, 0.655, 0.122], [0.465, 0.6, 0.122], 0.031],
  [[0.48, 0.65, 0.071], [0.464, 0.588, 0.07], 0.032],
  [[0.476, 0.655, 0.02], [0.463, 0.604, 0.019], 0.031],
]
/** How much the fingers melt together. Smaller separates them more. */
const FINGER_BLEND = 0.03

/** Right hand: a soft rounded palm with a simple thumb and only a hint of fingers. */
function handField(x: number, y: number, z: number): number {
  const palm = ellipsoid(x, y, z, [0.472, 0.69, 0.072], [0.05, 0.085, 0.088])
  if (palm > 0.25) return palm // too far away for the fingers to matter
  let fingers = Infinity
  for (const [knuckle, tip, r] of FINGERS) fingers = smin(fingers, capsule(x, y, z, knuckle, tip, r), FINGER_BLEND)
  const thumb = capsule(x, y, z, [0.46, 0.72, 0.11], [0.44, 0.655, 0.168], 0.031)
  return smin(smin(palm, fingers, 0.04), thumb, 0.03)
}

/** Right foot: heel, instep and toes blended into one shape with a flat sole. */
function footField(x: number, y: number, z: number): number {
  const base = smin(
    capsule(x, y, z, [0.163, 0.085, -0.03], [0.178, 0.07, 0.12], 0.092), // heel to ball
    ellipsoid(x, y, z, [0.182, 0.062, 0.14], [0.115, 0.078, 0.115]), // toes
    0.06,
  )
  const instep = capsule(x, y, z, [0.16, 0.2, 0.01], [0.176, 0.085, 0.11], 0.085)
  return smax(smin(base, instep, 0.08), -y, 0.02)
}

/**
 * The whole body as one smooth shape. The figure is mirrored left/right,
 * so limbs are defined once for the +x side using |x|.
 */
export function bodyField(x: number, y: number, z: number): number {
  const ax = Math.abs(x)

  const head = smin(
    ellipsoid(x, y, z, HEAD_CENTER, HEAD_RADII),
    sphere(x, y, z, [0, 1.605, 0.526], 0.016), // nose bump
    0.035,
  )
  const torso = smin(
    ellipsoid(x, y, z, [0, 0.9, 0], [0.325, 0.46, 0.285]),
    capsule(ax, y, z, [0, 1.1, 0], [0.2, 1.08, 0], 0.14), // shoulders
    0.12,
  )
  const arm = capsule(ax, y, z, [0.3, 1.1, 0], [0.455, 0.75, 0.06], 0.085)
  const hand = handField(ax, y, z)
  const leg = capsule(ax, y, z, [0.15, 0.62, 0], [0.16, 0.17, 0], 0.12)
  const foot = footField(ax, y, z)

  partDistances[Region.Head] = head
  partDistances[Region.Torso] = torso
  partDistances[Region.Arm] = arm
  partDistances[Region.Hand] = hand
  partDistances[Region.Leg] = leg
  partDistances[Region.Foot] = foot

  let d = smin(torso, head, 0.16)
  d = smin(d, smin(arm, hand, 0.05), 0.06)
  return smin(d, smin(leg, foot, 0.07), 0.07)
}

/** The part nearest to a point (call right after bodyField at that point). */
export function nearestRegion(): Region {
  let r = 0
  for (let i = 1; i < 6; i++) if (partDistances[i] < partDistances[r]) r = i
  return r as Region
}
