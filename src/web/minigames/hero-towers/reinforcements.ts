import { ENEMIES, ENEMY_UNLOCK } from './enemies'
import type { EnemyDef, WaveDef } from './types'

// Keep the old random stream for mixed companies and for pre-reinforcement saves.
// These units deploy in authored formations, never through the random unit pool.
export const SPECIALISTS = ['ironvanguard','hexhunter','cloudlancer','siegecaller','duskmarshal']

/** Extra training is concentrated on ordinary line troops, not expendable swarms or bosses. */
export function troopHealth(def: EnemyDef, stage: number, horde: boolean) {
  if (horde || def.boss || stage < 5 || def.hp <= 38) return 1
  const trained = Math.min(1, (stage - 3) / 24)
  // Light back-line units gain the most. Heavies already gain armour and active skills.
  return 1 + trained * (def.hp <= 100 ? .30 : def.hp <= 180 ? .16 : .08)
}

// A fresh breastplate takes the first physical blow. Magic, fire or a cheap
// opening arrow can break the formation before a siege bolt arrives.
export function openingGuard(def: EnemyDef, stage: number) {
  return !def.boss && stage >= 12 && def.armor >= .1 && def.hp >= 70 ? .55 : 0
}

function detachment(wave: WaveDef, stage: number, path: number, group: number, size: number, delay: number) {
  const pool = SPECIALISTS.filter(id => ENEMY_UNLOCK[id] <= stage)
  const leader = pool.length ? pool[group % pool.length] : undefined
  const count = !leader ? 0 : stage >= 45 && size >= 32 ? 2 : 1
  // The standard and the mage hunter follow their escort, the shield bearer leads it.
  const support = leader === 'siegecaller' || leader === 'hexhunter'
  if (leader) wave.groups.push({ kind:leader, path, count, delay:delay + (support ? 1.4 : 0), gap:2.2 })
  // Each wing leads at most two flyers. Its infantry advances underneath.
  const flyers = leader === 'cloudlancer' ? Math.min(count * 2, size - count) : 0
  if (flyers) wave.groups.push({ kind:'bat', path, count:flyers, delay:delay + .85, ranks:2, gap:.72 })
  const troops = size - count - flyers
  if (troops <= 0) return
  const kind = stage >= 18 && group % 3 === 1 ? 'gremlin' : stage >= 11 && group % 3 === 2 ? 'scarab' : 'pikeling'
  wave.groups.push({kind, count:troops, ranks:Math.min(troops, 6), path,
    delay:delay + (support ? 0 : .85), gap:.52, horde:true})
}

/** A mixed reserve joins a few non-boss waves. Follow a lane that is already open. */
export function reinforceBattle(waves: WaveDef[], stage: number, mode: 'quest' | ((w: WaveDef) => number)) {
  if (stage < 5) return
  const quest = mode === 'quest'
  const unlocked = SPECIALISTS.filter(id => ENEMY_UNLOCK[id] <= stage)
  const size = (w: WaveDef) => w.groups.reduce((sum,g) => sum + g.count, 0)
  const candidates = waves.map((w,i) => ({w,i})).filter(({w,i}) =>
    i >= (quest ? 1 : 2) && !w.boss && !w.elite && w.groups.length)
  if (!candidates.length) return
  const drops = Math.min(candidates.length, quest ? 1 : stage < 15 ? 2 : stage < 35 ? 3 : 4)
  const total = waves.reduce((sum,w) => sum + size(w), 0)
  const budget = Math.min(drops * (quest ? 26 : 96), Math.max(4 * drops, Math.round(total * (quest ? .08 : .15))))
  for (let i = 0; i < drops; i++) {
    const {w, i:index} = candidates[Math.floor((i + .5) * candidates.length / drops)]
    const path = w.groups.find(g => !g.drop && !ENEMIES[g.kind].flying)?.path ?? w.groups[0].path
    // Introduce the newest specialist first. Rotate the others by map and deployment.
    const group = i === 0 ? Math.max(0,unlocked.length-1) : stage + i
    let extra = Math.ceil((budget - i) / drops)
    // A reserve must not turn two successive waves into identical headcounts.
    const neighbours = [waves[index - 1], waves[index + 1]].filter(Boolean).map(size)
    while (neighbours.includes(size(w) + extra)) extra--
    const delay = Math.max(3 + index % 3, w.formation === 'vanguard' && !quest ? mode(w) : 0)
    detachment(w, stage, path, group, extra, delay)
  }
}

/** Monotone reinforcement budget, independent of boss and theme rolls. */
export function reinforceEndless(wave: WaveDef, number: number, lead: number) {
  if (number < 6) return
  const stage = Math.min(80, number * 2)
  const size = Math.min(96, Math.floor((number - 2) * .85))
  detachment(wave, stage, lead, number, size, 5)
}
