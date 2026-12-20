import { useMemo } from 'react'
import { Object3D } from 'three'

interface SpotProps {
  from: [number, number, number]
  to: [number, number, number]
  intensity: number
  /** Half the width of the beam, in radians. */
  angle: number
}

/** A soft warm spotlight aimed from one point at another. */
export function Spot({ from, to, intensity, angle }: SpotProps) {
  const target = useMemo(() => new Object3D(), [])
  return (
    <>
      <primitive object={target} position={to} />
      <spotLight
        position={from}
        target={target}
        intensity={intensity}
        angle={angle}
        penumbra={0.9}
        color="#fff0de"
      />
    </>
  )
}
