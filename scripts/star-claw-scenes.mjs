// Plays battles of the campaign up to their best moment and puts them away for the title screen of Star Claw Legion, which goes
// on from there with the real engine. Run it again after changing units, guns or the shape of a snapshot:
//   node --import tsx scripts/star-claw-scenes.mjs
import { writeFile } from 'node:fs/promises'
import { Commander } from '../src/web/minigames/star-claw/commander.ts'
import { Battle } from '../src/web/minigames/star-claw/engine.ts'
import { getLevel } from '../src/web/minigames/star-claw/levels.ts'
import { capture, pack, PRINT } from '../src/web/minigames/star-claw/snapshot.ts'

const only = process.argv[2]
export const SCENES = [
  { id: 'ice', level: 24, at: 186 }, { id: 'gate', level: 15, at: 172 }, { id: 'lamp', level: 35, at: 206 }, { id: 'comet', level: 55, at: 122 },
]
for (const { id, level, at } of SCENES) {
  if (only && only !== id) continue
  const spec = getLevel(level), battle = new Battle(spec.config, spec.seed * 1000 + 1)
  const enemy = new Commander(battle, 1, { wit: spec.wit, doctrine: spec.doctrine, seed: 1 }), player = new Commander(battle, 0, { seed: 18 })
  battle.drawing = true
  while (battle.time < at && battle.winner === null) { enemy.update(); player.update(); battle.step(); battle.fx.length = 0 }
  if (battle.winner !== null) throw Error(`Level ${level} is over before ${at} s`)
  const shot = await pack(capture(battle, [enemy, player]))
  await writeFile(new URL(`../games/star-claw/scenes/${id}.json`, import.meta.url), JSON.stringify({ level, at, print: PRINT, shot }) + '\n')
  console.log(id, 'level', level, 'at', at, 's:', battle.sides[0].count + battle.sides[1].count, 'on the field,', (shot.length / 1024).toFixed(0), 'KB')
}
