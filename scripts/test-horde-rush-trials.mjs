import assert from 'node:assert/strict'
import { trials, battleFor } from '../games/horde-rush/trials.ts'
import { defensible } from '../games/horde-rush/campaign.ts'
import { Battle, DT } from '../src/web/minigames/horde-rush/engine.ts'
import { Bot } from '../src/web/minigames/horde-rush/bot.ts'
import { buildMap } from '../src/web/minigames/horde-rush/maps.ts'

const failed = []
for (const t of trials) {
  const def = battleFor(t.id)
  const valid = defensible(buildMap(def.map))
  let won = false
  for (const taste of [0,2,4]) {
    const b = new Battle(def), bot = new Bot(b,{taste})
    b.start()
    while (b.phase === 'playing' && b.clock < 1200) {
      bot.step(DT)
      b.step()
      b.fx.length = 0
    }
    console.log(t.id,t.title.zh,valid,taste,b.phase,Math.floor(b.clock))
    if (b.phase === 'won') { won = true; break }
  }
  if (!valid || !won) failed.push(t.id)
}
assert.deepEqual(failed, [])
