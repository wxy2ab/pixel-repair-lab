import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { modelIssues, runModelChecks } from '../src/engine/modelLab'
import type { ModelLevel } from '../src/shared/modelLab'
import { validateLevel } from '../src/shared/validate'

function decoder(): ModelLevel {
  return JSON.parse(readFileSync(new URL('../levels/7090-lm-ticket-dispatch.json', import.meta.url), 'utf8'))
}

test('imported experiments reject unknown models and inputs that the controls cannot represent', () => {
  const level = decoder()
  assert.deepEqual(validateLevel(level).issues, [])
  assert.equal(modelIssues({ ...level, lab: { ...level.lab, mode: 'toString' } })[0].path, '/lab/mode')
  delete level.lab.initial.ticket
  level.lab.controls[0].options[0].value = 1.5
  const paths = validateLevel(level).issues.map(issue => issue.path)
  assert.ok(paths.includes('/lab/initial/ticket'))
  assert.ok(paths.includes('/lab/controls/0'))
})

test('one set of player controls applies to every ticket and the reference solution must pass them all', () => {
  const level = decoder()
  const lab = level.lab
  const other = lab.cases![0]
  other.inputs.window = 2
  assert.ok(modelIssues(level).some(issue => issue.path === '/lab/cases/0/inputs/window'))
  delete other.inputs.window
  assert.ok(runModelChecks(lab, lab.solution!).every(check => check.passed))
  other.goal.firstId = 99
  const results = runModelChecks(lab, lab.solution!)
  assert.ok(results[0].passed)
  assert.equal(results[1].passed, false)
  assert.ok(validateLevel(level).issues.some(issue => issue.path === '/lab/solution'))
})
