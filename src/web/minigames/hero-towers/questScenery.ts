import type { SceneStyle, Site } from './scenery'
import type { Biome, Text } from './types'

// Each expedition keeps its own terrain and seed. The seed also fixes build sites,
// hidden entrances and harvestable props, whose indices are used by replays.
type Expedition = Omit<Site, 'key' | 'story'> & { biome: Biome; seed: number; style: SceneStyle }

const expeditions: Record<string, Expedition> = {
  'apple-cart': {
    biome: 'meadow', seed: 6101, mood: 'golden', weather: ['leaves', 'birds'], vignettes: ['goats', 'woodcutter'],
    style: { features: ['massif'], fluid: 'water', road: 'gravel', street: 'planks', castle: 'keep',
      giants: ['mountain', 'worldtree'], look: { trees: [['appletree', 5], ['maple', 2]], props: [['haystack', 4]] } },
    plan(k) {
      const cart = k.landmark('cart', { center: true, scale: 1.45, room: 2.2, plaza: 'tilled' })
      k.field('pasture', { near: cart, w: 6, d: 4.5, sheep: 3 })
      k.field('orchard', { near: cart, w: 7, d: 5 })
      k.around(cart, [['appletree', 3], ['scarecrow', 1], ['haystack', 2]])
      k.roadside('signpost', 2)
    },
  },
  'owl-post': {
    biome: 'meadow', seed: 6102, mood: 'night', weather: ['fireflies', 'mist'], lamps: ['lamp', 6],
    style: { features: ['river'], fluid: 'mirror', road: 'planks', street: 'slate', castle: 'citadel',
      giants: ['wizardtower', 'worldtree'], look: { trees: [['pine', 4], ['bigoak', 1]], props: [['signpost', 4]] } },
    plan(k) {
      const post = k.landmark('belltower', { center: true, scale: 1.35, plaza: 'paving' })
      k.avenue(post, 'lamp', 3)
      k.around(post, [['house', 2], ['cart', 1], ['flag', 2]], { face: 'in' })
      k.landmark('nest', { plaza: 'moss' })
    },
  },
  'echo-bell': {
    biome: 'snow', seed: 6103, mood: 'morning', weather: ['aurora', 'sparkles'], vignettes: ['goats', 'rockspirits'],
    style: { features: ['river'], fluid: 'ice', road: 'rock', street: 'crystal', castle: 'keep',
      giants: ['crystalpeak', 'icepeak'], look: { props: [['crystal', 9], ['snowpine', 5]] } },
    plan(k) {
      const bell = k.landmark('belltower', { center: true, scale: 1.4, plaza: 'snow' })
      k.around(bell, [['camel', 3], ['tent', 1], ['campfire', 1]])
      k.roadGate('crystal', 2)
      k.falls('ice', k.rivers[0])
    },
  },
  'sand-tithe': {
    biome: 'desert', seed: 6104, mood: 'golden', weather: ['sand'], lamps: ['flag', 8],
    style: { features: ['wall'], fluid: 'water', road: 'flagstone', street: 'cobble', castle: 'greatgate',
      giants: ['colossus', 'mesa'], look: { props: [['hoodoo', 4], ['cactus', 5]] } },
    plan(k) {
      const inn = k.landmark('adobe', { room: 2.8, plaza: 'sand' })
      k.around(inn, [['stall', 2], ['cart', 1], ['camel', 3]])
      k.roadGate('obelisk', 1.35)
      k.shore(k.lake('quicksand', { r: [2, 4] }), [['dragonbones', 1], ['rock', 4]])
    },
  },
  'wax-seal': {
    biome: 'meadow', seed: 6105, mood: 'dusk', weather: ['fireflies', 'embers'], lamps: ['lamp', 5],
    style: { features: ['river', 'skyline'], fluid: 'water', road: 'cobble', street: 'slate', castle: 'citadel',
      giants: ['wizardtower', 'farcastle'], look: { groves: .5, props: [['cart', 3], ['stall', 4]] } },
    plan(k) {
      const shop = k.landmark('townhouse', { center: true, scale: 1.35, plaza: 'paving' })
      k.field('market', { near: shop, w: 6, d: 4 })
      k.around(shop, [['fountain', 1], ['rowhouse', 2], ['lamp', 4]], { face: 'in' })
    },
  },
  'reed-sluice': {
    biome: 'swamp', seed: 6106, mood: 'day', weather: ['rain', 'birds'], vignettes: ['frogs', 'herbalist'],
    style: { features: ['river', 'massif'], fluid: 'water', road: 'planks', street: 'cobble', castle: 'keep',
      giants: ['mountain', 'cavepillar'], look: { props: [['reeds', 15], ['palmhut', 2]] } },
    plan(k) {
      const stream = k.rivers[0] ?? k.river('water')
      const mill = (stream && k.watermill(stream)) || k.landmark('watermill', { shore: true })
      k.around(mill, [['logs', 3], ['cart', 1], ['reeds', 6]])
      k.piers(k.lake('water', { r: [2, 4] }), 1)
    },
  },
  'hearth-watch': {
    biome: 'snow', seed: 6107, mood: 'dusk', weather: ['snow', 'embers'], lamps: ['campfire', 12],
    style: { features: ['massif'], fluid: 'ice', road: 'planks', street: 'gravel', castle: 'keep',
      giants: ['mountain', 'cavepillar'], look: { trees: [['pine', 3], ['snowpine', 4]], props: [['stump', 7], ['logs', 4]] } },
    plan(k) {
      const fire = k.landmark('campfire', { scale: 1.6, room: 2.2, center: true, plaza: 'scorch' })
      k.around(fire, [['tent', 3], ['logs', 2], ['cart', 1]], { face: 'in' })
      k.rails(k.landmark('mine', { plaza: 'snow' }))
    },
  },
  'tide-pools': {
    biome: 'desert', seed: 6108, mood: 'morning', weather: ['mist', 'birds'], vignettes: ['monkeys', 'hunter'],
    style: { features: ['coast'], fluid: 'water', road: 'planks', street: 'sand', castle: 'keep',
      giants: ['turtleisle', 'mesa'], look: { trees: [['palm', 1]], props: [['coral', 12], ['palmhut', 2]] } },
    plan(k) {
      const pool = k.lake('water', { center: true, r: [2.5, 5] })
      k.landmark('lighthouse', { shore: true, near: pool, scale: 1.1 })
      k.boats(pool, 1)
      k.shore(pool, [['tent', 2], ['campfire', 1], ['coral', 7]])
      k.lake('water', { r: [1.8, 3] })
    },
  },
  'oil-barges': {
    biome: 'storm', seed: 6109, mood: 'golden', weather: ['birds', 'steam'], lamps: ['lamp', 9],
    style: { features: ['coast', 'river'], fluid: 'water', road: 'cobble', street: 'planks', castle: 'citadel',
      giants: ['galleon', 'farcastle'], look: { props: [['cart', 4], ['flag', 5]] } },
    plan(k) {
      const ship = k.landmark('shipwreck', { shore: true, plaza: 'sand', tilt: .18 })
      k.around(ship, [['stall', 2], ['logs', 2], ['cart', 1]])
      k.roadGate('lamp', 1.6)
      k.roadside('tent', 3)
    },
  },
  'mine-shift': {
    biome: 'crystal', seed: 6110, mood: 'night', weather: ['steam', 'sparkles'], lamps: ['lamp', 7],
    style: { features: ['massif', 'river'], fluid: 'gold', road: 'gravel', street: 'planks', castle: 'keep',
      giants: ['rockmount', 'cavepillar'], look: { props: [['crystal', 9], ['stalagmite', 6]] } },
    plan(k) {
      const lift = k.landmark('lift', { center: true, scale: 1.25, plaza: 'paving' })
      k.rails(lift)
      k.around(lift, [['cart', 2], ['logs', 3], ['crystal', 4]])
      k.landmark('mine', { near: lift, dist: 8 })
    },
  },
  'clay-stamps': {
    biome: 'volcano', seed: 6111, mood: 'morning', weather: ['steam', 'ash'], vignettes: ['prospector', 'rockspirits'],
    style: { features: ['wall'], fluid: 'sulfur', road: 'mud', street: 'flagstone', castle: 'citadel',
      giants: ['mesa', 'volcano'], look: { props: [['logs', 5], ['cart', 2]] } },
    plan(k) {
      const kiln = k.landmark('forge', { center: true, scale: 1.15, plaza: 'scorch' })
      k.around(kiln, [['adobe', 2], ['logs', 3], ['campfire', 2]])
      k.lake('sulfur', { near: kiln, r: [2, 4] })
      k.field('market', { w: 6, d: 4 })
    },
  },
  'ash-vigil': {
    biome: 'volcano', seed: 6112, mood: 'night', weather: ['embers', 'wisps'], lamps: ['spiritlamp', 7],
    style: { features: ['river'], fluid: 'lava', road: 'basalt', street: 'slate', castle: 'palace',
      giants: ['phoenixpeak', 'darkspire'], look: { props: [['grave', 6], ['lavarock', 8]] } },
    plan(k) {
      const shrine = k.landmark('shrine', { center: true, scale: 1.8, plaza: 'ash' })
      k.avenue(shrine, 'campfire', 3)
      k.around(shrine, [['statue', 2], ['pillar', 4]], { face: 'in' })
      k.stoneCircle('menhir', 2.6, 7, { plaza: 'scorch' })
    },
  },
  'quiet-roots': {
    biome: 'swamp', seed: 6113, mood: 'night', weather: ['fireflies', 'pollen'], vignettes: ['frogs', 'herbalist'],
    style: { features: [], fluid: 'swamp', road: 'mud', street: 'planks', castle: 'keep',
      giants: ['foxgiant', 'worldtree'], look: { trees: [['mushroom', 3], ['oak', 2]], props: [['hive', 3], ['mushroom', 9]] } },
    plan(k) {
      const tree = k.landmark('eldertree', { scale: 1.4, center: true, plaza: 'moss' })
      k.around(tree, [['mushhouse', 3], ['spiritlamp', 4]], { face: 'in' })
      k.shore(k.lake('swamp', { r: [2, 5] }), [['reeds', 5], ['mushroom', 6]])
    },
  },
  'mirror-lesson': {
    biome: 'crystal', seed: 6114, mood: 'dusk', weather: ['aurora', 'wisps'], lamps: ['spiritlamp', 8],
    style: { features: ['river'], fluid: 'mirror', road: 'crystal', street: 'slate', castle: 'palace',
      giants: ['crystalpeak', 'colossus'], look: { props: [['pillar', 8], ['crystal', 7]] } },
    plan(k) {
      const mirror = k.landmark('bigcrystal', { center: true, scale: 1.3, plaza: 'glow' })
      k.landmark('bigcrystal', { near: mirror, scale: 1.3, dist: 9, plaza: 'glow' })
      k.colonnade('pillar', 4, 1.6, { double: 2.4, near: mirror, patch: 'paving' })
      k.roadGate('spire', 1.15)
    },
  },
  'paper-cranes': {
    biome: 'shadow', seed: 6115, mood: 'golden', weather: ['leaves', 'birds'], lamps: ['spiritlamp', 6],
    style: { features: ['massif'], fluid: 'mirror', road: 'flagstone', street: 'planks', castle: 'keep',
      giants: ['foxgiant', 'mountain'], look: { trees: [['maple', 4], ['pine', 1]], props: [['maple', 6]] } },
    plan(k) {
      const shrine = k.landmark('shrine', { center: true, scale: 1.5, plaza: 'bloom' })
      k.avenue(shrine, 'maple', 3, 2.2)
      k.field('garden', { near: shrine })
      k.landmark('nest', { near: shrine, plaza: 'moss' })
      k.roadside('signpost', 3)
    },
  },
  'four-moorings': {
    biome: 'storm', seed: 6123, mood: 'dusk', weather: ['rain', 'mist'], lamps: ['lamp', 9],
    style: { features: ['coast'], fluid: 'water', road: 'planks', street: 'slate', castle: 'citadel',
      giants: ['kraken', 'icepeak'], look: { props: [['logs', 5], ['flag', 4]] } },
    plan(k) {
      const beacon = k.landmark('lighthouse', { shore: true, scale: 1.25, plaza: 'paving' })
      k.around(beacon, [['cart', 2], ['campfire', 1]])
      k.roadside('flag', 4)
      k.piers(k.lake('water', { bay: true }), 3)
    },
  },
  'seed-bank': {
    biome: 'swamp', seed: 6117, mood: 'morning', weather: ['pollen', 'sparkles'], vignettes: ['herbalist', 'frogs'],
    style: { features: ['river'], fluid: 'water', road: 'gravel', street: 'planks', castle: 'keep',
      giants: ['crystalpeak', 'worldtree'], look: { trees: [['oak', 3], ['maple', 1]], props: [['reeds', 9], ['stump', 3]] } },
    plan(k) {
      const tree = k.landmark('bigoak', { shore: true, scale: 1.35, plaza: 'bloom' })
      k.field('garden', { near: tree })
      k.around(tree, [['fountain', 1], ['mushroom', 5]])
      const pond = k.lake('water', { near: tree, r: [2.4, 4] })
      k.boats(pond, 1)
      k.shore(pond, [['reeds', 4]])
    },
  },
  'scale-forge': {
    biome: 'volcano', seed: 6118, mood: 'day', weather: ['embers', 'steam'], lamps: ['campfire', 10],
    style: { features: ['massif'], fluid: 'lava', road: 'basalt', street: 'cobble', castle: 'greatgate',
      giants: ['dragonmount', 'colossus'], look: { props: [['eggs', 7], ['lavarock', 6]] } },
    plan(k) {
      const forge = k.landmark('forge', { scale: 1.3, center: true, plaza: 'scorch' })
      k.around(forge, [['statue', 2], ['eggs', 4], ['cart', 1]])
      k.landmark('nest', { near: forge, plaza: 'ash' })
      k.lake('lava', { near: forge, r: [2, 4] })
    },
  },
  undelivered: {
    biome: 'shadow', seed: 6119, mood: 'night', weather: ['mist', 'wisps'], lamps: ['lamp', 4.5],
    style: { features: ['wall', 'skyline'], fluid: 'void', road: 'slate', street: 'cobble', castle: 'greatgate',
      giants: ['darkspire', 'farcastle'], look: { props: [['signpost', 3], ['deadtree', 5]] } },
    plan(k) {
      const office = k.landmark('ruin', { center: true, scale: 1.25, plaza: 'paving' })
      k.around(office, [['bookshelf', 3], ['cart', 1], ['lamp', 3]])
      k.avenue(office, 'spiritlamp', 3)
      k.field('graves', { near: office, w: 6, d: 4 })
    },
  },
  'ferry-bell': {
    biome: 'shadow', seed: 6120, mood: 'morning', weather: ['aurora', 'sparkles'], lamps: ['spiritlamp', 7],
    style: { features: ['coast'], fluid: 'mirror', road: 'planks', street: 'crystal', castle: 'palace',
      giants: ['galleon', 'darkspire'], look: { props: [['shrine', 3], ['flag', 4]] } },
    plan(k) {
      const bell = k.landmark('belltower', { shore: true, scale: 1.6, plaza: 'glow' })
      k.around(bell, [['spiritlamp', 7]], { r0: 2, r1: 3.8 })
      k.piers(k.lake('mirror', { bay: true }), 2)
      k.roadGate('statue', 1.25)
    },
  },
}

export function questScenery(id: string, story: Text) {
  const { biome, seed, style, ...site } = expeditions[id]
  return { biome, seed, style, site: { ...site, key: id, story } }
}
