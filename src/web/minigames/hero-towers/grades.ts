// Old hands. The hero comes back stronger from every level, and so do they: whoever has marched long enough wears a chevron,
// then two, then three. Each one makes a man a little tougher and a little better at whatever he is good at. Bosses, the thin
// ranks of a horde, side missions and endless play go without.
import { ENEMIES, ENEMY_UNLOCK } from './enemies'
import { roleOf } from './threat'
import { FORMS } from './tricks'
import { tx, type EnemyDef, type Text } from './types'

export interface Grade {
  name: Text
  /** Levels since his kind was first seen. */
  after: number
  hp: number; dmg: number
}
export const GRADES: readonly Grade[] = [
  { name: tx('新兵', 'Recruit'), after: 0, hp: 1, dmg: 1 },
  { name: tx('老兵', 'Seasoned'), after: 8, hp: 1.1, dmg: 1.1 },
  { name: tx('精锐', 'Veteran'), after: 20, hp: 1.2, dmg: 1.2 },
  { name: tx('王牌', 'Ace'), after: 36, hp: 1.32, dmg: 1.32 },
]
export type Perk = 'speed' | 'armor' | 'grip' | 'craft' | 'none'
/** What a chevron adds: pace, armour, the part of a slow that no longer bites, and how much stronger or longer a spell works. */
export const PERK = { speed: .04, armor: .05, grip: .12, craft: .15 }
export const PERK_TEXT: Record<Perk, (n: number) => Text | null> = {
  speed: n => tx(`速度 +${Math.round(PERK.speed * n * 100)}%`, `speed +${Math.round(PERK.speed * n * 100)}%`),
  armor: n => tx(`护甲 +${Math.round(PERK.armor * n * 100)}%`, `armor +${Math.round(PERK.armor * n * 100)}%`),
  grip: n => tx(`减速对他弱 ${Math.round(PERK.grip * n * 100)}%`, `slows ${Math.round(PERK.grip * n * 100)}% weaker on him`),
  craft: n => tx(`法术 +${Math.round(PERK.craft * n * 100)}%`, `spells +${Math.round(PERK.craft * n * 100)}%`),
  none: () => null,
}
/** Armour that asks for magic. Nobody crosses this line by experience alone, or yesterday's answer would be wrong today. */
const PLATE = .4

/** Riders, raiders and others who only come along with somebody are as old as whoever brings them. */
const SINCE: Record<string, number> = { ...ENEMY_UNLOCK }
for (let round = 0; round < 3; round++) for (const [kind, def] of Object.entries(ENEMIES)) {
  const since = SINCE[kind], own = def.trick
  if (since === undefined || def.boss) continue
  const brings = [def.spawnOnDeath?.kind, def.dismount?.kind, def.fuse?.into, def.hurl?.kind, def.summon?.kind, def.drop?.kind,
    own?.kind === 'cocoon' || own?.kind === 'hatch' || own?.kind === 'split' ? own.into : own?.kind === 'queen' ? own.bee : own?.kind === 'brood' ? 'grublet' : undefined]
  for (const other of brings) if (other && !ENEMIES[other].boss && !(other in ENEMY_UNLOCK)) SINCE[other] = Math.min(SINCE[other] ?? Infinity, since)
}

/** Chevrons a kind wears on a campaign level. */
export function gradeOf(kind: string, n: number): number {
  const since = SINCE[kind]
  if (since === undefined || ENEMIES[kind]?.boss || ENEMIES[kind]?.sham) return 0
  return Math.max(0, GRADES.findLastIndex(g => n - since >= g.after))
}
/** Those among these kinds that wear one chevron more here than on the level before. */
export const promoted = (n: number, kinds: Iterable<string>) => [...new Set(kinds)].filter(kind => gradeOf(kind, n) > gradeOf(kind, n - 1))
export function perkOf(kind: string): Perk {
  const def = ENEMIES[kind]
  // Whoever changes his shape in battle keeps what the shape gives him.
  if (Object.keys(FORMS).some(id => id.startsWith(kind + ':'))) return 'none'
  if (def.flying) return 'speed'
  if (def.heal || def.disable || def.haste || def.summon) return 'craft'
  const role = roleOf(kind)
  return role === 'swarm' ? 'speed' : role === 'fast' ? 'grip' : role === 'escort' ? 'none' : 'armor'
}

/** More health in every healing wave, longer silence and longer haste, and the next pair of skeletons sooner. */
const crafty = ({ heal, disable, haste, summon }: EnemyDef, k: number): Partial<EnemyDef> => ({
  ...(heal && { heal: { ...heal, amount: Math.round(heal.amount * k) } }), ...(disable && { disable: { ...disable, dur: disable.dur * k } }),
  ...(haste && { haste: { ...haste, dur: haste.dur * k } }), ...(summon && { summon: { ...summon, cd: summon.cd / k } }),
})

const ready = new Map<string, EnemyDef>()
/** The kind as it marches with so many chevrons. */
export function seasonedDef(kind: string, grade: number): EnemyDef {
  const def = ENEMIES[kind]
  if (!grade || !def) return def
  const key = kind + grade, known = ready.get(key)
  if (known) return known
  const perk = perkOf(kind)
  const made: EnemyDef = perk === 'none' ? def : {
    ...def,
    ...(perk === 'speed' && { speed: def.speed * (1 + PERK.speed * grade) }),
    ...(perk === 'armor' && { armor: Math.min(def.armor < PLATE ? PLATE - .01 : .9, def.armor + PERK.armor * grade) }),
    ...(perk === 'craft' && crafty(def, 1 + PERK.craft * grade)),
    ...(perk === 'grip' && { slowResist: Math.min(.7, (def.slowResist ?? 0) + PERK.grip * grade) }),
  }
  ready.set(key, made)
  return made
}
