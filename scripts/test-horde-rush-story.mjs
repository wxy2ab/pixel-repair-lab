// node --import tsx scripts/test-horde-rush-story.mjs [mission, such as 6 or 7-12, ...]
// Every mission of the story from its first gold to its end, with the rules of the game: cooldowns, crowds, prices, studies and
// casualties. No windfall, forced kills, skips or core repairs. The plain player takes the first chapter and the tactician the
// others, see horde-rush-players.mjs. Two tastes in buildings each, and more of them only when both have lost.
import { writeFileSync } from 'node:fs'
import { crew, spread } from './horde-rush-players.mjs'
import { missions, mission } from '../games/horde-rush/campaign.ts'

const requested = process.argv.slice(2), ids = requested.length ? spread(requested).map(Number) : missions.map(m => m.id)
const { play, dismiss } = crew()
const runs = await Promise.all(ids.map(async id => {
  const who = mission(id).chapter === 1 ? 'plain' : 'tactician', attempt = async taste => ({ taste, ...await play({ id: 's' + id, who, taste, cap: 1600 }) })
  const rows = await Promise.all([0, 2].map(attempt))
  for (const taste of [4, 1, 3, 5]) if (!rows.some(r => r.won)) rows.push(await attempt(taste))
  console.log(id, who, rows.map(r => `${r.phase} ${Math.round(r.core * 100)}% ${r.stars} stars ${Math.round(r.seconds)}s ${r.chiefs} bosses`).join(' | '))
  return { id, who, rows }
}))
dismiss()
const failures = runs.filter(({ rows }) => !rows.some(r => r.won))
if (failures.length) { console.error('No win:', failures.map(row => row.id)); process.exitCode = 1 }
const chapters = [1, 2, 3, 4, 5].map(c => runs.filter(({ id }) => id <= 30 && mission(id).chapter === c).reduce((s, { rows }) => s + Math.round(rows.find(r => r.won)?.seconds ?? 0), 0))
console.log('Chapter seconds', chapters, 'Total main path minutes', chapters.reduce((a, b) => a + b, 0) / 60)
if (!requested.length && !failures.length) {
  const data = ['id,player,taste,result,seconds,core_percent,stars,slain,waves,peak_units,chief_kills']
  for (const { id, who, rows } of runs) for (const r of rows) data.push([id, who, r.taste, r.phase, Math.round(r.seconds), Math.round(r.core * 100), r.stars, r.slain, r.cleared, r.most, r.chiefs].join(','))
  writeFileSync(new URL('../games/horde-rush/replays.csv', import.meta.url), data.join('\n') + '\n')
}
