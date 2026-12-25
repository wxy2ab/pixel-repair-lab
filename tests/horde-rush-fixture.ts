import { endless } from '../games/horde-rush/campaign'
import { capture, writeSave } from '../games/horde-rush/snapshot'
import { Battle } from '../src/web/minigames/horde-rush/engine'
import { Autopilot } from '../src/web/minigames/horde-rush/autopilot'

export async function seedBossBattle() {
  const options = { seed: 4321, difficulty: 'hard', gates: 2 } as const
  const def = endless(options), b = new Battle(def), pilot = new Autopilot(b)
  b.start()
  b.wave = 18
  b.nextIn = 0
  b.step()
  b.nextIn = 0
  for (let i = 0; !b.bosses.length && i < 300; i++) b.step()
  const boss = b.bosses[0]
  b.crowd.hp[boss.i] = boss.max / 4
  await writeSave({
    info: { slot: 'endless', level: def.id, title: def.title, wave: b.wave, cleared: b.cleared, at: Date.now(), seconds: b.clock,
      core: b.core.hp, coreMax: b.core.max, endless: options },
    controls: { camera: { ...b.map.core, dist: 50 }, speed: 1, map: true, folded: false, tutorial: 0 },
    snapshot: capture(b, pilot), tracker: { id: 'test-resume', autoUsed: false, goldUsed: false },
  })
}
