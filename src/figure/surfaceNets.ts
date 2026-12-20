import type { Bounds, Field } from './sdf'

export interface MeshData {
  positions: Float32Array
  normals: Float32Array
  indices: Uint32Array
  /** One entry per vertex, when a region function is given. */
  regions?: Uint8Array
}

// The 12 edges of a cube, as pairs of corner indices (corner bits: x = 1, y = 2, z = 4).
const EDGES = [
  [0, 1], [2, 3], [4, 5], [6, 7],
  [0, 2], [1, 3], [4, 6], [5, 7],
  [0, 4], [1, 5], [2, 6], [3, 7],
] as const

/**
 * Turns a signed-distance field into a triangle mesh with "surface nets":
 * one vertex per grid cell that the surface passes through, joined into quads.
 * Normals come from the field's gradient, so the result shades smoothly.
 *
 * @param regionAt optional; called right after field(x, y, z) at each vertex.
 */
export function surfaceNets(field: Field, bounds: Bounds, step: number, regionAt?: () => number): MeshData {
  const [ox, oy, oz] = bounds.min
  const nx = Math.ceil(bounds.size[0] / step) + 1
  const ny = Math.ceil(bounds.size[1] / step) + 1
  const nz = Math.ceil(bounds.size[2] / step) + 1
  const at = (i: number, j: number, k: number) => i + nx * (j + ny * k)

  // 1. Sample the field on the grid.
  const F = new Float32Array(nx * ny * nz)
  for (let k = 0; k < nz; k++)
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) F[at(i, j, k)] = field(ox + i * step, oy + j * step, oz + k * step)

  // 2. Place one vertex in every cell that the surface crosses.
  const cx = nx - 1, cy = ny - 1, cz = nz - 1
  const cellVertex = new Int32Array(cx * cy * cz).fill(-1)
  const cell = (i: number, j: number, k: number) => cellVertex[i + cx * (j + cy * k)]
  const pos: number[] = []
  const v = new Float32Array(8)
  for (let k = 0; k < cz; k++)
    for (let j = 0; j < cy; j++)
      for (let i = 0; i < cx; i++) {
        let mask = 0
        for (let c = 0; c < 8; c++) {
          v[c] = F[at(i + (c & 1), j + ((c >> 1) & 1), k + ((c >> 2) & 1))]
          if (v[c] < 0) mask |= 1 << c
        }
        if (mask === 0 || mask === 255) continue
        let sx = 0, sy = 0, sz = 0, n = 0
        for (const [a, b] of EDGES) {
          if (v[a] < 0 === v[b] < 0) continue
          const t = v[a] / (v[a] - v[b])
          sx += (a & 1) + ((b & 1) - (a & 1)) * t
          sy += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t
          sz += ((a >> 2) & 1) + (((b >> 2) & 1) - ((a >> 2) & 1)) * t
          n++
        }
        cellVertex[i + cx * (j + cy * k)] = pos.length / 3
        pos.push(ox + (i + sx / n) * step, oy + (j + sy / n) * step, oz + (k + sz / n) * step)
      }

  // 3. Normals from the gradient, and optional regions.
  const positions = new Float32Array(pos)
  const normals = new Float32Array(pos.length)
  const regions = regionAt ? new Uint8Array(pos.length / 3) : undefined
  const e = 0.003
  for (let q = 0; q < positions.length; q += 3) {
    const x = positions[q], y = positions[q + 1], z = positions[q + 2]
    const gx = field(x + e, y, z) - field(x - e, y, z)
    const gy = field(x, y + e, z) - field(x, y - e, z)
    const gz = field(x, y, z + e) - field(x, y, z - e)
    const l = Math.hypot(gx, gy, gz) || 1
    normals[q] = gx / l
    normals[q + 1] = gy / l
    normals[q + 2] = gz / l
    if (regions && regionAt) {
      field(x, y, z)
      regions[q / 3] = regionAt()
    }
  }

  // 4. Join the four cells around every grid edge that crosses the surface.
  const idx: number[] = []
  const quad = (a: number, b: number, c: number, d: number) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return
    const ux = positions[b * 3] - positions[a * 3], uy = positions[b * 3 + 1] - positions[a * 3 + 1], uz = positions[b * 3 + 2] - positions[a * 3 + 2]
    const wx = positions[c * 3] - positions[a * 3], wy = positions[c * 3 + 1] - positions[a * 3 + 1], wz = positions[c * 3 + 2] - positions[a * 3 + 2]
    const fx = uy * wz - uz * wy, fy = uz * wx - ux * wz, fz = ux * wy - uy * wx
    // Wind the quad so it faces outward, the same way as the field's normal.
    if (fx * normals[a * 3] + fy * normals[a * 3 + 1] + fz * normals[a * 3 + 2] >= 0) idx.push(a, b, c, a, c, d)
    else idx.push(a, c, b, a, d, c)
  }
  for (let k = 0; k < nz; k++)
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) {
        const inside = F[at(i, j, k)] < 0
        if (i < cx && j > 0 && k > 0 && inside !== F[at(i + 1, j, k)] < 0)
          quad(cell(i, j - 1, k - 1), cell(i, j, k - 1), cell(i, j, k), cell(i, j - 1, k))
        if (j < cy && i > 0 && k > 0 && inside !== F[at(i, j + 1, k)] < 0)
          quad(cell(i - 1, j, k - 1), cell(i, j, k - 1), cell(i, j, k), cell(i - 1, j, k))
        if (k < cz && i > 0 && j > 0 && inside !== F[at(i, j, k + 1)] < 0)
          quad(cell(i - 1, j - 1, k), cell(i, j - 1, k), cell(i, j, k), cell(i - 1, j, k))
      }

  return { positions, normals, indices: new Uint32Array(idx), regions }
}
