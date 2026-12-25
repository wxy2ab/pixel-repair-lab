import { ENEMIES } from './enemies'
import { RIVAL_THREAT } from './rivals'
import { TRICK_THREAT } from './tricks'

// Threat of one enemy in goblin-grunt equivalents, used to budget waves.
export const THREAT: Record<string, number> = {
  grunt: 1, wolf: 1.2, orc: 3, knight: 5.5, shaman: 3.5, golem: 17, wraith: 3, warlock: 7, troll: 8, spider: 2.6,
  skeleton: 1.6, bat: 1.2, gargoyle: 5, wyvern: 8.5,
  // Most mudlings and emberlings meet and fuse into a magma brute, so each is priced at about half of one.
  boarrider: 4.2, raider: 2, crossbow: 3.4, medic: 3.6, mudling: 4.6, emberling: 4.4, magmabrute: 12, summoner: 9, hurler: 14, imp: .8, aegis: 7,
  // Swarm units cost little each, so a swarm wave fields dozens of them.
  rat: .32, scarab: .42, gremlin: .45, crow: .55, slime: .5, drummer: 4.5,
  pikeling: .36, legionary: .5, terracotta: .57, mosshulk: 14, bloodlord: 10,
  absorbguard: 5.5, wardweaver: 4, windbanner: 5, tidepriest: 5.5, stormchief: 12,
  ...RIVAL_THREAT,
  ...TRICK_THREAT,
}
/** Swarm units light enough to come by the dozen. */
export const isTiny = (kind: string) => (THREAT[kind] ?? 2) < .6

/** What a unit does in the column: swarms, fast runners, the main body, escorts that guard a tougher ally, and heavies. */
export type Role = 'swarm' | 'fast' | 'body' | 'escort' | 'heavy'
export function roleOf(kind: string): Role {
  const def = ENEMIES[kind]
  if (def.escort || kind === 'duskmarshal') return 'escort'
  if (def.traits.includes('swarm')) return 'swarm'
  if ((THREAT[kind] ?? 2) >= 7 || def.traits.includes('tank')) return 'heavy'
  return def.speed >= 1.5 ? 'fast' : 'body'
}

/** What an enemy asks of the defence beyond firepower. */
export type Demand = 'air' | 'armor' | 'magic' | 'both'
export const DEMANDS: Demand[] = ['air', 'armor', 'magic', 'both']
/** Whether mud and fire both march in a battle. Where only one of the two does, nothing ever fuses. */
export function fuses(waves: { groups: { kind: string }[] }[]) {
  const kinds = new Set(waves.flatMap(w => w.groups.map(g => g.kind)))
  return [...kinds].some(kind => kinds.has(ENEMIES[kind].fuse?.with ?? ''))
}
/** Flyers need towers that reach them, whatever they wear. On the ground, plate calls for magic or piercing shots, and
 * magic resistance for arrows and shells. A brute of mud and fire shrugs off both, and so do the two it is made of,
 * for the moment they meet. `pairs` is false in a battle where they never do. */
export function demandOf(kind: string, pairs = true): Demand | null {
  const d = ENEMIES[kind]
  if (d.flying) return 'air'
  if ((d.fuse && pairs) || (d.armor >= .4 && d.mr >= .35)) return 'both'
  if (d.armor >= .4) return 'armor'
  return d.mr >= .35 ? 'magic' : null
}

// Officers of the reserve carry their own strength; the wave budget never pays for them.
const OFFICERS: Record<string, number> = { ironvanguard: 4.5, hexhunter: 4, cloudlancer: 5, siegecaller: 5, duskmarshal: 9 }
interface Squad { kind: string; count: number; horde?: boolean }
/** Strength of a squad in goblin grunts. Bonus infantry has less than half the health. */
export const squadThreat = (g: Squad) => g.count * (OFFICERS[g.kind] ?? THREAT[g.kind] ?? 2) * (g.horde ? .5 : 1)

/** How much of a wave's strength each demand makes up, bosses aside. */
export function waveShares(wave: { groups: Squad[] }, pairs = true): Record<Demand, number> {
  const load: Record<Demand, number> = { air: 0, armor: 0, magic: 0, both: 0 }
  let total = 0
  for (const g of wave.groups) {
    if (ENEMIES[g.kind].boss) continue
    const t = squadThreat(g), demand = demandOf(g.kind, pairs)
    total += t
    if (demand) load[demand] += t
  }
  for (const d of DEMANDS) load[d] = total ? load[d] / total : 0
  return load
}
