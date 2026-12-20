import { useEffect, useState } from 'react'
import { BufferAttribute, BufferGeometry } from 'three'
import { buildFigureMeshes, type FigureMeshes } from './buildMeshes'
import type { MeshData } from './surfaceNets'

export interface FigureGeometry {
  body: BufferGeometry
  bodyRegions: Uint8Array
  hair: BufferGeometry
}

export function toGeometry(m: MeshData): BufferGeometry {
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(m.positions, 3))
  g.setAttribute('normal', new BufferAttribute(m.normals, 3))
  g.setIndex(new BufferAttribute(m.indices, 1))
  g.computeBoundingSphere()
  return g
}

function loadMeshes(): Promise<FigureMeshes> {
  return new Promise((resolve) => {
    try {
      const worker = new Worker(new URL('./mesh.worker.ts', import.meta.url), { type: 'module' })
      worker.onmessage = (e: MessageEvent<FigureMeshes>) => {
        resolve(e.data)
        worker.terminate()
      }
      worker.onerror = () => resolve(buildFigureMeshes())
    } catch {
      resolve(buildFigureMeshes()) // no worker support: build on the main thread
    }
  })
}

// Built once per page load and shared by every figure.
let cache: Promise<FigureGeometry> | null = null

function getGeometry(): Promise<FigureGeometry> {
  cache ??= loadMeshes().then((m) => {
    const body = toGeometry(m.body)
    body.setAttribute('color', new BufferAttribute(new Float32Array(m.body.positions.length), 3))
    return { body, bodyRegions: m.body.regions!, hair: toGeometry(m.hair) }
  })
  return cache
}

/** The figure's sculpted body and hair, or null while they are still being built. */
export function useFigureGeometry(): FigureGeometry | null {
  const [geometry, setGeometry] = useState<FigureGeometry | null>(null)
  useEffect(() => {
    let live = true
    getGeometry().then((g) => live && setGeometry(g))
    return () => {
      live = false
    }
  }, [])
  return geometry
}
