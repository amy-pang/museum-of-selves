import { useMemo } from 'react'
import { Quaternion, Vector3 } from 'three'

const UP = new Vector3(0, 1, 0)

interface Props {
  from: readonly [number, number, number]
  to: readonly [number, number, number]
  radius: number
  children: React.ReactNode // the material
}

/** A capsule stretched between two points. */
export function Capsule({ from, to, radius, children }: Props) {
  const { position, quaternion, length } = useMemo(() => {
    const a = new Vector3(...from)
    const b = new Vector3(...to)
    const dir = b.clone().sub(a)
    return {
      position: a.clone().add(b).multiplyScalar(0.5),
      quaternion: new Quaternion().setFromUnitVectors(UP, dir.clone().normalize()),
      length: dir.length(),
    }
  }, [from, to])
  return (
    <mesh position={position} quaternion={quaternion}>
      <capsuleGeometry args={[radius, length, 4, 8]} />
      {children}
    </mesh>
  )
}
