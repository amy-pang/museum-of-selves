import { capsule, clamp, ellipsoid, smax, smin, type Bounds } from './sdf'

export const HAIR_BOUNDS: Bounds = { min: [-0.74, 0.75, -0.74], size: [1.48, 1.62, 1.46] }

/**
 * Medium-long hair: a smooth crown, a smooth back panel that falls well past the
 * shoulders (a little shorter at the sides), face-framing pieces, curtain bangs
 * parted in the middle, and a shallow parting groove.
 */
export function hairField(x: number, y: number, z: number): number {
  const ax = Math.abs(x)

  // Crown: a shell just outside the head.
  let h = ellipsoid(x, y, z, [0, 1.7, -0.01], [0.635, 0.6, 0.625])

  // Back panel. Its bottom edge curves up toward the sides for a layered outline.
  const bottom = 0.83 + (0.1 * x * x) / 0.36
  const t = clamp((y - bottom) / 0.25, 0, 1)
  const radius = 0.6 + 0.025 * t
  const panel = smax(
    smax(Math.hypot(x, z + 0.01) - radius, z + 0.02, 0.2),
    Math.max(bottom - y, y - 1.62),
    0.08,
  )
  h = smin(h, panel, 0.14)

  // Face-framing pieces: a shorter front layer and a longer one behind it.
  // The longer one ends level with the side edge of the back panel.
  h = smin(h, capsule(ax, y, z, [0.49, 1.62, 0.2], [0.47, 1.07, 0.2], 0.075), 0.06)
  h = smin(h, capsule(ax, y, z, [0.53, 1.55, 0.08], [0.52, 0.965, 0.06], 0.08), 0.06)

  // Curtain bangs: cut the face opening as an arch that peaks at the centre part.
  const edge = 1.98 - 2.5 * x * x
  h = smax(h, -Math.max(y - edge, ax - 0.5, 0.12 - z), 0.03)

  // Middle part: a shallow groove along the top of the head.
  const groove = Math.min(
    capsule(x, y, z, [0, 2.255, 0.26], [0, 2.305, 0], 0.016),
    capsule(x, y, z, [0, 2.305, 0], [0, 2.28, -0.22], 0.016),
  )
  return smax(h, -groove, 0.015)
}
