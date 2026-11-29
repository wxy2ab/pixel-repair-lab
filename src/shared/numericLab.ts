import type { Localized } from './types'

export type LabValues = Record<string, number>
export type NumericLab<Mode extends string = string> = {
  mode: Mode
  initial: LabValues
  controls: { key: string; label: Localized; options: { value: number; label: Localized }[] }[]
  goal?: LabValues
  solution?: LabValues
  cases?: { label: Localized; inputs: LabValues; goal: LabValues }[]
}

export function numericGoalMet(outputs: LabValues, goal?: LabValues): boolean {
  return Boolean(goal && Object.keys(goal).length && Object.entries(goal).every(([key, value]) => outputs[key] === value))
}

export function checkLabCases(lab: NumericLab, settings: LabValues, measure: (inputs: LabValues) => LabValues) {
  const trials: { label?: Localized; inputs: LabValues; goal: LabValues }[] = []
  if (lab.goal) trials.push({ inputs: {}, goal: lab.goal })
  trials.push(...lab.cases ?? [])
  return trials.map(({ label, inputs, goal }) => {
    const outputs = measure({ ...lab.initial, ...settings, ...inputs })
    return { label, goal, outputs, passed: numericGoalMet(outputs, goal) }
  })
}
