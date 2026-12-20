import { Color } from 'three'
import { Region } from './body'

export const SKIN_TONES = ['#f7d9c4', '#eac0a0', '#d39b72', '#a8714a', '#6e4a32'] as const

export const EYE_STYLES = ['glossy', 'in-between', 'soft-lid'] as const
export type EyeStyle = (typeof EYE_STYLES)[number]
export const EYE_STYLE_LABELS: Record<EyeStyle, string> = {
  glossy: 'Glossy',
  'in-between': 'In between',
  'soft-lid': 'Soft lid',
}

export type Finish = 'full' | 'single'

export interface Outfit {
  top: string
  bottom: string
}

export interface Look {
  skin: number // index into SKIN_TONES
  eyes: EyeStyle
  finish: Finish
  outfit: Outfit
}

export const COLORS = {
  hair: '#050405',
  iris: '#0c0604',
  pupil: '#030202',
  lid: '#1a1210',
  blush: '#e88f8f',
  /** Used for everything in the single-colour finish. */
  single: '#e9f3dc',
} as const

export const DEFAULT_LOOK: Look = {
  skin: 1,
  eyes: 'in-between',
  finish: 'full',
  outfit: { top: '#f2f0ea', bottom: '#5f7fa8' },
}

export const skinColor = (look: Look) => (look.finish === 'single' ? COLORS.single : SKIN_TONES[look.skin])

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(Math.max((x - a) / (b - a), 0), 1)
  return t * t * (3 - 2 * t)
}

// Heights where the clothes end, in figure units.
const NECKLINE = 1.25
const WAISTBAND = 0.72
const SHORTS_HEM = 0.47
const SLEEVE_HEM = 0.98
const BAND = 0.015 // half-width of the soft edge

/**
 * Paints the clothes onto the body as vertex colours, like a painted figurine.
 * Edges follow heights rather than body parts, so they come out as clean lines.
 */
export function paintBody(colors: Float32Array, positions: Float32Array, regions: Uint8Array, look: Look) {
  const single = look.finish === 'single'
  const skin = new Color(skinColor(look))
  const top = new Color(single ? COLORS.single : look.outfit.top)
  const bottom = new Color(single ? COLORS.single : look.outfit.bottom)
  const c = new Color()

  for (let n = 0; n < regions.length; n++) {
    const r = regions[n]
    const y = positions[n * 3 + 1]
    if (r === Region.Head || r === Region.Torso) {
      c.copy(bottom)
        .lerp(top, smoothstep(WAISTBAND - BAND, WAISTBAND + BAND, y))
        .lerp(skin, smoothstep(NECKLINE - BAND, NECKLINE + BAND, y))
    } else if (r === Region.Leg) {
      c.copy(skin).lerp(bottom, smoothstep(SHORTS_HEM - BAND, SHORTS_HEM + BAND, y))
    } else if (r === Region.Arm) {
      c.copy(skin).lerp(top, smoothstep(SLEEVE_HEM - BAND, SLEEVE_HEM + BAND, y))
    } else {
      c.copy(skin)
    }
    colors[n * 3] = c.r
    colors[n * 3 + 1] = c.g
    colors[n * 3 + 2] = c.b
  }
}
