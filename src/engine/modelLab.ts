import type { ModelExperiment, ModelLevel } from '../shared/modelLab'
import { checkLabCases, type LabValues } from '../shared/numericLab'
import type { Issue } from '../shared/types'
import { mathExperiments } from './modelMath'
import { sequenceExperiments } from './modelSequence'
import { languageExperiments } from './modelLanguage'
import { deepMathExperiments } from './modelDeepMath'
import { deepSequenceExperiments } from './modelDeepSequence'
import { deepLanguageExperiments } from './modelDeepLanguage'

export const modelExperiments: Record<string, ModelExperiment> = {
  ...mathExperiments, ...sequenceExperiments, ...languageExperiments,
  ...deepMathExperiments, ...deepSequenceExperiments, ...deepLanguageExperiments,
}

export function runModelChecks(lab: ModelLevel['lab'], settings: LabValues) {
  return checkLabCases(lab, settings, values => modelExperiments[lab.mode].run(values).outputs)
}

export function modelIssues(level: ModelLevel): Issue[] {
  const { lab } = level
  if (!Object.hasOwn(modelExperiments, lab.mode)) {
    return [{ path: '/lab/mode', code: 'model-mode', message: 'Choose a supported model experiment.' }]
  }
  const experiment = modelExperiments[lab.mode]
  const issues: Issue[] = []
  const report = (path: string, message: string) => issues.push({ path, code: 'model-config', message })
  function validInput(key: string, value: number) {
    if (!Object.hasOwn(experiment.inputs, key) || !Number.isFinite(value)) return false
    const [min, max] = experiment.inputs[key]
    return value >= min && value <= max && (Number.isInteger(value) || experiment.fractionalInputs?.includes(key))
  }
  for (const key of Object.keys(experiment.inputs)) {
    if (!Object.hasOwn(lab.initial, key)) report('/lab/initial/' + key, 'Set a starting value for each model input.')
  }
  for (const [key, value] of Object.entries(lab.initial)) {
    if (!validInput(key, value)) report('/lab/initial/' + key, 'Use a supported input and value.')
  }
  const adjustable = new Set<string>()
  for (const [i, control] of lab.controls.entries()) {
    const options = control.options.map(option => option.value)
    if (adjustable.has(control.key) || new Set(options).size !== options.length || !options.includes(lab.initial[control.key])
      || !options.every(value => validInput(control.key, value))) {
      report('/lab/controls/' + i, 'Use one control per input and distinct supported choices including the starting value.')
    }
    adjustable.add(control.key)
  }
  if (level.courseFinal && level.stage !== 'challenge') report('/courseFinal', 'Only a challenge can be a final project.')
  if (level.stage === 'demo') {
    if (lab.goal || lab.cases || lab.solution) report('/lab', 'Leave demonstrations open for exploration.')
    return issues
  }
  if (!lab.goal || !lab.solution) {
    report('/lab', 'Provide an output goal and reference settings for a graded experiment.')
    return issues
  }
  for (const [key, value] of Object.entries(lab.solution)) {
    if (!lab.controls.find(control => control.key === key)?.options.some(option => option.value === value)) {
      report('/lab/solution/' + key, 'Use a choice available on the workbench.')
    }
  }
  for (const [i, scenario] of (lab.cases ?? []).entries()) {
    for (const [key, value] of Object.entries(scenario.inputs)) {
      if (adjustable.has(key) || !validInput(key, value)) report('/lab/cases/' + i + '/inputs/' + key, 'Vary a fixed model input.')
    }
  }
  const goals = [lab.goal, ...(lab.cases ?? []).map(scenario => scenario.goal)]
  for (const [i, goal] of goals.entries()) {
    if (!Object.keys(goal).every(key => Object.hasOwn(experiment.metrics, key))) {
      report(i ? '/lab/cases/' + (i - 1) + '/goal' : '/lab/goal', 'Choose an output measured by this experiment.')
    }
  }
  if (!issues.length) {
    if (!runModelChecks(lab, lab.solution).every(trial => trial.passed)) report('/lab/solution', 'The same reference settings must meet every target.')
    if (runModelChecks(lab, lab.initial).every(trial => trial.passed)) report('/lab/initial', 'Start with a problem for the learner to solve.')
  }
  return issues
}
