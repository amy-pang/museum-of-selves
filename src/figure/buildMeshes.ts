import { BODY_BOUNDS, bodyField, nearestRegion } from './body'
import { HAIR_BOUNDS, hairField } from './hair'
import { surfaceNets, type MeshData } from './surfaceNets'

export interface FigureMeshes {
  body: MeshData
  hair: MeshData
}

/** Grid spacing. Smaller is smoother but slower (time grows with 1 / step³). */
export const STEP = 0.013

export function buildFigureMeshes(): FigureMeshes {
  return {
    body: surfaceNets(bodyField, BODY_BOUNDS, STEP, nearestRegion),
    hair: surfaceNets(hairField, HAIR_BOUNDS, STEP),
  }
}
