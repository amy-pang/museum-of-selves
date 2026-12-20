import { OUTFITS, type OutfitEntry } from './outfits'

/** One section of the resume: a door in the hallway, and the exhibit behind it. */
export interface Section {
  /** The name used in the address: /?section=name */
  name: string
  /** Shown on the sign by the door and on the wall of the exhibit. */
  title: string
  /** Colour of the gallery seen through its doors, and of its sign. */
  color: string
  /** The outfit on show behind the doors. */
  preview: string
  /** Who stands in the exhibit, from left to right. */
  outfits: OutfitEntry[]
}

function pick(...names: string[]): OutfitEntry[] {
  return names.map((name) => {
    const outfit = OUTFITS.find((entry) => entry.name === name)
    if (!outfit) throw new Error(`No outfit is called "${name}"`)
    return outfit
  })
}

/** Every door, nearest first, alternating left and right. The hallway grows to fit them. */
export const SECTIONS: Section[] = [
  {
    name: 'education',
    title: 'Education',
    color: '#2f6690',
    preview: 'michigan-graduate',
    outfits: pick('michigan-graduate', 'harvard-masters'),
  },
  {
    name: 'experience',
    title: 'Experience',
    color: '#8466b8',
    preview: 'datadog-intern',
    outfits: pick('sled-lab-researcher', 'stryker-mdp', 'amazon-intern', 'datadog-intern'),
  },
]

/** Every figurine in one room. It has no door, but can be seen at /?section=all */
export const EVERYONE: Section = { name: 'all', title: 'Amy Pang', color: '#2b2622', preview: '', outfits: OUTFITS }
