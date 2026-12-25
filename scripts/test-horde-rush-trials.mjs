// node --import tsx scripts/test-horde-rush-trials.mjs [trial, such as 51 or 54-56, ...]
// The ten trials of the story, with nothing but the buildings they hand out: every road can be held, and the tactician in
// horde-rush-players.mjs holds it with one of its tastes.
import assert from 'node:assert/strict'
import { crew, spread } from './horde-rush-players.mjs'
import { defensible } from '../games/horde-rush/campaign.ts'
import { battleFor, trials } from '../games/horde-rush/trials.ts'
import { buildMap } from '../src/web/minigames/horde-rush/maps.ts'

const requested = process.argv.slice(2), ids = requested.length ? spread(requested).map(Number) : trials.map(t => t.id), { play, dismiss } = crew(), failed = []
await Promise.all(ids.map(async id => {
  const rows = await Promise.all([0, 2, 4].map(taste => play({ id: 's' + id, who: 'tactician', taste, cap: 1200 })))
  console.log(id, trials.find(t => t.id === id).title.zh, rows.map(r => `${r.phase} ${Math.round(r.core * 100)}% ${r.stars} stars ${Math.round(r.seconds)}s`).join(' | '))
  if (!defensible(buildMap(battleFor(id).map)) || !rows.some(r => r.won)) failed.push(id)
}))
dismiss()
assert.deepEqual(failed, [])
