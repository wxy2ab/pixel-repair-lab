import type { LabValues, NumericLab } from './numericLab'
import type { LevelMetadata, Localized } from './types'

export type ModelLevel = LevelMetadata & {
  kind: 'model'
  stage: 'demo' | 'exercise' | 'challenge'
  courseFinal?: true
  lab: NumericLab
}

export type ModelFrame = {
  caption: Localized
  formula: string
  columns?: number
  figure?:
    | { kind: 'curve'; points: [number, number][]; markers: { x: number; y: number; label: Localized }[] }
    | { kind: 'series'; series: { label: Localized; points: [number, number][] }[]; cursorX: number; xLabel: Localized; yLabel: Localized }
    | { kind: 'network'; direction?: 'forward' | 'backward'; layers: { label: Localized; value: string; active?: boolean }[][] }
  cells: {
    label: Localized
    value: string
    active?: boolean
    tone?: 'input' | 'weight' | 'output'
    height?: number
  }[]
}

export type ModelExperiment = {
  inputs: Record<string, [number, number]>
  fractionalInputs?: string[]
  metrics: Record<string, Localized>
  run: (settings: LabValues) => { frames: ModelFrame[]; outputs: LabValues }
}
