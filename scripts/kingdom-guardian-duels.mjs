// What each of the four manoeuvres of Kingdom Guardian is worth against each kind of foe. Thirty-three of ours, in three blocks on
// open ground without towers or hero, meet some blocks of the horde that come one behind the other: once without a command, once
// with each of the four. A number is the share of ours that is left in the end less the share of theirs, counted by what everybody
// is worth: 1 is a victory without a scratch, and -1 the opposite.
//
// counsel.ts recommends what comes out best here, and the texts of the game say the same. So this is to be run again after every
// change to a formation, a weapon or a foe, and no manoeuvre may be the best answer to everything.
//
//   node --import tsx scripts/kingdom-guardian-duels.mjs [tries] [foes ...]
//
// Foes are written like grunt:80, like pikeman:25,pikeman:25 for two blocks, and like legion:35:shields, acolyte:35:ward or
// rider:15:wedge for a block with something over it or in a formation of its own. JOBS is the number of battles at a time.
import { fork } from 'node:child_process'
import { availableParallelism } from 'node:os'
import { Battle, DT } from '../src/web/minigames/kingdom-guardian/engine.ts'
import { straightRoute } from '../src/web/minigames/kingdom-guardian/ground.ts'
import { levelDef } from '../src/web/minigames/kingdom-guardian/levels.ts'
import { begin } from '../src/web/minigames/kingdom-guardian/maneuvers.ts'
import { UNITS, worth } from '../src/web/minigames/kingdom-guardian/units.ts'

const OURS = [['footman', 13], ['footman', 13], ['warrior', 7]]
const FOES = ['grunt:80', 'grunt:50,grunt:50', 'skeleton:60', 'runner:110', 'pikeman:45', 'pikeman:25,pikeman:25', 'legion:35:shields', 'acolyte:35:ward', 'rider:15', 'rider:8,rider:8', 'berserker:16', 'brute:9', 'drummer:1,grunt:60']
/** How near the foremost foe is when each command is given. Whoever only waits needs time to take up his place. */
const NEAR = { none: 0, wedge: 15, snake: 13, vee: 22, moon: 19 }, WAYS = Object.keys(NEAR)
/** Where ours stand on the open map of the seventh lesson, how much room there is between two blocks of the horde, and after how many seconds both sides have had enough. */
const X = 14, Z = 43, GAP = 5, LAST = 70

function duel({ foes, way, seed }) {
  const b = new Battle(levelDef(7)), { crowd: c, squads } = b
  b.phase = 'playing'; b.wave = b.level.waves.length; b.nextIn = 1e9; b.gold = 0
  c.remove(b.hero.i); b.hero.i = -1; b.hero.away = 1e9
  for (let k = 0; k < seed * 7; k++) b.rng.next()
  const block = (def, n, x, z, dir, o, form) => {
    const files = Math.max(1, Math.min(def.big ? 2 : def.r > .5 ? 7 : 10, Math.round(Math.sqrt(n * 2)))), q = squads.make(def, x, z, 0, dir, straightRoute(x, z, x, z + dir * 46), files, o)
    for (let k = 0; k < n; k++) {
      const i = c.add(def, x, z, dir < 0 ? Math.PI : 0, q.id)
      if (def.wild) c.rest[i] = b.rng.range(.4, 3)
      b.boonAtk[i] = b.boonHp[i] = b.boonBack[i] = b.covered[i] = b.doom[i] = 0
      squads.join(q, i)
    }
    if (form) squads.shape(q, form)
    squads.settle(q)
    return q
  }
  let z = 14
  for (const [kind, count, more] of foes.split(',').map(f => f.split(':'))) {
    const def = UNITS[kind], n = Number(count), cover = more === 'shields' || more === 'ward' ? more : undefined, q = block(def, n, X, z, 1, { entry: 0, wave: 0, back: -20, rem: 1e5 }, cover ? undefined : more)
    if (cover) { const hp = n * def.hp * .95; q.cover = { kind: cover, hp, max: hp, hit: 9 } }
    z -= q.len + GAP
  }
  const mine = OURS.map(([kind, n], k) => block(UNITS[kind], n, X + (k - 1) * 5, Z, -1, { mode: 'charge', rem: 1e5, tie: 'post' })), left = [0, 0]
  const count = () => { left[0] = left[1] = 0; for (let i = 0; i < c.n; i++) if (c.alive[i]) left[c.layer[i] & 1 ? 0 : 1] += c.hp[i] / c.maxHp[i] * worth(c.def[i]) }
  count()
  const [all, them] = left
  for (let t = 0, given = way === 'none'; t < LAST / DT; t++) {
    if (!given && t % 3 === 0) {
      const front = squads.list.filter(q => !q.side && q.count && !q.flee).sort((p, q) => q.z - p.z)[0]
      if (front && Math.min(...mine.filter(q => q.count).map(q => Math.hypot(q.x - front.x, q.z - front.z))) < NEAR[way]) given = begin(b, way, X, way === 'vee' || way === 'moon' ? Z - 3 : squads.centre(front).z)
      // Until then our people wait where they are.
      if (!given) for (const q of mine) { q.mode = 'charge'; q.target = q.ri = q.v = 0; q.think = 9 }
    }
    b.step()
    b.fx.length = 0
    if (t % 10 === 0) { count(); if (!left[0] || !left[1]) break }
  }
  count()
  return left[0] / all - left[1] / them
}

if (process.env.KINGDOM_GUARDIAN_DUEL && process.send) process.on('message', ({ job, ask }) => process.send({ job, result: duel(ask) }, () => {}))
else {
  const [first, ...rest] = process.argv.slice(2), tries = Number(first ?? 10), asked = rest.length ? rest : FOES
  if (!Number.isInteger(tries) || tries < 1) throw new Error('First the number of tries, and then the foes.')
  const waiting = asked.flatMap(foes => WAYS.flatMap(way => Array.from({ length: tries }, (_, k) => ({ foes, way, seed: k + 1 })))), sums = new Map(), all = waiting.length
  await new Promise(done => {
    let over = 0
    const hired = Array.from({ length: Number(process.env.JOBS) || Math.max(1, availableParallelism() - 2) }, () => fork(new URL(import.meta.url), [], { execArgv: process.execArgv, env: { ...process.env, KINGDOM_GUARDIAN_DUEL: '1' } }))
    for (const child of hired) {
      let ask
      const next = () => { ask = waiting.shift(); if (ask) child.send({ ask }) }
      child.on('message', ({ result }) => { const key = `${ask.foes} ${ask.way}`; sums.set(key, (sums.get(key) ?? 0) + result / tries); if (++over === all) { for (const c of hired) c.disconnect(); done() } else next() })
      child.on('exit', code => { if (code) { console.error('A battle broke off', code); process.exit(1) } })
      next()
    }
  })
  console.log(`| ${['foes', ...WAYS, 'best'].join(' | ')} |\n| ${['foes', ...WAYS, 'best'].map(() => '---').join(' | ')} |`)
  for (const foes of asked) { const row = WAYS.map(way => sums.get(`${foes} ${way}`)); console.log(`| ${[foes, ...row.map(v => v.toFixed(2)), WAYS[row.indexOf(Math.max(...row))]].join(' | ')} |`) }
}
