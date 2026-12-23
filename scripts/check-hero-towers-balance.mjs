// node --import tsx scripts/check-hero-towers-balance.mjs [fresh|towers|hero|veteran] [1,2,3|all] [legacy]
// Profiles share the same seed and call a wave as soon as the road is clear. "hero" uses hero abilities
// and walls with no tower construction. "towers" builds towers but never gives the hero an order.
import { Bot } from '../src/web/minigames/hero-towers/bot.ts'
import { Engine, STEP } from '../src/web/minigames/hero-towers/engine.ts'
import { heroXpFor } from '../src/web/minigames/hero-towers/hero.ts'
import { getLevel, LEVEL_COUNT } from '../src/web/minigames/hero-towers/levels.ts'
import { QUESTS, questLevel } from '../src/web/minigames/hero-towers/quests.ts'

const [profile = 'fresh', range = 'all', generation] = process.argv.slice(2)
if (!['fresh', 'towers', 'hero', 'veteran'].includes(profile)) throw new Error('Unknown defender profile ' + profile)
const legacy = generation === 'legacy'

function play(level) {
  const n = level.number
  const xp = profile === 'veteran' ? heroXpFor(Math.min(20, n)) : level.questId ? heroXpFor(Math.min(12, 1 + Math.floor(n / 4))) : 0
  const e = new Engine(level, 1, { hero: { id: 'knight', xp } })
  const bot = new Bot(e, profile === 'towers' || profile === 'hero' ? profile : 'all')
  const history = []
  let left = 0, burst = 0, peak = 0, closest = 0, beforeBoss = 0, endBoss = 0
  while (e.time < 2400 && e.phase !== 'won' && e.phase !== 'lost') {
    bot.think(STEP)
    if ((profile === 'towers' || profile === 'hero') && e.canCallWave() && !e.enemies.length) e.callWave()
    e.step()
    peak = Math.max(peak, e.enemies.length)
    for (const ev of e.events) {
      if (ev.t === 'kill') {
        history.push(e.time)
        while (history[left] <= e.time - 3) left++
        burst = Math.max(burst, history.length - left)
        if (ev.boss === 3) endBoss = e.time
      } else if (ev.t === 'boss' && ev.tier === 3) beforeBoss = e.time
    }
    e.events.length = 0
    if (Math.round(e.time / STEP) % 15 === 0) {
      for (const enemy of e.enemies) closest = Math.max(closest, enemy.dist / e.paths[enemy.path].length)
    }
  }
  const duel = endBoss ? Math.round(endBoss - beforeBoss) : ''
  console.log([level.questId || n, e.phase, e.lives, e.wave, history.length, burst, peak, Math.round(100 * closest),
    Math.round(e.time), duel, e.towers.filter(Boolean).length].join(','))
}

const picks = range === 'all' ? null : range.split(',')
console.log('level,phase,lives,waves,kills,burst3s,peak,roadPercent,seconds,bossSeconds,towers')
for (let n = 1; n <= LEVEL_COUNT; n++) if (!picks || picks.includes(String(n))) play(getLevel(n, 'normal', legacy))
for (const q of QUESTS) if (!picks || picks.includes(q.id)) play(questLevel(q, legacy))
