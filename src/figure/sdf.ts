// Signed-distance helpers. Negative = inside the shape, positive = outside.

export const clamp = (x: number, lo: number, hi: number) => (x < lo ? lo : x > hi ? hi : x)

export type Vec3 = readonly [number, number, number]

/** Capsule between points a and b with radius r. */
export function capsule(x: number, y: number, z: number, a: Vec3, b: Vec3, r: number): number {
  const qx = x - a[0], qy = y - a[1], qz = z - a[2]
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2]
  const h = clamp((qx * ux + qy * uy + qz * uz) / (ux * ux + uy * uy + uz * uz), 0, 1)
  return Math.hypot(qx - ux * h, qy - uy * h, qz - uz * h) - r
}

/** Approximate distance to an axis-aligned ellipsoid (Inigo Quilez's bound). */
export function ellipsoid(x: number, y: number, z: number, c: Vec3, r: Vec3): number {
  const px = (x - c[0]) / r[0], py = (y - c[1]) / r[1], pz = (z - c[2]) / r[2]
  const k0 = Math.hypot(px, py, pz)
  const k1 = Math.hypot(px / r[0], py / r[1], pz / r[2]) + 1e-9
  return (k0 * (k0 - 1)) / k1
}

export const sphere = (x: number, y: number, z: number, c: Vec3, r: number) =>
  Math.hypot(x - c[0], y - c[1], z - c[2]) - r

/** Smooth union: blends two shapes together over a distance of about k. */
export function smin(a: number, b: number, k: number): number {
  const h = Math.max(k - Math.abs(a - b), 0) / k
  return Math.min(a, b) - h * h * k * 0.25
}

/** Smooth intersection (use with a negated shape for a smooth cut). */
export const smax = (a: number, b: number, k: number) => -smin(-a, -b, k)

export type Field = (x: number, y: number, z: number) => number

export interface Bounds {
  min: Vec3
  size: Vec3
}
