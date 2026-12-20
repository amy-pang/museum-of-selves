import type { ComponentType } from 'react'
import type { Look } from '../figure/look'
import { AMAZON_INTERN_LOOK, AmazonIntern } from './AmazonIntern'
import { DATADOG_INTERN_LOOK, DatadogIntern } from './DatadogIntern'
import { HARVARD_MASTERS_LOOK, HarvardMasters } from './HarvardMasters'
import { MICHIGAN_GRADUATE_LOOK, MichiganGraduate } from './MichiganGraduate'
import { SLED_LAB_RESEARCHER_LOOK, SledLabResearcher } from './SledLabResearcher'
import { STRYKER_MDP_LOOK, StrykerMdp } from './StrykerMdp'

export interface OutfitEntry {
  /** The name used in the address: /?outfit=name */
  name: string
  /** Shown on the sign and plaque in the exhibit. */
  title: string
  caption: string
  /** Colour of the arch behind the figure. */
  arch: string
  /** Colours painted on the body underneath. */
  look: Look
  /** The 3D pieces worn on top. */
  Pieces: ComponentType
}

/** Every outfit. To put one on display, add its name to a section in sections.ts. */
export const OUTFITS: OutfitEntry[] = [
  {
    name: 'sled-lab-researcher',
    title: 'SLED Lab Researcher',
    caption: 'Agents solving a puzzle together',
    arch: '#c8901f',
    look: SLED_LAB_RESEARCHER_LOOK,
    Pieces: SledLabResearcher,
  },
  {
    name: 'amazon-intern',
    title: 'Amazon SWE Intern',
    caption: 'Seattle',
    arch: '#cc6c2c',
    look: AMAZON_INTERN_LOOK,
    Pieces: AmazonIntern,
  },
  {
    name: 'stryker-mdp',
    title: 'Stryker MDP',
    caption: 'Tracking surgical instruments',
    arch: '#357f78',
    look: STRYKER_MDP_LOOK,
    Pieces: StrykerMdp,
  },
  {
    name: 'datadog-intern',
    title: 'Datadog Intern',
    caption: 'Iced coffee and dashboards',
    arch: '#8466b8',
    look: DATADOG_INTERN_LOOK,
    Pieces: DatadogIntern,
  },
  {
    name: 'michigan-graduate',
    title: 'Michigan Graduate',
    caption: 'University of Michigan',
    arch: '#41739f',
    look: MICHIGAN_GRADUATE_LOOK,
    Pieces: MichiganGraduate,
  },
  {
    name: 'harvard-masters',
    title: "Harvard Master's",
    caption: 'CSE student',
    arch: '#b0443f',
    look: HARVARD_MASTERS_LOOK,
    Pieces: HarvardMasters,
  },
]
