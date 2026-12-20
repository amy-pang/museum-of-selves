import type { BufferGeometry } from 'three'
import type { Bounds, Field } from './sdf'
import { surfaceNets } from './surfaceNets'
import { toGeometry } from './useFigureGeometry'

const cache = new Map<Field, Map<string, BufferGeometry>>()

/** Turns a shape into a mesh. The same shape is only built once, then shared by every outfit. */
export function sculpt(field: Field, bounds: Bounds, step: number): BufferGeometry {
  const key = `${bounds.min} ${bounds.size} ${step}`
  let versions = cache.get(field)
  if (!versions) cache.set(field, (versions = new Map()))
  let geometry = versions.get(key)
  if (!geometry) versions.set(key, (geometry = toGeometry(surfaceNets(field, bounds, step))))
  return geometry
}

/** Wraps a function so it runs the first time only, and gives the same result after that. */
export function once<T>(make: () => T): () => T {
  let made: { value: T } | null = null
  return () => (made ??= { value: make() }).value
}
