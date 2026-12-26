// Writes games/interstellar-defense/CHECKLIST.md out of what the game itself knows, the stored proofs and the notes in games/interstellar-defense/checklist.
//   node --import tsx scripts/interstellar-checklist.ts
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { HONOURS as honours } from '../src/web/minigames/interstellar-defense/honours/list'
import { LEVEL_COUNT } from '../src/web/minigames/interstellar-defense/levels'
import { MAPS } from '../src/web/minigames/interstellar-defense/maps'
import { raceById } from '../src/web/minigames/interstellar-defense/content'
import { missionOf, planOf, taskOf, TASKS } from '../src/web/minigames/interstellar-defense/tasks'
import { rewardOf } from '../src/web/minigames/interstellar-defense/honours/laurels'

const ROOT = join(import.meta.dirname, '..'), HERE = join(ROOT, 'games/interstellar-defense/checklist/')
const notes = JSON.parse(readFileSync(HERE + 'tasks.json', 'utf8')) as Record<string, { rate?: string; note?: string }>
const side = (config: { sides: readonly { race: string }[] }, k: number) => raceById.get(config.sides[k].race as never)!.name.zh
const cell = (text: string) => text.replaceAll('|', '／').replaceAll('\n', ' ')
type Proof = { player: string; session: number; given: unknown[]; end: { won: boolean; why: string; stars: number; seconds: number } }
const time = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s) % 60).padStart(2, '0')}`
const proof = (p?: Proof) => p ? `${p.player} #${p.session}，${time(p.end.seconds)}` : '—'
const KIND = { lesson: '教程', story: '主线', side: '支线', trial: '挑战', finale: '终章' } as const

const old: string[] = [], young: string[] = []
let full = 0, whole = 0
for (const n of TASKS) {
  const task = taskOf(n), { config } = planOf(n, 1), file = `${ROOT}/games/interstellar-defense/records/${n}.json`, found = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) as Record<string, Proof> : {}
  const { win, lose, third } = found, all = found.full
  if (all) full++
  if (win && lose && third && all) whole++
  const head = `| ${n} | ${KIND[task.kind]} | ${cell(task.name.zh)} | ${side(config, 0)} 对 ${side(config, 1)} | ${MAPS.find(o => o.id === config.map)!.name.zh} |`
  if (n <= LEVEL_COUNT) old.push(`${head} ${proof(all ?? win)} | ${proof(lose)} |`)
  else { const mission = missionOf(n); young.push(`${head} ${cell(mission.goal.zh)} | ${cell(mission.third.zh)} | ${proof(all ?? win)} | ${proof(lose)} | ${notes[n]?.rate ?? '—'} | ${cell(notes[n]?.note ?? '')} |`) }
}
const seen = new Map(readFileSync(HERE + 'honours.txt', 'utf8').split('\n').filter(line => /^A\d+\|/.test(line)).map(line => { const [id, count, note = ''] = line.split('|'); return [id, { count, note }] as const }))
const SAID: Record<string, string> = { stars: '按通关记录累计', open: '等相关任务的记录', }
const howSeen = (count: string) => /^\d+\/\d+\/\d+\/\d+\/\d+$/.test(count) ? count.split('/').join(' / ') : SAID[count] ?? (count.startsWith('open') ? '随任务 ' + count.slice(4) + ' 的记录' : count)
const honourRows = honours.map(o => { const at = seen.get(o.id) ?? { count: '—', note: '' }; return `| ${o.id} | ${cell(o.name.zh)} | ${cell(o.how.zh)} | ${cell(rewardOf(o.id).name.zh)} | ${howSeen(at.count)} | ${cell(at.note)} |` })
const parts = readFileSync(HERE + 'frame.md', 'utf8')
writeFileSync(`${ROOT}/games/interstellar-defense/CHECKLIST.md`, parts
  .replace('<!--parts-->', readFileSync(HERE + 'features.md', 'utf8').trimEnd())
  .replace('<!--old-->', ['| 关 | 类 | 名称 | 对阵 | 地图 | 三星胜局 | 失败局 |', '| --- | --- | --- | --- | --- | --- | --- |', ...old].join('\n'))
  .replace('<!--young-->', ['| 关 | 类 | 名称 | 对阵 | 地图 | 怎样算赢 | 第三星 | 三星胜局 | 失败局 | 试打胜率 | 与文档不同或补充的地方 |', '| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |', ...young].join('\n'))
  .replace('<!--honours-->', ['| 编号 | 名称 | 条件 | 奖励 | 实战出现次数 | 与文档不同的地方 |', '| --- | --- | --- | --- | --- | --- |', ...honourRows].join('\n')))
console.log(`${TASKS.length} tasks, ${whole} with all four proofs, ${full} with three stars at once; ${honours.length} achievements`)
