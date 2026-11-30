import type { PatternLab } from '../shared/advanced'
import type { Json, RunIssue } from '../shared/types'
import { ProgramError, PythonProgram } from './python'
import { plain, Values } from './values'

type TrialResult = { actual?: Json; issue?: RunIssue; line?: number }

export function runPatternTrial(lab: PatternLab, optionIndex: number, trialIndex: number): TrialResult {
  const option = lab.options[optionIndex]
  const trial = lab.trials[trialIndex]
  if (!option || !trial) return { issue: { code: 'internal' } }
  const values = new Values()
  try {
    const program = new PythonProgram(option.source, values, (name, _args, line) => {
      throw new ProgramError({ code: 'unknownName', detail: name, line })
    }, { stepBudget: 2_000 })
    let line: number | undefined
    const result = program.runPureFunction(lab.functionName, trial.args.map(arg => values.fromJson(arg)), false, n => { line = n })
    return { actual: plain(result), line }
  } catch (error) {
    return { issue: error instanceof ProgramError ? error.issue : { code: error instanceof RangeError ? 'limit' : 'internal' } }
  }
}
