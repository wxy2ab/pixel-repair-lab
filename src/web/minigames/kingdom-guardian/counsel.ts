// What an old campaigner at the player's side would say: which command is worth giving right now and where, and what beats whoever
// is on the way. A tap on a command follows his advice, the button that would do most right now lights up because of him, the
// scouts' report quotes him, and the stand-in does nothing without asking him first.
import type { Battle } from './engine'
import { matchups } from './arms'
import type { Form } from './formations'
import { against, callable, foresee, handsFor, kegs } from './maneuvers'
import type { Point } from './ground'
import type { Squad } from './squads'
import { COMMAND_PLANS, GRANDS, isGrand, type Command, type Grand } from './tactics'
import type { AllyKind, FoeKind } from './types'
import { ALLY_KINDS, UNITS, worth } from './units'

/** Which manoeuvre answers which foe, the best first, as a hundred skirmishes of each kind have it. Riders and berserkers are met standing, points are taken from the side, whatever comes in a square is split or shut in, and giants are pulled down with ropes. */
export const REPLIES: { [kind in FoeKind]?: Grand[] } = {
  grunt: ['wedge', 'snake', 'vee', 'moon'], skeleton: ['wedge', 'moon', 'snake', 'vee'], runner: ['wedge', 'snake', 'moon', 'vee'], pikeman: ['vee', 'snake', 'moon'], hurler: ['wedge', 'snake'], bomber: [], berserker: ['moon', 'snake', 'wedge'],
  legion: ['wedge', 'snake', 'vee'], acolyte: ['wedge', 'vee', 'moon'], rider: ['moon', 'vee', 'snake'], brute: ['snake', 'moon', 'vee'], drummer: ['wedge', 'moon'],
  ogre: ['snake'], golem: ['snake'], titan: ['snake'], overlord: ['snake'],
}
/** The same for whoever comes drawn up in a shape of his own: a circle has no side to split, and a wedge must not be let into the middle of a wing. */
export const barred = (k: Grand, q: { form?: Form }) => k === 'wedge' && q.form === 'circle' || k === 'vee' && q.form === 'wedge'

/** Where a command would do most. From a `worth` of 1 on it is worth its wait. */
export interface Counsel extends Point { kind: Command; worth: number }

/** The best place for a command, or nothing when it could not be carried out anywhere. `gate` is the way of a raid that everything else has to wait for. */
export function counsel(b: Battle, k: Command, gate = -1): Counsel | null {
  const foes = b.squads.list.filter(q => !q.side && q.count && (q.air || q.ri - q.back > 7))
  if (k === 'drums') {
    const met = b.squads.list.reduce((n, q) => n + (q.side && q.near ? q.count : 0), 0), { core } = b.map
    return { kind: k, x: core.x, z: core.z, worth: Math.max(met / 70, b.closest < 32 ? met / 25 : 0) }
  }
  if (!foes.length) return null
  if (k === 'focus') return volley(b, foes)
  if (k === 'militia') return sally(b, foes, gate)
  return feat(b, foes, k)
}
/** The command that would do most right now, among those that are ready. */
export function advice(b: Battle): Counsel | null {
  if (b.phase !== 'playing') return null
  let best: Counsel | null = null
  const busy = b.feats.some(f => f.side && f.grand)
  for (const k of Object.keys(COMMAND_PLANS) as Command[]) {
    if (!b.can(k) || b.readiness(k) < 1 || busy && isGrand(k)) continue
    const o = counsel(b, k)
    // The grand manoeuvres are what decides a battle.
    if (o && o.worth >= 1 && (!best || o.worth * (isGrand(k) ? 1.5 : 1) > best.worth * (isGrand(best.kind) ? 1.5 : 1))) best = o
  }
  return best
}

function volley(b: Battle, foes: Squad[]): Counsel | null {
  let best: Squad | null = null, most = 0
  for (const q of foes) {
    const guns = b.buildings.reduce((n, o) => n + (o.tower && o.raise <= 0 && (q.air ? o.tower.air : o.tower.ground) && Math.hypot(o.x - q.x, o.z - q.z) < o.tower.range ? o.level : 0), 0)
    const s = guns * (q.count * worth(q.def) + (q.vehicle >= 0 ? 60 : 0)) * (q.rem < 40 ? 1.6 : 1) * (guns < 3 ? .3 : 1)
    if (s > most) { most = s; best = q }
  }
  if (!best) return null
  // Where it will be once the towers have turned.
  const p = b.squads.place(best, Math.min(2.5, best.len / 2) - best.v * COMMAND_PLANS.focus.last * .3, 0)
  return b.guns(p.x, p.z) ? { kind: 'focus', ...p, worth: most / 90 } : { kind: 'focus', x: best.x, z: best.z, worth: most / 90 }
}
/** Behind whoever has got furthest and is not held up yet, or, if others come right behind him, in his way. */
function sally(b: Battle, foes: Squad[], gate: number): Counsel | null {
  const on = foes.filter(q => !q.air && (gate < 0 || q.entry === gate)).sort((p, q) => p.rem - q.rem)
  const first = on.find(q => q.rem < 46 && q.rem > 9 && q.count * worth(q.def) > 6) ?? on[0]
  if (!first) return null
  const back = b.squads.place(first, first.len + 4.5 - first.v * .8, 0), ahead = b.squads.place(first, -7 - first.v, 0), many = first.rem < 46 && first.rem > 9 ? 1 : .4
  for (const p of foes.some(q => q !== first && Math.hypot(q.x - back.x, q.z - back.z) < 5 + q.len) ? [ahead] : [back, ahead]) if (b.tunnel(p.x, p.z)) return { kind: 'militia', ...p, worth: many }
  return null
}
/** The block some of ours are close enough to and that this manoeuvre suits best. */
function feat(b: Battle, foes: Squad[], k: Grand): Counsel | null {
  const { squads: S } = b
  let best: Counsel | null = null
  for (const q of foes) {
    const ropes = k === 'snake' ? handsFor(q) : 0
    if (q.air || q.flee || q.def.big && !ropes || q.rush && q.rem < 6) continue
    const n = REPLIES[q.def.kind as FoeKind]?.indexOf(k) ?? -1, few = q.count < 7 && q.def.r < .45
    const p = against(b, k, q)
    if (!b.map.ground.inside(p.x, p.z)) continue
    const size = q.count * worth(q.def) + (q.cover && q.cover.kind !== 'vehicle' ? q.cover.hp / 14 : 0)
    let heads = 0, might = 0, far = 0
    for (const o of callable(b, k, p.x, p.z)) { far += o.count; const at = S.centre(o); if (Math.hypot(at.x - p.x, at.z - p.z) < (k === 'vee' || k === 'moon' ? 13 : 19)) { heads += o.count; might += o.count * worth(o.def) } }
    if (!far) continue
    let s = Math.min(1.6, size / 30) * (1 - Math.max(0, n) * .18) * (q.rem < 40 ? 1.3 : 1) * (q.upset > b.clock && k === 'snake' ? 1.5 : 1) / .9
    // A ring holds one block, and the next one falls upon its back. Whoever comes singly is what it is for.
    if (k === 'snake') s *= foes.some(o => o !== q && !o.air && !o.flee && o.count > 9 && (q.x - o.x) * o.dx + (q.z - o.z) * o.dz > 0 && Math.hypot(o.x - q.x, o.z - q.z) < q.len + 13) ? .7 : 1.25
    // Few may take on many, but not a handful a whole army; and what does not suit anybody is still better than nothing when the player insists.
    // How strong a giant is does not matter to those who hang on to its ropes, only how many of them there are.
    if (n < 0 || few || barred(k, q) || heads < 8 && might < 14 || (ropes ? heads < ropes * 1.15 : might < size * .3)) s *= .2
    // Nobody in his senses runs into a crowd of powder kegs: they are for the archers and the towers.
    s /= 1 + kegs(b, q.x, q.z) / 7
    if (s > (best?.worth ?? 0) && !foresee(b, k, p.x, p.z).why) best = { kind: k, ...p, worth: s }
  }
  return best
}

/** The manoeuvres that suit a kind of foe, the best first. */
export const counterForms = (kind: FoeKind): Grand[] => (REPLIES[kind] ?? []).filter(k => k in GRANDS)
/** What to do about a kind of foe: the manoeuvres that suit it, the best first, and whose weapons get the better of it. */
export function answer(kind: FoeKind, among: readonly AllyKind[] = ALLY_KINDS): { feats: Grand[]; arms: AllyKind[]; not: AllyKind[] } {
  const foe = UNITS[kind], can = among.filter(k => k !== 'hero' && !!UNITS[k].air === !!foe.air || foe.air && k === 'archer'), { good, bad } = matchups(kind, can)
  return { feats: counterForms(kind), arms: bad as AllyKind[], not: good as AllyKind[] }
}
