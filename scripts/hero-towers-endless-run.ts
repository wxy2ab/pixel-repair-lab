// node --import tsx scripts/hero-towers-endless-run.ts [--legacy|--formations|--norivals] [--seed=719] [--lanes=1] [--difficulty=normal]
//   [--biome=meadow] [--hero=knight] [--xp=0] [--tech=0] [--waves=100] > run.csv
// Each row ends when the next wave begins or the game stops. Waves can overlap, so kills and leaks
// belong to the interval in which they happen. Net spending includes refunds. No cheat grants.
import assert from 'node:assert/strict'
import { parseArgs } from 'node:util'
import type { BossEvent } from '../src/web/minigames/hero-towers/bossDuels'
import { Bot } from '../src/web/minigames/hero-towers/bot'
import { ENDLESS_BIOMES, endlessLevel } from '../src/web/minigames/hero-towers/endless'
import { ENEMIES } from '../src/web/minigames/hero-towers/enemies'
import { Engine, STEP } from '../src/web/minigames/hero-towers/engine'
import { HERO_ORDER } from '../src/web/minigames/hero-towers/hero'
import { DIFFICULTIES } from '../src/web/minigames/hero-towers/levels'
import { TECH_MAX, TECH_ORDER } from '../src/web/minigames/hero-towers/tech'
import type { Difficulty, EndlessOptions } from '../src/web/minigames/hero-towers/types'

const { values: arg } = parseArgs({ options: {
  seed: { type: 'string', default: '719' }, lanes: { type: 'string', default: '1' },
  difficulty: { type: 'string', default: 'normal' }, biome: { type: 'string', default: 'meadow' },
  hero: { type: 'string', default: 'knight' }, xp: { type: 'string', default: '0' },
  tech: { type: 'string', default: '0' }, waves: { type: 'string', default: '100' },
  legacy: { type: 'boolean' }, formations: { type: 'boolean' }, norivals: { type: 'boolean' },
} })
function integer(value: string, min: number, max: number = Number.MAX_SAFE_INTEGER) {
  const n = Number(value)
  assert.ok(Number.isSafeInteger(n) && n >= min && n <= max, `Expected an integer in [${min}, ${max}], got ${value}`)
  return n
}
const goal = integer(arg.waves, 1)
const id = HERO_ORDER.find(name => name === arg.hero)
assert.ok(id, 'Unknown hero: ' + arg.hero)
assert.ok(Object.hasOwn(DIFFICULTIES, arg.difficulty), 'Unknown difficulty: ' + arg.difficulty)
assert.ok(arg.biome === 'random' || Object.hasOwn(ENDLESS_BIOMES, arg.biome), 'Unknown biome: ' + arg.biome)
const options: EndlessOptions = {
  seed: integer(arg.seed, 0, 0xffffffff), biome: arg.biome as EndlessOptions['biome'],
  lanes: arg.lanes === 'random' ? 'random' : integer(arg.lanes, 1, 4) as 1 | 2 | 3 | 4,
}
const difficulty = arg.difficulty as Difficulty
assert.ok([arg.legacy, arg.formations, arg.norivals].filter(Boolean).length <= 1, 'Choose only one previous version')
const level = arg.legacy ? endlessLevel(options, difficulty, true, true, true, true, false)
  : arg.formations ? endlessLevel(options, difficulty, true, true, true, true, true, false)
  : arg.norivals ? endlessLevel(options, difficulty, true, true, true, true, true, true, true, false)
  : endlessLevel(options, difficulty)
const rank = integer(arg.tech, 0, TECH_MAX)
const tech = Object.fromEntries(TECH_ORDER.map(key => [key, rank]))

// Use the live endless rules. A target wave is reported only once its successor
// actually begins, including any enemies still marching when the timer expires.
const e = new Engine(level, undefined, { hero: { id, xp: integer(arg.xp, 0) }, tech })
const bot = new Bot(e)
const opening = e.gold
let leaks = 0, casts = 0, interrupts = 0, fused = 0, peak = 0
const abilities = new Set<string>()
// A boss may enter, cast and die in three different waves. Carry living IDs but reset the counters.
const living = new Set<number>()
type Death = { id: string; kind: string; chapter: boolean; paid?: number }
function bossWindow() {
  return { windup: 0, release: 0, interrupt: 0, transform: 0, coop: { windup: 0, release: 0, interrupt: 0 },
    finisher: { windup: 0, release: 0, interrupt: 0 },
    entered: [] as string[], deaths: [] as Death[], carried: living.size, peak: living.size }
}
let duels = bossWindow()
function recordBoss(event: BossEvent) {
  const { stage, by, kind } = event
  if (stage === 'enter') {
    living.add(by)
    duels.entered.push(kind + '#' + by)
    duels.peak = Math.max(duels.peak, living.size)
  } else if (stage === 'death') {
    living.delete(by)
    duels.deaths.push({ id: kind + '#' + by, kind, chapter: event.chapter })
  } else if (stage === 'transform') duels.transform++
  else if (stage === 'windup' || stage === 'release' || stage === 'interrupt') {
    duels[stage]++
    if (event.cooperation) duels.coop[stage]++
    if (event.finisher) duels.finisher[stage]++
  }
}
function bossColumns() {
  const { deaths, coop } = duels
  const chapter = deaths.filter(d => d.chapter)
  // Kill effects can be dropped on a crowded frame. Never report a missing payout as zero.
  const gold = (kills: Death[]) => kills.some(d => d.paid === undefined) ? '?' : kills.reduce((sum, d) => sum + d.paid!, 0)
  return [duels.windup, duels.release, duels.interrupt, duels.transform, coop.release, duels.peak,
    duels.entered.join('|'), deaths.map(d => d.id).join('|'), chapter.length, gold(deaths), gold(chapter),
    deaths.map(d => d.id + '=' + (d.paid ?? '?')).join('|'), duels.carried, living.size, coop.windup, coop.interrupt,
    duels.finisher.windup, duels.finisher.release, duels.finisher.interrupt]
}
function snapshot() {
  const towers = e.towers.filter(t => t !== null)
  return { wave: e.wave, phase: e.phase, time: e.time, lives: e.lives, income: e.stats.earned,
    castle: e.castleLevel, casts, interrupts, fused, bosses:e.stats.bossKills,
    spent: opening + e.stats.earned - e.gold, gold: e.gold, kills: e.stats.kills, lostHP: e.stats.leaked, leaks,
    hero: e.hero.level, towers: towers.length, byRank: [1, 2, 3, 4].map(rank => towers.filter(t => t.level === rank).length),
    specs: towers.filter(t => t.spec).length, towerGold: towers.reduce((sum, t) => sum + t.paid, 0), onRoad: e.enemies.length }
}
let last = snapshot()
function report(now: ReturnType<typeof snapshot>) {
  assert.equal(now.wave, last.wave + 1, 'Expected one row per wave')
  const wave = e.upcoming(now.wave - 1)!
  const types = wave.groups.filter(g => !ENEMIES[g.kind].boss).length
  console.log([now.wave, now.phase, now.time.toFixed(1), now.lives, now.income - last.income, now.spent - last.spent,
    now.gold, now.kills - last.kills, now.leaks - last.leaks, now.lostHP - last.lostHP, now.hero,
    now.towers, ...now.byRank, now.specs, now.towerGold, now.income, now.spent, now.kills, now.leaks, now.lostHP, now.onRoad,
    wave.groups.reduce((n,g) => n+g.count,0), types, wave.plan?.attacks.length ?? 0,
    now.casts-last.casts, now.interrupts-last.interrupts, now.fused-last.fused, now.bosses, now.castle, peak,
    abilities.size, wave.plan?.attacks.map(a => a.name.zh).join(' / ') ?? '', ...bossColumns()].join(','))
  duels = bossWindow()
  peak = 0
  abilities.clear()
  last = now
}
console.error(JSON.stringify({ ...options, difficulty, hero: id, xp: e.hero.xp, tech: rank, waves: goal, legacy: !!arg.legacy, formations: !!arg.formations, norivals: !!arg.norivals, opening }))
console.log('wave,phase,seconds,lives,earned,spent,gold,kills,leaks,lostHP,heroLevel,towers,L1,L2,L3,L4,specs,towerGold,totalEarned,totalSpent,totalKills,totalLeaks,totalLostHP,onRoad,planned,types,orders,casts,interrupts,fusions,bossKills,castle,peakCrowd,abilities,formation,' +
  'bossWindups,bossReleases,bossInterrupts,bossTransforms,coopReleases,peakBosses,bossEntrants,bossDeaths,chapterBossKills,bossGold,chapterBossGold,bossPayouts,carryInBosses,carryOutBosses,coopWindups,coopInterrupts,finalWindups,finalReleases,finalInterrupts')
while (e.phase !== 'lost' && e.wave <= goal) {
  const prior = e.wave && e.canCallWave() && (!e.enemies.length || e.nextWaveT <= STEP) ? snapshot() : null
  bot.think(STEP)
  e.step()
  if (prior && prior.wave !== e.wave) report(prior)
  peak = Math.max(peak,e.enemies.length)
  for (const event of e.drainEvents()) {
    if (event.t === 'duel') recordBoss(event)
    if (event.t === 'kill' && event.boss) {
      const death = duels.deaths.findLast(d => d.kind === event.kind && d.paid === undefined)
      if (death) death.paid = event.gold
    }
    if (event.t === 'tactic' && event.stage === 'release') { casts++; abilities.add(event.kind) }
    if (event.t === 'tactic' && event.stage === 'interrupt') interrupts++
    if (event.t === 'fuse') fused++
    if (event.t === 'leak') leaks++
    if (event.t === 'grant') assert.fail('Unexpected gold grant')
  }
  // A leaked boss disappears without producing a death event.
  for (const by of living) {
    const boss = e.enemy(by)
    if (!boss || boss.dead) living.delete(by)
  }
}
if (last.wave < goal) report(snapshot())
assert.equal(last.wave, Math.min(e.wave,goal))
console.error(JSON.stringify({ currentWave:e.wave, phase:e.phase, remainingAtBoundary:last.onRoad }))
console.error(e.towers.flatMap(t => t ? [t.kind + '/' + t.level + (t.spec ? '/' + t.spec : '')] : []).join(' '))
