import type { ComponentType } from 'react'
import type { Look } from '../figure/look'
import { AMAZON_INTERN_LOOK, AmazonIntern } from './AmazonIntern'
import { DATADOG_INTERN_LOOK, DatadogIntern } from './DatadogIntern'
import { HARVARD_MASTERS_LOOK, HarvardMasters } from './HarvardMasters'
import { MICHIGAN_GRADUATE_LOOK, MichiganGraduate } from './MichiganGraduate'
import { STRYKER_MDP_LOOK, StrykerMdp } from './StrykerMdp'
import { SLED_LAB_RESEARCHER_LOOK, SledLabResearcher } from './SledLabResearcher'

export interface OutfitEntry {
  /** Colours painted on the body underneath. */
  look: Look
  /** The 3D pieces worn on top. */
  Pieces: ComponentType
}

/** Every outfit, by the name used in the address: /?outfit=name */
export const OUTFITS: Partial<Record<string, OutfitEntry>> = {
  'michigan-graduate': { look: MICHIGAN_GRADUATE_LOOK, Pieces: MichiganGraduate },
  'amazon-intern': { look: AMAZON_INTERN_LOOK, Pieces: AmazonIntern },
  'datadog-intern': { look: DATADOG_INTERN_LOOK, Pieces: DatadogIntern },
  'stryker-mdp': { look: STRYKER_MDP_LOOK, Pieces: StrykerMdp },
  'harvard-masters': { look: HARVARD_MASTERS_LOOK, Pieces: HarvardMasters },
  'sled-lab-researcher': { look: SLED_LAB_RESEARCHER_LOOK, Pieces: SledLabResearcher },
}
