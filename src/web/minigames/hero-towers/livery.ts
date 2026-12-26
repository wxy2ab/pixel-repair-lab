// The colours of a specialisation. A knight and a berserker come out of the same model, and a tint laid over all of it only makes
// both look muddy. So each specialisation re-dyes the cloth of its men and re-forges their metal, and paints the roof, the canopy or
// the fire of the tower itself, or three towers of one kind could not be told apart from above. Every upgrade of a barracks also
// makes its men a little bigger. This is only a look: health, reach and blows stay with the tables.
import type { TowerKind } from './types'

/** Colours of a model and what becomes of them. */
export type Dye = Record<string, string>
const BLUE = '#3375eb', NAVY = '#244fb3', STEEL = '#dbe3f0', IRON = '#9ea8c2'
const LEAF = '#33a85c', MOSS = '#217a4d', CREAM = '#f5f0db', BOW = '#cc8f47'
const BONE = '#f5edd1', SHADE = '#ccc2a8', SOCKET = '#382e42', RUST = '#e07533', WOOD = '#b8854d'
const COATS: Partial<Record<TowerKind, Record<string, Dye>>> = {
  barracks: {
    // White cloth and silver plate trimmed with gold, blood red and blackened iron, sky blue and polished steel.
    paladin: { [BLUE]: '#f6f2ea', [NAVY]: '#d29a2e', [STEEL]: '#f4f6fa', [IRON]: '#e0a838', '#f2f2f7': '#e0a838' },
    berserker: { [BLUE]: '#a9362c', [NAVY]: '#6d211d', [STEEL]: '#8d8790', [IRON]: '#57525e', '#f2f2f7': '#d8b98a' },
    guardian: { [BLUE]: '#9cc4ec', [NAVY]: '#4d6f9c', [STEEL]: '#f6f9fd', [IRON]: '#7f8ca6' },
  },
  elves: {
    warden: { [LEAF]: '#8a9a3e', [MOSS]: '#5d4a2a', [BOW]: '#e0b45a', [CREAM]: '#efe0b0' },
    shadowblade: { [LEAF]: '#6256ae', [MOSS]: '#2f2b5e', [CREAM]: '#d3ccf0', [BOW]: '#9a92c4' },
    druid: { [LEAF]: '#c08f3e', [MOSS]: '#7c5528', [CREAM]: '#f1e4bf' },
  },
  cavalry: {
    lancer: { [BLUE]: '#2c4f9e', '#f2f2f7': '#e0503c', [STEEL]: '#f2f6fc' },
    templar: { [BLUE]: '#f6f2ea', '#f2f2f7': '#c8342c', [STEEL]: '#f4f6fa', [IRON]: '#e0a838', '#c27a42': '#e6ddd0', '#85522e': '#b9ac98' },
    horsearcher: { [BLUE]: '#5f8f4a', '#f2f2f7': '#efe2b8', '#c27a42': '#6b4a34', '#85522e': '#4a3324' },
  },
  necro: {
    bonemage: { [BONE]: '#dfe9d6', [SHADE]: '#a9bfa4', [SOCKET]: '#2f6a55', [RUST]: '#5fae8a', [WOOD]: '#3f5f50' },
    bonegolem: { [BONE]: '#f3e6c0', [RUST]: '#a9793e' },
    raise: { [BONE]: '#d3c6e2', [SHADE]: '#a294ba', [SOCKET]: '#3a2456', [RUST]: '#8e74b6' },
  },
  outriders: {
    steppe: { [BLUE]: '#3f9a8c', '#db5c33': '#e8c25a' },
    firebow: { [BLUE]: '#b8432a', '#f7f2eb': '#3f3434', '#f5d699': '#9a5a3a', '#dbb375': '#6f3f28', '#db5c33': '#ffb347' },
    falconer: { [BLUE]: '#d9a83c', '#f5d699': '#efe9dc', '#dbb375': '#cfc6b4', '#6b4533': '#8f8678' },
  },
  ratnest: {
    blockbuster: { [BLUE]: '#c8402c', '#cc8042': '#8a4a2c' },
    plague: { [BLUE]: '#6b7a34', '#cc8042': '#8f9a5a', '#262630': '#3a4a24' },
    tide: { [BLUE]: '#c9a27a', '#cc8042': '#a3968a' },
  },
}
/** What of a tower is roof, cloth, leaf or fire, and what each specialisation makes of it, in the same order. */
const ROOFS: Partial<Record<TowerKind, { of: string[] } & Record<string, string[]>>> = {
  archer: { of: ['#386bc7'], marksman: ['#d39a2c'], ranger: ['#3c9a86'], venom: ['#8c9a30'] },
  barracks: { of: ['#b83d33', '#386bc7'], paladin: ['#e9dfc6', '#d29a2e'], berserker: ['#7e1f1c', '#3a3238'], guardian: ['#6f9fd6', '#e8eef6'] },
  mage: { of: ['#6b3da8', '#9e5cf2'], arcane: ['#7a3fc4', '#9e5cf2'], chrono: ['#2f86a8', '#5fd8f5'], shadow: ['#342b7c', '#6a54e8'] },
  cannon: { of: ['#ffc74d', '#737a8c'], siege: ['#c98b4a', '#7d5236'], gatling: ['#ffc24d', '#a3adbd'], cluster: ['#e2562a', '#7c3a30'] },
  binding: { of: ['#408540', '#8cff4d'], thorns: ['#5f7d34', '#a9cf5a'], chains: ['#5f6a7c', '#cfe0f2'], gravity: ['#4b3c86', '#a58cff'] },
  bomb: { of: ['#8c5c33', '#ffb840'], minefield: ['#8f8148', '#ffd36a'], concussion: ['#b8963a', '#fff0a0'], dynamite: ['#a83c28', '#ff8a4a'] },
  quake: { of: ['#ff6b17'], fissure: ['#ff9a3a'], aftershockSpec: ['#b08af0'] },
  fire: { of: ['#ff6b17', '#6b2412'], inferno: ['#ff4a12', '#8a1c10'], phoenix: ['#ffb52e', '#9a5a1c'], magma: ['#e0301a', '#4a1414'] },
  lightning: { of: ['#73e6ff', '#d97a40'], storm: ['#5fd0ff', '#4f86b8'], static: ['#ffe07a', '#c9962e'], thunderlord: ['#b9a0ff', '#7a5cb8'] },
  necro: { of: ['#52386b'], bonemage: ['#3f7558'], bonegolem: ['#8f7d56'], raise: ['#8a62b4'] },
  cavalry: { of: ['#4d5773', '#8f402e'], lancer: ['#2f55a8', '#d8493a'], templar: ['#e6dcc4', '#b8862e'], horsearcher: ['#4f7d3e', '#6b4a2e'] },
  ballista: { of: ['#ffc74d', '#737a8c'], breaker: ['#b8cadf', '#4f77a8'], repeater: ['#e0b05a', '#9a7440'], sniper: ['#d8493f', '#8f3a36'] },
  elves: { of: ['#52803d', '#408540', '#61ad47'], warden: ['#7f8f36', '#6a7a2c', '#a5ae4c'], shadowblade: ['#4b4288', '#3b3470', '#6a5eb0'], druid: ['#a8702c', '#8f5722', '#cf9440'] },
  elemental: { of: ['#d1e0ff'], pyro: ['#ff8a4a'], cryo: ['#8fdcff'], tempest: ['#c4b0ff'], geo: ['#d2a05a'], void: ['#a45cf0'] },
  rocket: { of: ['#ffc74d', '#737a8c'], doomsday: ['#e0402a', '#8a4238'], swarm: ['#f2a83a', '#8f7440'], seeker: ['#9fd0f5', '#4f7fae'] },
  balloon: { of: ['#b83d33', '#4d5773'], bombers: ['#d8502e', '#8f3f2e'], fleet: ['#3f8fd0', '#2f6a9a'], storm: ['#7a5cc4', '#544290'] },
  ratnest: { of: ['#ffc74d'], blockbuster: ['#d8502e'], plague: ['#8a9a3a'], tide: ['#c9a27a'] },
  outriders: { of: ['#3375eb'], steppe: ['#2f9a86'], firebow: ['#c8452a'], falconer: ['#d9a02e'] },
}
/** Name of the coat a tower's men wear, or nothing while it has not specialised. */
export function coatOf(kind?: TowerKind, spec?: string | null): string | undefined {
  return kind && spec && COATS[kind]?.[spec] ? `${kind}/${spec}` : undefined
}
/** Name of the paint a specialised tower wears, for its own model and for the airships of the balloon yard. */
export function roofOf(kind: TowerKind, spec?: string | null): string | undefined {
  return spec && ROOFS[kind]?.[spec] ? `${kind}/${spec}/roof` : undefined
}
const dyes = new Map<string, Map<number, number>>()
/** The dyes of a coat, from colour to colour. */
export function dyeOf(coat: string): Map<number, number> {
  let map = dyes.get(coat)
  if (!map) {
    const [kind, spec, roof] = coat.split('/') as [TowerKind, string, string?], hex = (c: string) => parseInt(c.slice(1), 16)
    const paint = ROOFS[kind], pairs = roof ? paint!.of.map((from, i) => [from, paint![spec][i]] as const) : Object.entries(COATS[kind]?.[spec] ?? {})
    dyes.set(coat, map = new Map(pairs.map(([from, to]) => [hex(from), hex(to)])))
  }
  return map
}
/** How large the men of a tower are drawn, from its first level to its specialisation. */
const GROWN = [1, 1.04, 1.08, 1.12, 1.18]
export const grownMen = (level: number, spec?: string | null) => GROWN[spec ? 4 : Math.max(0, Math.min(3, level - 1))]
