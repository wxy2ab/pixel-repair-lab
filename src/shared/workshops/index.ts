import type { Issue } from '../types'
import { runSorter } from './sorter'
import { runTown } from './town'
import { runTraffic } from './traffic'
import { runTraining } from './training'
import { runBridge, bridgeControls } from './bridge'
import { runOrbit, orbitControls } from './orbit'
import { runGlider, gliderControls } from './glider'
import { runEcology, ecologyControls } from './ecology'
import { runReaction, reactionControls } from './reaction'
import { runHarmony, harmonyControls } from './harmony'
import type { Settings, WorkshopLevel, WorkshopMode } from './types'

// Inputs such as the pass threshold and the traffic scenario belong to the task, not to the player.
const adjustable: Record<WorkshopMode, string[]> = {
  sorter: ['method', 'method2', 'method3', 'guess', 'bins'],
  town: ['volts', 'ohms1', 'ohms2', 'ohms3', 'line1', 'line2', 'line3', 'parallel1', 'parallel2', 'parallel3'],
  traffic: ['cycle', 'green', 'offset'],
  training: ['policy', 'rounds', 'explore', 'discount'],
  bridge: bridgeControls,
  orbit: orbitControls,
  glider: gliderControls,
  ecology: ecologyControls,
  reaction: reactionControls,
  harmony: harmonyControls,
}

export function runWorkshop(mode: WorkshopMode, settings: Settings) {
  switch (mode) {
    case 'sorter': return { mode, ...runSorter(settings) }
    case 'town': return { mode, ...runTown(settings) }
    case 'traffic': return { mode, ...runTraffic(settings) }
    case 'training': return { mode, ...runTraining(settings) }
    case 'bridge': return { mode, ...runBridge(settings) }
    case 'orbit': return { mode, ...runOrbit(settings) }
    case 'glider': return { mode, ...runGlider(settings) }
    case 'ecology': return { mode, ...runEcology(settings) }
    case 'reaction': return { mode, ...runReaction(settings) }
    case 'harmony': return { mode, ...runHarmony(settings) }
  }
}

export function workshopIssues(level: WorkshopLevel): Issue[] {
  const { mode, initial, controls, solution } = level.workshop
  const issues: Issue[] = []
  const report = (path: string, message: string) => issues.push({ path, code: 'workshop', message })
  if (level.unit?.id !== mode) report('/unit/id', 'Use the matching workshop unit.')
  const final = level.stage === 'challenge'
  if (final !== Boolean(level.courseFinal) || final === Boolean(level.topic)) {
    report('/stage', 'Use a topic for each demo and exercise, and no topic for the final project.')
  }
  if (Boolean(solution) !== (level.stage !== 'demo')) report('/workshop/solution', 'Only graded lessons require a solution.')
  const keys = new Set<string>()
  for (const [i, { key, options }] of controls.entries()) {
    const values = new Set(options.map(option => option.value))
    if (!adjustable[mode].includes(key) && !(mode === 'sorter' && level.stage === 'demo' && key === 'batch')) {
      report('/workshop/controls/' + i + '/key', 'Keep the task inputs and targets fixed.')
    }
    if (keys.has(key) || !Object.hasOwn(initial, key) || !values.has(initial[key]) || values.size !== options.length) {
      report('/workshop/controls/' + i, 'Use a distinct control with distinct options including its initial value.')
    }
    keys.add(key)
    if (solution && !values.has(solution[key])) report('/workshop/solution/' + key, 'Choose an available setting for each control.')
  }
  if (solution && Object.keys(solution).some(key => !keys.has(key))) {
    report('/workshop/solution', 'The solution cannot change fixed inputs.')
  }
  // Imported experiments must be playable for every combination, including intermediate selections.
  if (controls.reduce((n, control) => n * control.options.length, 1) > 256) {
    report('/workshop/controls', 'Limit each experiment to 256 combinations.')
  }
  if (issues.length) return issues
  const settings = { ...initial }
  function visit(index: number) {
    if (index < controls.length) {
      const { key, options } = controls[index]
      for (const { value } of options) {
        settings[key] = value
        visit(index + 1)
      }
      return
    }
    if (runWorkshop(mode, settings).frames.length < 2) throw new Error('An experiment needs an initial state and a result.')
  }
  try {
    visit(0)
    if (solution && runWorkshop(mode, initial).passed) report('/workshop/initial', 'Start with an unsolved task.')
    if (solution && !runWorkshop(mode, { ...initial, ...solution }).passed) report('/workshop/solution', 'The solution must reach the goal.')
  } catch (error) {
    report('/workshop', error instanceof Error ? error.message : 'Invalid experiment.')
  }
  return issues
}
