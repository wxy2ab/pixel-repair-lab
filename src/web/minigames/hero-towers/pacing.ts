// A battle introduces each kind of trouble as a small party before it sends a crowd. A player who has just built magic
// towers against plate sees a few flyers or magic-proof troops first, and gets the waves in between to answer them.
import { ENEMIES, ENEMY_UNLOCK } from './enemies'
import { HORDE_COMMANDERS } from './hordeWaves'
import { RIVAL_ORDER } from './rivals'
import { SPECIALISTS } from './reinforcements'
import { demandOf, DEMANDS, fuses, squadThreat, waveShares, type Demand } from './threat'
import type { SpawnGroup, WaveDef } from './types'

/** The largest share of a wave a demand may take the first time it turns up in a battle. */
export const DEBUT_SHARE = .2
/** Afterwards it may be half as much again as the largest share met so far, and a little more, but it gains no more than
 * a tenth of the wave for every wave since the first: time to earn the gold for an answer. */
export const nextShare = (seen: number, since: number) =>
  Math.min(1, Math.max(seen, Math.min(DEBUT_SHARE + .1 * since, Math.max(DEBUT_SHARE, seen * 1.5 + .05))))
/** Soldiers, walls and half the towers do nothing against flyers, so in the campaign even a full air raid brings an army
 * on foot along, and every wing flies with fewer than its strength on paper. */
export const AIR_SHARE = .4
const WING = .55

// Officers and splash counters come one or two at a time, and rivals are dealt out with a pace of their own. They keep their places.
const FIXED = new Set<string>([...SPECIALISTS, ...HORDE_COMMANDERS, ...RIVAL_ORDER, 'absorbguard', 'wardweaver'])

/** Who marches in place of the units held back: plain troops of about the same strength, how many for each, and the
 * first of them the campaign has introduced. */
const STAND_INS: Record<string, [kind: string, each: number][]> = {
  scarab: [['pikeling', 1], ['rat', 1]], gremlin: [['rat', 1]], terracotta: [['legionary', 1]], crow: [['rat', 1]],
  bat: [['wolf', 1]], gargoyle: [['boarrider', 1], ['orc', 2]], wyvern: [['troll', 1]],
  knight: [['orc', 2]], golem: [['hurler', 1], ['troll', 2]], aegis: [['troll', 1]],
  shaman: [['crossbow', 1], ['orc', 1]], wraith: [['spider', 1]], warlock: [['crossbow', 2]], summoner: [['troll', 1]], bloodlord: [['troll', 1]],
  mudling: [['boarrider', 1]], emberling: [['crossbow', 1]], magmabrute: [['troll', 1]],
}

const drilled = (kind: string) => ENEMIES[kind].traits.includes('formation')

/** Keeps a share of the units with this demand, spread evenly over the wave's groups, and lets plain troops take the rest
 * of their places on the same road at the same time. */
function hold(wave: WaveDef, demand: Demand, keep: number, stage: number, pairs: boolean) {
  const groups: SpawnGroup[] = []
  // Rounding carries over from group to group: four knights that set off one by one still leave one behind.
  let carry = .499
  for (const g of wave.groups) {
    const stand = STAND_INS[g.kind]
    if (demandOf(g.kind, pairs) !== demand || FIXED.has(g.kind) || !stand) { groups.push(g); continue }
    const abreast = g.ranks ?? 1, rows = Math.ceil(g.count / abreast)
    const want = rows * keep + carry
    let stay = Math.max(0, Math.min(rows, Math.round(want)))
    // Drilled troops march in blocks of two ranks or more, and so do the troops that take their place.
    if (drilled(g.kind)) {
      stay = rows
      for (let n = 0; n < rows; n++) if (n !== 1 && rows - n !== 1 && Math.abs(n - want) < Math.abs(stay - want)) stay = n
    }
    carry = want - stay
    const count = Math.min(g.count, stay * abreast), away = g.count - count
    if (count) groups.push(away ? { ...g, count } : g)
    if (!away) continue
    const [kind, each] = stand.find(([k]) => (ENEMY_UNLOCK[k] ?? 1) <= stage && (!drilled(k) || (abreast >= 4 && away >= abreast * 2))) ?? ['grunt', 3]
    const pace = ENEMIES[g.kind].speed / ENEMIES[kind].speed
    groups.push({ ...g, kind, count: away * each, delay: g.delay + stay * g.gap,
      gap: Math.max(.04, g.count === 1 ? .7 : g.gap * (g.ranks ? pace : 1) / each) })
  }
  wave.groups = groups
}

/** What a wave is called once most of its special troops stay behind: a probe or a mixed column, never twice in a row. */
const PLAIN_NAMES = ['mixed', 'second', 'warband']
const NEEDS: Partial<Record<string, Demand>> = { armored: 'armor', arcane: 'magic', air: 'air', skyswarm: 'air' }

/** Reworks a battle's waves in order, so that no demand jumps from a handful to a mass. Each wave keeps its strength.
 * The opening wave stands on the start card before the first tower does, so it may bring whatever the story asks for.
 * Side missions hand out towers picked for their enemies, and endless play tells the player of every company: outside
 * the campaign only the pace changes, never the mix it settles on. */
export function paceWaves(waves: WaveDef[], stage: number, campaign = true) {
  const seen: Record<Demand, number> = { air: 0, armor: 0, magic: 0, both: 0 }
  const debut: Partial<Record<Demand, number>> = {}
  const size = (w: WaveDef) => w.groups.reduce((n, g) => n + g.count, 0)
  const pairs = fuses(waves)
  waves.forEach((wave, i) => {
    if (campaign) hold(wave, 'air', WING, stage, pairs)
    for (const demand of DEMANDS) {
      const paced = i ? nextShare(seen[demand], i - (debut[demand] ?? i)) : 1
      const most = demand === 'air' && campaign ? Math.min(AIR_SHARE, paced) : paced
      // Stand-ins are seldom quite as strong as the units they replace. A wave that still misses by far goes round again.
      for (let round = 0; round < 3; round++) {
        const share = waveShares(wave, pairs)[demand]
        if (share <= most + (round ? .02 : 0)) break
        const fixed = wave.groups.reduce((t, g) => (FIXED.has(g.kind) && demandOf(g.kind, pairs) === demand ? t + squadThreat(g) : t), 0)
        const total = wave.groups.reduce((t, g) => (ENEMIES[g.kind].boss ? t : t + squadThreat(g)), 0)
        const loose = share * total - fixed
        if (loose > 0) hold(wave, demand, Math.max(0, most * total - fixed) / loose, stage, pairs)
      }
    }
    const shares = waveShares(wave, pairs)
    for (const d of DEMANDS) {
      seen[d] = Math.max(seen[d], shares[d])
      // A lone scout in a crowd teaches nobody anything.
      if (shares[d] >= .05) debut[d] ??= i
    }
    // The panel names a wave after what it brings most of. A few scouts do not make an air raid.
    const need = wave.theme && NEEDS[wave.theme]
    if (need && shares[need] < .3) wave.theme = PLAIN_NAMES.find(name => name !== waves[i - 1]?.theme && name !== waves[i + 1]?.theme)
    // In the campaign no two waves in a row bring the same number of enemies.
    if (campaign && i && size(wave) === size(waves[i - 1])) {
      const plain = wave.groups.filter(g => !ENEMIES[g.kind].boss && !FIXED.has(g.kind) && !demandOf(g.kind, pairs) && !ENEMIES[g.kind].heal && !g.drop)
      const most = plain.length ? plain.reduce((a, b) => (b.count > a.count ? b : a)) : null
      wave.groups = wave.groups.map(g => (g === most ? { ...g, count: g.count + 1 } : g))
    }
  })
}
