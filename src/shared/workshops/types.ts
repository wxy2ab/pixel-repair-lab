import type { NumericLab, LabValues } from '../numericLab'
import type { LevelMetadata, Locale, Localized } from '../types'

export type Settings = LabValues
export type StemMode = 'bridge' | 'orbit' | 'glider' | 'ecology' | 'reaction' | 'harmony'
export type WorkshopMode = 'sorter' | 'town' | 'traffic' | 'training' | StemMode
export type WorkshopLevel = LevelMetadata & {
  kind: 'workshop'
  stage: 'demo' | 'exercise' | 'challenge'
  courseFinal?: true
  workshop: Pick<NumericLab<WorkshopMode>, 'mode' | 'initial' | 'controls' | 'solution'>
}

export type WorkshopRun<F> = { frames: F[]; passed: boolean; feedback: Localized }
export type SceneProps<F> = { frame: F; locale: Locale }
