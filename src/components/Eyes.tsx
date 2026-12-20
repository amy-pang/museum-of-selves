import { COLORS, type EyeStyle } from '../figure/look'
import { Capsule } from './Capsule'

interface EyeProps {
  side: -1 | 1 // -1 = figure's right (viewer's left), 1 = figure's left
  style: EyeStyle
  single: boolean
}

// Eye shape: a glossy oval, slightly taller than wide.
const SX = 0.82
const SY = 1.08
const RX = 0.05 * SX + 0.002
const RY = 0.05 * SY + 0.001

function Eye({ side, style, single }: EyeProps) {
  return (
    <group position={[side * 0.2, -0.03, 0.508]} rotation={[0, side * 0.33, 0]} scale={1.18}>
      {single ? (
        <mesh scale={[1, 1.05, 0.35]}>
          <sphereGeometry args={[0.05, 20, 16]} />
          <meshStandardMaterial color="#3a4a30" />
        </mesh>
      ) : (
        <>
          {/* iris and pupil */}
          <mesh scale={[SX, SY, 0.4]}>
            <sphereGeometry args={[0.05, 32, 20]} />
            <meshStandardMaterial color={COLORS.iris} roughness={0.12} metalness={0.1} />
          </mesh>
          <mesh position={[0, -0.006, 0.008]} scale={[SX, SY, 0.4]}>
            <sphereGeometry args={[0.03, 24, 16]} />
            <meshStandardMaterial color={COLORS.pupil} roughness={0.1} />
          </mesh>
          {/* catchlights */}
          <mesh position={[side * -0.014, 0.02 * SY + 0.004, 0.02]}>
            <sphereGeometry args={[0.013, 12, 10]} />
            <meshStandardMaterial color="#fff" emissive="#fff" emissiveIntensity={0.4} />
          </mesh>
          <mesh position={[side * 0.012, -0.018 * SY, 0.02]}>
            <sphereGeometry args={[0.006, 10, 8]} />
            <meshStandardMaterial color="#fff" emissive="#fff" emissiveIntensity={0.4} />
          </mesh>
          {/* upper lid line */}
          {style === 'in-between' && (
            <mesh position={[0, 0, 0.012]} scale={[1, RY / RX, 1]} rotation={[0, 0, Math.PI * (side > 0 ? 0.18 : 0.32)]}>
              <torusGeometry args={[RX, 0.0048, 8, 24, Math.PI * 0.5]} />
              <meshStandardMaterial color={COLORS.lid} roughness={0.5} />
            </mesh>
          )}
          {style === 'soft-lid' && (
            <>
              <mesh position={[0, 0, 0.012]} scale={[1, RY / RX, 1]} rotation={[0, 0, Math.PI * 0.11]}>
                <torusGeometry args={[RX, 0.0075, 8, 28, Math.PI * 0.78]} />
                <meshStandardMaterial color={COLORS.lid} roughness={0.5} />
              </mesh>
              <Capsule from={[side * (RX + 0.002), 0.008, 0.01]} to={[side * (RX + 0.018), 0.022, 0.006]} radius={0.005}>
                <meshStandardMaterial color={COLORS.lid} roughness={0.5} />
              </Capsule>
            </>
          )}
        </>
      )}
    </group>
  )
}

export function Eyes({ style, single }: { style: EyeStyle; single: boolean }) {
  return (
    <>
      <Eye side={-1} style={style} single={single} />
      <Eye side={1} style={style} single={single} />
    </>
  )
}
