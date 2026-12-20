import { capsule, ellipsoid, smin, sphere, type Bounds } from './sdf'

/** Which part of the body a surface point belongs to. Used to paint clothes. */
export const Region = { Head: 0, Torso: 1, Arm: 2, Hand: 3, Leg: 4, Foot: 5 } as const
export type Region = (typeof Region)[keyof typeof Region]

// Proportions, in figure units (feet at y = 0, head centre at y = 1.68).
export const HEAD_CENTER = [0, 1.68, 0] as const
const HEAD_RADII = [0.58, 0.54, 0.56] as const

export const BODY_BOUNDS: Bounds = { min: [-0.7, -0.03, -0.62], size: [1.4, 2.33, 1.24] }

/** Raw distances to each part from the last bodyField call, indexed by Region. */
export const partDistances = new Float64Array(6)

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
    ellipsoid(x, y, z, [0, 0.9, 0], [0.37, 0.46, 0.33]),
    capsule(ax, y, z, [0, 1.1, 0], [0.2, 1.08, 0], 0.14), // shoulders
    0.12,
  )
  const arm = capsule(ax, y, z, [0.3, 1.1, 0], [0.455, 0.75, 0.06], 0.085)
  const hand = smin(
    ellipsoid(ax, y, z, [0.475, 0.65, 0.075], [0.058, 0.105, 0.082]), // palm
    capsule(ax, y, z, [0.44, 0.7, 0.12], [0.425, 0.645, 0.155], 0.028), // thumb
    0.025,
  )
  const leg = capsule(ax, y, z, [0.15, 0.62, 0], [0.16, 0.17, 0], 0.12)
  const foot = Math.max(
    smin(
      capsule(ax, y, z, [0.165, 0.085, -0.03], [0.18, 0.08, 0.16], 0.085), // heel to toe
      capsule(ax, y, z, [0.13, 0.072, 0.16], [0.225, 0.072, 0.16], 0.068), // wider forefoot
      0.05,
    ),
    -y, // flat sole
  )

  partDistances[Region.Head] = head
  partDistances[Region.Torso] = torso
  partDistances[Region.Arm] = arm
  partDistances[Region.Hand] = hand
  partDistances[Region.Leg] = leg
  partDistances[Region.Foot] = foot

  let d = smin(torso, head, 0.12)
  d = smin(d, smin(arm, hand, 0.05), 0.06)
  return smin(d, smin(leg, foot, 0.07), 0.07)
}

/** The part nearest to a point (call right after bodyField at that point). */
export function nearestRegion(): Region {
  let r = 0
  for (let i = 1; i < 6; i++) if (partDistances[i] < partDistances[r]) r = i
  return r as Region
}
