/// <reference lib="webworker" />
import { buildFigureMeshes } from './buildMeshes'

// Sculpting takes a second or two, so it runs here instead of on the page's main thread.
const meshes = buildFigureMeshes()
const transfer: Transferable[] = []
for (const m of [meshes.body, meshes.hair]) {
  transfer.push(m.positions.buffer, m.normals.buffer, m.indices.buffer)
  if (m.regions) transfer.push(m.regions.buffer)
}
;(self as DedicatedWorkerGlobalScope).postMessage(meshes, transfer)
