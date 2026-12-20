
import { theme } from './theme'

/** A leafy plant in a plain pot. */
export function Plant() {
  return (
    <>
      <mesh position={[0, 0.38, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.4, 0.34, 0.76, 48]} />
        <meshStandardMaterial color={theme.pot} roughness={0.8} />
      </mesh>
      {Array.from({ length: 13 }, (_, i) => {
        const turn = i * 2.4 // spreads the leaves evenly
        const lean = 0.18 + (i % 4) * 0.17
        const length = 1.7 - (i % 4) * 0.18
        return (
          <group key={i} position={[0, 0.7, 0]} rotation={[0, turn, 0]}>
            <group rotation={[lean, 0, 0]}>
              <mesh position={[0, length / 2, 0]} scale={[0.15, length / 2, 0.03]} castShadow>
                <sphereGeometry args={[1, 14, 12]} />
                <meshStandardMaterial color={i % 2 ? '#5d8a5f' : '#477350'} roughness={0.8} />
              </mesh>
            </group>
          </group>
        )
      })}
    </>
  )
}
