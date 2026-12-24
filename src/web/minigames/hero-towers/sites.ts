// The pictures levels are built around, grouped by the landscape they were first
// drawn for. Chapters (chapters.ts) pick one by key for each level and may change
// its light, weather and story to fit their theme. Every site names its landmark,
// the props that tell its story, the time of day and weather, and one line of
// story for the start card.
import type { Planner, Site } from './scenery'
import { tx, type Mood, type Tint, type VignetteKind, type Weather } from './types'

const ICE: Tint = [.75, 1.05, 1.3]

function site(key: string, mood: Mood, weather: Weather[], zh: string, en: string, plan: (k: Planner) => void,
  extra: { vignettes?: VignetteKind[]; groves?: number; lamps?: [string, number] } = {}): Site {
  return { key, mood, weather, story: tx(zh, en), plan, ...extra }
}

export const SITES: Site[] = [
  // ------------------------------------------------------------ Greenvale
  site('windmill-ford', 'morning', ['pollen'],
    '小河边的风车日夜转动，为全谷磨面。守住渡口，别让强盗踩坏麦田。',
    'The windmill by the ford grinds flour for the whole vale. Hold the crossing before raiders trample the wheat.',
    k => {
      k.river('water')
      const mill = k.landmark('windmill', { shore: true, room: 1.9 })
      k.field('wheat', { near: mill, w: 6.5, d: 4.2 })
      k.field('wheat', { near: mill, w: 5, d: 3.6 })
      k.around(mill, [['haystack', 3], ['cart', 1]])
    }, { vignettes: ['woodcutter', 'frogs', 'hunter'] }),
  site('orchard-lane', 'day', ['pollen'],
    '果农把最甜的苹果留到秋收节，哥布林却闻着果香来了。',
    'The farmers saved their sweetest apples for the harvest fair, and goblins have caught the scent.',
    k => {
      const farm = k.landmark('house', { room: 2 })
      k.field('orchard', { near: farm, w: 7.5, d: 5 })
      k.field('orchard', { near: farm, w: 6, d: 4.6 })
      k.around(farm, [['haystack', 2], ['cart', 1], ['logs', 1]])
    }, { vignettes: ['hunter', 'woodcutter', 'frogs'] }),
  site('stonebridge-post', 'day', ['pollen'],
    '老石桥是进谷的必经之路，哨兵在桥头扎营，彻夜守望。',
    'The old stone bridge is the only road into the vale; sentries camp at its head and keep watch all night.',
    k => {
      k.river('water', { bridge: true })
      const camp = k.landmark('campfire', { near: k.bridges[0], dist: 6, room: 3 })
      k.around(camp, [['tent', 3]], { face: 'in', r0: 1.7, r1: 2.8 })
      k.around(camp, [['logs', 1], ['flag', 2], ['cart', 1]], { r0: 1.8, r1: 3.4 })
    }, { lamps: ['lamp', 11], vignettes: ['hunter', 'woodcutter', 'frogs'] }),
  site('shepherd-slope', 'morning', ['pollen'],
    '羊群在坡上吃草，牧羊犬已经嗅到了狼群的气味。',
    'Sheep graze the slope, and the sheepdogs have caught the scent of wolves.',
    k => {
      const farm = k.landmark('house', { room: 2 })
      k.field('pasture', { near: farm, w: 8, d: 6, sheep: 5 })
      k.field('pasture', { near: farm, w: 6.5, d: 5, sheep: 3 })
      k.around(farm, [['haystack', 2], ['logs', 1]])
    }, { vignettes: ['hunter', 'woodcutter', 'frogs'] }),
  site('brookmill', 'day', ['pollen'],
    '溪水推着水车吱呀作响，磨坊主人指望你保住这季的收成。',
    'The brook turns the creaking wheel; the miller is counting on you to save this season\'s harvest.',
    k => {
      const brook = k.river('water', { half: 1.05 })
      const mill = (brook && k.watermill(brook)) || k.landmark('watermill', { shore: true, room: 2.2 })
      k.around(mill, [['house', 1], ['haystack', 2], ['logs', 1], ['cart', 1]], { r0: 3, r1: 6.5 })
      k.field('wheat', { near: mill, w: 5.5, d: 3.8 })
    }, { vignettes: ['frogs', 'woodcutter', 'hunter'] }),
  site('elder-oaks', 'golden', ['leaves'],
    '千年古橡守护着森林的心脏，林中每一棵树都记得古老的盟约。',
    'A thousand-year oak guards the forest\'s heart, and every tree here remembers the old pact.',
    k => {
      const tree = k.landmark('bigoak', { center: true, room: 2.6, plaza: 'moss' })
      k.around(tree, [['mushroom', 4, .8], ['menhir', 2], ['stump', 2]], { r0: 1.9, r1: 3.6 })
    }, { groves: 1.7, vignettes: ['woodcutter', 'hunter', 'frogs'] }),
  site('wheatfield-cross', 'golden', ['pollen'],
    '金色麦浪在十字路口翻滚，稻草人可吓不走这群强盗。',
    'Golden wheat rolls around the crossroads, and no scarecrow will frighten off these raiders.',
    k => {
      k.field('wheat', { w: 7, d: 4.6, scarecrow: true })
      k.field('wheat', { w: 6.2, d: 4.4, scarecrow: true })
      k.field('wheat', { w: 5.5, d: 4 })
      k.roadside('signpost', 2)
      const farm = k.landmark('house', { room: 1.9 })
      k.around(farm, [['haystack', 3], ['cart', 1]])
    }, { groves: .7, vignettes: ['hunter', 'woodcutter', 'frogs'] }),
  site('foxhill', 'golden', ['leaves'],
    '传说狐狸丘的立石会在黄昏低语，猎人说那是在提醒敌人将至。',
    'Legend says the standing stones of Foxhill whisper at dusk; the hunters say they warn of coming foes.',
    k => {
      const ring = k.stoneCircle('menhir', 3.2, 7)
      if (ring) k.scatter('bush', 5, ring, 6.5)
      k.outcrops(3)
    }, { vignettes: ['hunter', 'woodcutter', 'frogs'] }),
  site('lantern-lake', 'dusk', ['fireflies'],
    '黄昏时湖边的灯塔亮起，为晚归的渔船指路，今晚它也照亮你的战场。',
    'At dusk the lighthouse wakes to guide the fishing boats home; tonight it lights your battlefield too.',
    k => {
      const lake = k.lake('water', { r: [3.5, 7], center: true })
      k.landmark('lighthouse', { shore: true, room: 2, score: (_x, z) => lake && z < lake.z ? 1 : 0 })
      k.piers(lake, 2)
      k.boats(lake, 2)
    }, { vignettes: ['frogs', 'woodcutter', 'hunter'] }),
  site('greenvale-keep', 'day', ['pollen'],
    '王城的百姓都在城墙后祈祷，翠谷的最后一战就在城门前。',
    'The people of the keep pray behind its walls; the last battle for Greenvale is fought at its gate.',
    k => {
      const square = k.landmark('house', { room: 4.4, scale: 1.15, plaza: 'paving', plazaR: 1.5 })
      k.around(square, [['house', 4]], { face: 'in', r0: 2.8, r1: 4.4 })
      k.around(square, [['lamp', 3], ['haystack', 1], ['cart', 1]], { r0: 1.8, r1: 3.6 })
      k.field('wheat', { near: square, w: 5, d: 3.5 })
    }, { lamps: ['lamp', 10], vignettes: ['woodcutter', 'hunter', 'frogs'] }),

  // ---------------------------------------------------------------- Redsand
  site('camelbell-inn', 'morning', ['sand'],
    '驼队在驿站歇脚，驼铃声里混进了沙匪的口哨。',
    'The caravans rest at the inn, and bandit whistles mingle with the camel bells.',
    k => {
      const inn = k.landmark('adobe', { room: 3.4, plaza: 'sand' })
      k.around(inn, [['adobe', 1], ['stall', 1]], { face: 'in', r0: 2.4, r1: 4.4 })
      k.around(inn, [['camel', 3], ['palm', 3]], { r0: 2.2, r1: 5.2 })
    }, { lamps: ['lamp', 13], vignettes: ['goblins', 'hunter', 'woodcutter'] }),
  site('windcarved-pillars', 'day', ['sand'],
    '千年的风把岩石雕成石林，怪物藏在石柱的阴影里等待夜晚。',
    'A thousand years of wind carved these pillars; monsters wait in their shadows for nightfall.',
    k => {
      const c = k.landmark('hoodoo', { scale: 1.35, room: 2.2, plaza: null })
      k.around(c, [['hoodoo', 3, 1.1]], { r0: 2.2, r1: 4.6 })
      k.clusters('hoodoo', 4, 2, [.8, 1.15])
    }, { groves: .5, vignettes: ['goblins', 'hunter', 'woodcutter'] }),
  site('oasis-gate', 'day', ['sand'],
    '沙海中唯一的绿洲，谁占住这片水源，谁就能活下去。',
    'The only oasis in the sea of sand: whoever holds the water survives.',
    k => {
      const pool = k.lake('water', { r: [2.6, 4.6], center: true })
      k.shore(pool, [['palm', 6], ['tent', 2], ['camel', 2]])
      k.roadGate('obelisk', 1.1)
    }, { vignettes: ['goblins', 'hunter', 'woodcutter'] }),
  site('redsand-gorge', 'golden', ['sand'],
    '峡谷两侧赤岩高耸，回声会把敌人的脚步声放大十倍。',
    'Red cliffs tower over the gorge, and its echoes make every enemy footstep ten times louder.',
    k => {
      k.cliffs(11)
      const rock = k.landmark('hoodoo', { scale: 1.25, room: 1.8, plaza: null })
      k.around(rock, [['rock', 3, 1.1]], { r0: 1.4, r1: 3 })
      k.clusters('hoodoo', 2, 2)
    }, { groves: .5, vignettes: ['hunter', 'goblins', 'woodcutter'] }),
  site('sun-temple', 'day', ['sand'],
    '神殿的金色日轮每天第一个迎接朝阳，沙暴法老想夺走它的力量。',
    'The temple\'s golden sun disc greets each dawn first; the Sandstorm Pharaoh wants its power.',
    k => {
      const temple = k.landmark('temple', { center: true, room: 3.8, plaza: 'paving', plazaR: 1.4 })
      k.avenue(temple, 'obelisk', 2)
      k.around(temple, [['palm', 4]], { r0: 4.2, r1: 6.5 })
    }, { vignettes: ['goblins', 'hunter', 'woodcutter'] }),
  site('quicksand-road', 'golden', ['sand'],
    '古道两旁的流沙吞没过无数商队，只有石板路是安全的。',
    'The quicksand beside the old road has swallowed countless caravans; only the paving is safe.',
    k => {
      k.pools2('quicksand', 3, [1.8, 3.4])
      const ruin = k.landmark('ruin', { room: 2.2 })
      k.around(ruin, [['ruin', 1], ['pillar', 2], ['deadtree', 1]], { r0: 1.8, r1: 4 })
    }, { vignettes: ['goblins', 'hunter', 'woodcutter'] }),
  site('scorpion-bazaar', 'day', ['sand'],
    '集市上什么都买得到，连情报也不例外：沙匪今晚就要来抢劫。',
    'You can buy anything at the bazaar, even rumours: the bandits strike tonight.',
    k => {
      const market = k.field('market', { w: 7, d: 5.5 })
      k.around(market, [['adobe', 2], ['camel', 2], ['palm', 2]], { r0: 4.4, r1: 7 })
    }, { lamps: ['lamp', 12], vignettes: ['goblins', 'hunter', 'woodcutter'] }),
  site('sunken-obelisk', 'golden', ['sand'],
    '半截方尖碑斜插在沙丘里，碑文早已预言了今天的战斗。',
    'Half an obelisk juts from the dunes, and its glyphs foretold today\'s battle.',
    k => {
      const ob = k.landmark('obelisk', { scale: 1.8, tilt: .36, y: -.9, room: 2.2, plaza: 'sand', plazaR: 2 })
      if (ob) k.add('obelisk', ob.x + 2.2, ob.z + 1.2, { scale: 1.1, rot: ob.rot + 1.2, tilt: 1.45, y: .25, r: 1.4 })
      k.around(ob, [['ruin', 1], ['pillar', 2], ['rock', 2]], { r0: 3, r1: 5.5 })
    }, { vignettes: ['goblins', 'hunter', 'woodcutter'] }),
  site('blazing-fort', 'day', ['sand'],
    '烈日下的旧要塞只剩断墙，你要在废墟里重建防线。',
    'Only broken walls remain of the old fort under the blazing sun; rebuild the line among the ruins.',
    k => {
      const fort = k.landmark('ruin', { scale: 1.15, room: 4, plaza: 'sand', plazaR: 1.6 })
      k.around(fort, [['ruin', 3, 1.05]], { face: 'in', r0: 2.6, r1: 3.9 })
      k.around(fort, [['tent', 2], ['campfire', 1], ['flag', 2]], { r0: .6, r1: 2.4 })
    }, { vignettes: ['goblins', 'hunter', 'woodcutter'] }),
  site('pharaoh-tomb', 'dusk', ['sand'],
    '陵墓的大门在千年后打开，沙暴法老带着他的军团醒来了。',
    'After a thousand years the tomb door opens, and the Sandstorm Pharaoh wakes with his legion.',
    k => {
      const tomb = k.landmark('pyramid', { center: true, room: 4, plaza: 'paving', plazaR: .8 })
      k.avenue(tomb, 'obelisk', 2, 1.9)
      k.around(tomb, [['palm', 2], ['ruin', 1]], { r0: 4.6, r1: 7 })
    }, { vignettes: ['goblins', 'hunter', 'woodcutter'] }),

  // ---------------------------------------------------------------- Frostpeak
  site('cedar-camp', 'morning', ['snow'],
    '猎人们在雪松林里围着篝火取暖，火光引来了饥饿的狼群。',
    'Hunters warm themselves by the fire among the cedars, and its glow has drawn the hungry wolves.',
    k => {
      const fire = k.landmark('campfire', { room: 3.2 })
      k.around(fire, [['tent', 3]], { face: 'in', r0: 1.8, r1: 2.9 })
      k.around(fire, [['logs', 2], ['cart', 1]], { r0: 2, r1: 3.6 })
    }, { groves: 1.5, vignettes: ['hunter', 'penguins', 'woodcutter'] }),
  site('icefall-walk', 'day', ['snow'],
    '冻住的瀑布像一面冰墙，栈道沿着冰面蜿蜒。',
    'The frozen falls stand like a wall of ice, and the walkway winds along its face.',
    k => {
      k.falls('ice')
      k.cliffs(4)
    }, { vignettes: ['penguins', 'hunter', 'woodcutter'] }),
  site('whitewolf-pass', 'day', ['snow'],
    '两侧绝壁夹住隘口，白狼的嚎叫在山谷里回荡。',
    'Sheer cliffs pinch the pass, and white wolves howl through the valley.',
    k => {
      k.cliffs(12)
      k.roadside('signpost', 1)
      const camp = k.landmark('tent', { room: 2.2 })
      k.around(camp, [['campfire', 1], ['logs', 1]], { r0: 1.4, r1: 2.4 })
    }, { groves: .8, vignettes: ['hunter', 'penguins', 'woodcutter'] }),
  site('rimecrystal-mine', 'dusk', ['snow'],
    '矿工挖出闪着寒光的霜晶，也惊醒了沉睡在矿底的东西。',
    'The miners dug out glittering rimecrystal, and woke something sleeping at the bottom.',
    k => {
      const mine = k.landmark('mine', { room: 2.6 })
      k.rails(mine)
      k.around(mine, [['crystal', 4, 1.1], ['lamp', 1]], { r0: 2.2, r1: 4.4 })
      k.clusters('crystal', 3, 3)
    }, { lamps: ['lamp', 13], vignettes: ['goblins', 'penguins', 'hunter'] }),
  site('ravenwatch', 'golden', ['snow', 'birds'],
    '废弃的哨塔只剩寒鸦栖息，它们的叫声预告着敌人的到来。',
    'Only ravens roost in the abandoned watchtower now, and their cries announce the enemy.',
    k => {
      const tower = k.landmark('ruin', { scale: 1.3, room: 2.4 })
      k.around(tower, [['ruin', 1], ['deadtree', 3], ['rock', 2]], { r0: 1.8, r1: 4.2 })
    }, { vignettes: ['hunter', 'penguins', 'woodcutter'] }),
  site('aurora-flats', 'night', ['aurora', 'snow'],
    '极光在夜空中舞动，古人立下的石阵为迷途的旅人指路。',
    'Auroras dance overhead, and the ancients\' stone ring guides lost travellers.',
    k => {
      k.stoneCircle('menhir', 3.4, 8, { tint: ICE, center: true })
    }, { groves: .8, vignettes: ['penguins', 'hunter', 'woodcutter'] }),
  site('frozen-ferry', 'day', ['snow'],
    '湖面冻得结结实实，渡船被冰封在码头，企鹅在冰洞边捕鱼。',
    'The lake has frozen solid, the ferry is locked in the ice, and penguins fish at the holes.',
    k => {
      const lake = k.lake('ice', { r: [3.5, 7], center: true })
      k.piers(lake, 1)
      k.boats(lake, 1)
      const camp = k.landmark('tent', { shore: true, room: 2 })
      k.around(camp, [['campfire', 1], ['logs', 1]], { r0: 1.4, r1: 2.6 })
    }, { vignettes: ['penguins', 'hunter', 'woodcutter'] }),
  site('avalanche-ridge', 'day', ['snow'],
    '山脊上的积雪摇摇欲坠，一声巨响就可能引发雪崩。',
    'Snow hangs heavy on the ridge; one loud crash could bring the avalanche down.',
    k => {
      k.cliffs(10, 'crag', [1.15, 1.6])
      k.clusters('rock', 5, 3, [.9, 1.4])
    }, { vignettes: ['penguins', 'hunter', 'woodcutter'] }),
  site('frostforge-hold', 'dusk', ['snow'],
    '矮人在冰原上点燃永不熄灭的锻炉，为王国打造兵器。',
    'Dwarves keep an undying forge burning on the ice, smithing weapons for the realm.',
    k => {
      const forge = k.landmark('forge', { room: 2.8, plaza: 'paving' })
      k.around(forge, [['ruin', 2], ['logs', 1], ['cart', 1]], { r0: 3, r1: 5.5 })
    }, { lamps: ['lamp', 12], vignettes: ['penguins', 'hunter', 'woodcutter'] }),
  // ---------------------------------------------------------------- Mistmire
  site('reed-shallows', 'morning', ['mist'],
    '晨雾笼罩着芦苇浅滩，青蛙的合唱突然停了。',
    'Morning mist cloaks the reed shallows, and the frogs\' chorus suddenly falls silent.',
    k => {
      const bay = k.lake('swamp', { bay: true, r: [5, 10] })
      k.pools2('swamp', 2, [1.5, 2.6])
      k.boats(bay, 2)
      k.piers(bay, 1)
    }, { vignettes: ['frogs', 'hunter', 'goblins'] }),
  site('firefly-wood', 'night', ['fireflies'],
    '萤火虫点亮了林间小路，跟着它们就能找到最好的伏击点。',
    'Fireflies light the woodland paths; follow them to the best ambush spots.',
    k => {
      const ring = k.landmark('mushroom', { scale: 2.4, room: 2.4, plaza: 'moss' })
      k.around(ring, [['mushroom', 6, 1.1]], { r0: 1.4, r1: 3.4 })
      k.clusters('mushroom', 4, 4, [.9, 1.5])
    }, { groves: 1.8, vignettes: ['frogs', 'hunter', 'goblins'] }),
  site('rotplank-pier', 'dusk', ['mist'],
    '腐朽的栈桥伸进沼泽深处，踩上去会发出可怕的嘎吱声。',
    'Rotting piers reach deep into the marsh, creaking terribly underfoot.',
    k => {
      const lake = k.lake('swamp', { r: [4, 8], center: true })
      k.piers(lake, 3)
      k.boats(lake, 2)
      k.landmark('house', { shore: true, room: 1.8 })
    }, { lamps: ['lamp', 12], vignettes: ['frogs', 'goblins', 'hunter'] }),
  site('witch-hut', 'dusk', ['mist', 'fireflies'],
    '沼泽女巫的坩埚咕嘟冒泡，她答应为守卫者熬一锅好运药水。',
    'The bog witch\'s cauldron bubbles away; she has promised the defenders a potion of good luck.',
    k => {
      k.lake('swamp', { r: [2.2, 3.6] })
      const hut = k.landmark('witchhut', { shore: true, room: 2.6, plaza: 'moss' })
      k.around(hut, [['mushroom', 4], ['deadtree', 2], ['spiritlamp', 1]], { r0: 2.2, r1: 4.6 })
    }, { vignettes: ['frogs', 'goblins', 'hunter'] }),
  site('fogpit-hollow', 'day', ['mist', 'steam'],
    '洼地里的毒池冒着绿雾，千万别让英雄掉进去。',
    'Toxic pools steam green in the hollow; keep your hero well clear.',
    k => {
      k.pools2('toxic', 4, [1.4, 2.6])
      k.clusters('deadtree', 3, 3, [.9, 1.2])
    }, { vignettes: ['frogs', 'goblins', 'hunter'] }),
  site('mushroom-village', 'golden', ['fireflies'],
    '蘑菇村的小精灵住在巨大的蘑菇里，他们请你保护家园。',
    'The sprites of Mushroom Village live in giant toadstools and beg you to protect their homes.',
    k => {
      const village = k.landmark('mushhouse', { room: 4.2, plaza: 'moss', plazaR: 1.6 })
      k.around(village, [['mushhouse', 3]], { face: 'in', r0: 2.6, r1: 4.2 })
      k.around(village, [['mushroom', 5, 1.6], ['lamp', 2]], { r0: 1.6, r1: 4.8 })
    }, { lamps: ['lamp', 12], vignettes: ['frogs', 'goblins', 'hunter'] }),
  site('wreck-bay', 'dusk', ['mist'],
    '一艘海盗船搁浅在湾里，船舱里的宝藏引来了贪婪的怪物。',
    'A pirate ship ran aground in the bay, and the treasure in its hold draws greedy monsters.',
    k => {
      const bay = k.lake('swamp', { bay: true, r: [6, 11] })
      if (!k.inWater(bay, 'shipwreck')) k.landmark('shipwreck', { y: -.25, room: 2.6 })
      k.boats(bay, 1)
      k.piers(bay, 1)
    }, { vignettes: ['frogs', 'goblins', 'hunter'] }),
  site('elder-heart', 'night', ['fireflies'],
    '古树的心脏发出幽幽绿光，那是整片沼泽的生命之源。',
    'The elder tree\'s heart glows softly green: the source of life for the whole marsh.',
    k => {
      const tree = k.landmark('eldertree', { center: true, room: 2.6, plaza: 'moss' })
      k.around(tree, [['mushroom', 6, 1]], { r0: 2.2, r1: 4.2 })
    }, { groves: 1.6, vignettes: ['frogs', 'hunter', 'goblins'] }),
  site('gator-crossing', 'day', ['mist'],
    '河里的鳄鱼比敌人还可怕，好在它们只吃从桥上掉下去的家伙。',
    'The gators in the river are scarier than the enemy, but they only eat whoever falls off the bridge.',
    k => {
      const river = k.river('swamp', { bridge: true })
      if (river) k.landmark('house', { near: k.bridges[0], dist: 6, room: 1.8 })
      else k.lake('swamp', { r: [3, 6], center: true })
    }, { vignettes: ['frogs', 'hunter', 'goblins'] }),
  site('hydra-lair', 'night', ['mist'],
    '九头蛇在巢穴里守着它的蛋，惊扰它的人从来没有回来过。',
    'The hydra guards its eggs in the lair; no one who disturbed it has ever returned.',
    k => {
      k.pools2('swamp', 2, [1.8, 3])
      const nest = k.landmark('nest', { room: 2.6 })
      k.around(nest, [['deadtree', 3], ['rock', 2]], { r0: 2.6, r1: 4.8 })
    }, { vignettes: ['frogs', 'goblins', 'hunter'] }),

  // ---------------------------------------------------------------- Emberforge
  site('cinder-trail', 'golden', ['embers', 'ash'],
    '上一次喷发烧光了树林，焦黑的树干间还飘着火星。',
    'The last eruption burned the forest down, and sparks still drift between the charred trunks.',
    k => {
      const crater = k.landmark('lavarock', { scale: 1.7, room: 2, plaza: 'scorch' })
      k.around(crater, [['lavarock', 3]], { r0: 1.4, r1: 3 })
      k.patches2('ash', 4, [2.5, 4.5])
      k.clusters('deadtree', 4, 4, [.9, 1.3])
    }, { vignettes: ['goblins', 'woodcutter', 'hunter'] }),
  site('lava-bridge', 'dusk', ['embers'],
    '熔岩河上只有一座石桥，每个敌人都得从你的炮口下经过。',
    'Only one stone bridge spans the lava river, and every enemy must cross under your guns.',
    k => {
      if (!k.river('lava', { half: 1.1, bridge: true })) k.pools2('lava', 2, [2, 3.5])
      k.clusters('lavarock', 3, 3)
    }, { vignettes: ['goblins', 'woodcutter', 'hunter'] }),
  site('sulfur-springs', 'day', ['steam'],
    '硫磺泉冒着黄色蒸汽，矮人说泡一泡能治百病。',
    'The sulfur springs puff yellow steam; the dwarves swear a soak cures everything.',
    k => {
      const springs = k.pools2('sulfur', 4, [1.4, 2.6])
      for (const s of springs.slice(0, 2)) k.shore(s, [['rock', 2]])
    }, { vignettes: ['goblins', 'woodcutter', 'hunter'] }),
  site('obsidian-mine', 'dusk', ['embers'],
    '黑曜石锋利如刀，矿坑深处传来不祥的敲击声。',
    'Obsidian is sharp as a blade, and ominous knocking echoes from deep in the mine.',
    k => {
      const mine = k.landmark('mine', { room: 2.6 })
      k.rails(mine)
      k.around(mine, [['crystal', 4, 1.1]], { r0: 2.2, r1: 4.4 })
      k.clusters('crystal', 3, 3)
    }, { lamps: ['lamp', 13], vignettes: ['goblins', 'woodcutter', 'hunter'] }),
  site('forge-gate', 'dusk', ['embers'],
    '熔炉山的大门由矮人锻造，门后燃着王国最旺的炉火。',
    'Dwarves forged the gate of Emberforge, and behind it burns the hottest fire in the realm.',
    k => {
      const forge = k.landmark('forge', { room: 2.8, plaza: 'paving' })
      k.around(forge, [['ruin', 2], ['logs', 1]], { r0: 3, r1: 5.5 })
      k.roadGate('pillar', 1.5)
    }, { lamps: ['lamp', 11], vignettes: ['goblins', 'woodcutter', 'hunter'] }),
  site('caldera-rim', 'night', ['embers', 'ash'],
    '火山口的岩浆随时可能溢出，熔岩暴君就在火光中等你。',
    'Magma could spill over the caldera at any moment; the Magma Tyrant waits in the glow.',
    k => {
      k.backdrop('volcano', [1.8, 2.2])
      k.pools2('lava', 2, [1.6, 3])
      k.clusters('lavarock', 4, 3)
    }, { vignettes: ['goblins', 'woodcutter', 'hunter'] }),
  site('ashen-town', 'dusk', ['ash'],
    '小镇被火山灰掩埋，幸存者躲在仅存的屋子里等待救援。',
    'Volcanic ash buried the town; survivors hide in the last standing houses, waiting for rescue.',
    k => {
      const town = k.landmark('house', { room: 4, plaza: 'ash', plazaR: 1.6 })
      k.around(town, [['house', 2], ['ruin', 2]], { face: 'in', r0: 2.6, r1: 4 })
      k.patches2('ash', 3, [2.5, 4])
    }, { vignettes: ['goblins', 'woodcutter', 'hunter'] }),
  site('molten-river', 'night', ['embers'],
    '河里流淌的是熔化的黄金，贪婪的怪物前仆后继。',
    'Molten gold flows in this river, and greedy monsters keep coming for it.',
    k => {
      if (!k.river('gold', { half: 1.1 })) k.pools2('gold', 2, [2, 3.5])
      k.clusters('lavarock', 3, 3)
    }, { vignettes: ['goblins', 'woodcutter', 'hunter'] }),
  site('dragonbone-ridge', 'golden', ['ash'],
    '远古巨龙的骸骨横卧在山岭上，传说它的灵魂仍在守护此地。',
    'An ancient dragon\'s bones lie across the ridge; legend says its spirit still guards this place.',
    k => {
      const bones = k.landmark('dragonbones', { center: true, room: 3, plaza: 'ash' })
      k.around(bones, [['lavarock', 3], ['deadtree', 2]], { r0: 3.2, r1: 5.5 })
    }, { vignettes: ['goblins', 'woodcutter', 'hunter'] }),
  site('tyrant-furnace', 'night', ['embers', 'ash'],
    '熔岩暴君的熔炉吞噬着大地，熄灭它，熔炉山才能重获平静。',
    'The Tyrant\'s furnace devours the land; put it out and Emberforge will know peace again.',
    k => {
      k.backdrop('volcano', [1.6, 1.9])
      const furnace = k.landmark('forge', { scale: 1.25, room: 3, plaza: 'scorch' })
      k.pools2('lava', 2, [1.5, 2.6], { near: furnace, dist: 6 })
    }, { vignettes: ['goblins', 'woodcutter', 'hunter'] }),

  // ---------------------------------------------------------------- Shadowkeep
  site('dusk-cemetery', 'dusk', ['wisps'],
    '黄昏的墓园里，墓碑开始轻轻颤动：亡者正在苏醒。',
    'At dusk the gravestones begin to tremble: the dead are waking.',
    k => {
      const yard = k.field('graves', { w: 7.5, d: 5.5 })
      k.around(yard, [['statue', 1], ['deadtree', 3]], { r0: yard ? yard.r + .4 : 4, r1: yard ? yard.r + 3 : 7 })
    }, { lamps: ['spiritlamp', 12], vignettes: ['goblins', 'frogs', 'hunter'] }),
  site('phantom-arcade', 'night', ['wisps'],
    '幽灵在长长的拱廊里游荡，每一道拱门里都困着一个被诅咒的灵魂。',
    'Ghosts drift along the endless arcade; every arch holds a cursed soul.',
    k => {
      const walk = k.colonnade('arch', 5, 3)
      k.around(walk, [['spiritlamp', 2], ['statue', 1]], { r0: walk ? walk.r - 1 : 3, r1: walk ? walk.r + 2 : 6 })
    }, { vignettes: ['goblins', 'frogs', 'hunter'] }),
  site('broken-gate', 'dusk', ['wisps'],
    '暗影城的外门已被攻破，碎石间还留着上一场战斗的痕迹。',
    'Shadowkeep\'s outer gate has fallen; the rubble still bears the scars of the last battle.',
    k => {
      k.roadGate('pillar', 1.7)
      const ruin = k.landmark('ruin', { room: 2.4 })
      k.around(ruin, [['ruin', 2], ['statue', 1], ['rock', 2]], { r0: 2, r1: 4.6 })
    }, { lamps: ['spiritlamp', 13], vignettes: ['goblins', 'frogs', 'hunter'] }),
  site('darkmoon-plaza', 'night', ['wisps'],
    '暗月高悬在广场上空，雕像的眼睛仿佛一直在注视着你。',
    'The dark moon hangs above the plaza, and the statue\'s eyes seem to follow you.',
    k => {
      const statue = k.landmark('statue', { scale: 1.3, center: true, room: 3.4, plaza: 'paving', plazaR: 1 })
      k.around(statue, [['spiritlamp', 4]], { r0: 2.4, r1: 3.2 })
    }, { vignettes: ['goblins', 'frogs', 'hunter'] }),
  site('bloodthorn-garden', 'dusk', ['wisps'],
    '血棘玫瑰只在暗影中盛开，它们的刺能刺穿铠甲。',
    'Bloodthorn roses bloom only in shadow, and their thorns pierce armour.',
    k => {
      const garden = k.field('garden', { w: 7, d: 5 })
      k.around(garden, [['statue', 1], ['arch', 1]], { r0: garden ? garden.r + .4 : 4, r1: garden ? garden.r + 3 : 7, face: 'in' })
    }, { vignettes: ['goblins', 'frogs', 'hunter'] }),
  site('void-library', 'night', ['sparkles', 'wisps'],
    '图书馆的书架悬在虚空边缘，禁书正在低声念诵咒语。',
    'The library\'s shelves hover at the edge of the void, and the forbidden books whisper spells.',
    k => {
      const hall = k.field('library', { w: 7.5, d: 5.5 })
      k.around(hall, [['ruin', 2], ['spiritlamp', 2]], { r0: hall ? hall.r + .3 : 4, r1: hall ? hall.r + 2.6 : 7, face: 'in' })
      k.lake('void', { r: [1.6, 2.8], near: hall, dist: 7 })
    }, { vignettes: ['goblins', 'frogs', 'hunter'] }),
  site('spire-bridge', 'night', ['wisps'],
    '深渊两岸耸立着黑色尖塔，唯一的通路是一座摇摇欲坠的石桥。',
    'Black spires rise on both sides of the abyss; the only way across is a crumbling bridge.',
    k => {
      const chasm = k.river('void', { half: 1.25, bridge: true })
      if (!chasm) k.lake('void', { r: [3, 5], center: true })
      k.landmark('spire', { shore: true, room: 1.4 })
      k.landmark('spire', { shore: true, room: 1.4, scale: .85 })
    }, { vignettes: ['goblins', 'frogs', 'hunter'] }),
  site('evernight-hall', 'night', ['wisps'],
    '永夜大厅从未见过阳光，永夜女王的低语在石柱间回荡。',
    'Evernight Hall has never seen the sun; the Evernight Queen\'s whispers drift between its pillars.',
    k => {
      const hall = k.colonnade('pillar', 5, 2.2, { double: 3.4 })
      k.around(hall, [['statue', 2], ['spiritlamp', 2]], { r0: hall ? hall.r - .5 : 3, r1: hall ? hall.r + 2 : 6, face: 'in' })
    }, { vignettes: ['goblins', 'frogs', 'hunter'] }),
  site('black-dragon-nest', 'night', ['embers'],
    '黑龙的巢穴堆满了骸骨，巢里的龙蛋随时可能孵化。',
    'The black dragon\'s nest is heaped with bones, and its eggs could hatch at any moment.',
    k => {
      const nest = k.landmark('nest', { room: 2.6, plaza: 'scorch' })
      k.around(nest, [['spire', 2, .8], ['deadtree', 2]], { r0: 3.2, r1: 5.6 })
    }, { vignettes: ['goblins', 'frogs', 'hunter'] }),
  site('throne-of-shadows', 'night', ['wisps'],
    '暗影巨龙盘踞在王座之上，这里是暗影城最后的堡垒。',
    'The Shadow Dragon coils above the throne: the last bastion of Shadowkeep.',
    k => {
      const throne = k.landmark('throne', { center: true, room: 3.2, plaza: 'paving', plazaR: 1.2 })
      k.avenue(throne, 'spiritlamp', 2, 1.6)
      k.around(throne, [['spire', 2, .9], ['statue', 2]], { r0: 3.6, r1: 6 })
    }, { vignettes: ['goblins', 'frogs', 'hunter'] }),

  // ---------------------------------------------------------------- Crystal Hollows
  site('glowstone-mouth', 'dusk', ['sparkles'],
    '洞口的萤石发出柔光，照亮了通往地底的路。',
    'Glowstones at the cave mouth shed a soft light on the road underground.',
    k => {
      const rock = k.landmark('crag', { scale: 1.3, room: 2.4, plaza: 'glow' })
      k.around(rock, [['crystal', 5, 1.1], ['mushroom', 3]], { r0: 1.8, r1: 4 })
      k.clusters('crystal', 3, 3)
    }, { vignettes: ['goblins', 'frogs', 'woodcutter'] }),
  site('amethyst-tunnels', 'dusk', ['sparkles'],
    '哥布林矿工在紫晶矿道里叮叮当当，他们挖得太深了。',
    'Goblin miners clink away in the amethyst tunnels; they have dug too deep.',
    k => {
      const mine = k.landmark('mine', { room: 2.6 })
      k.rails(mine)
      k.around(mine, [['crystal', 4, 1.1], ['cart', 1], ['lamp', 1]], { r0: 2.2, r1: 4.4 })
    }, { lamps: ['lamp', 13], vignettes: ['goblins', 'frogs', 'woodcutter'] }),
  site('echo-gallery', 'night', ['sparkles'],
    '长廊里的每一声脚步都会回响三次，敌人无法悄悄靠近。',
    'Every footstep echoes three times in the gallery; no enemy sneaks up unheard.',
    k => {
      const hall = k.field('gallery', { w: 9, d: 4.5 })
      k.around(hall, [['crystal', 3]], { r0: hall ? hall.r : 4, r1: hall ? hall.r + 2.4 : 7 })
      k.clusters('stalagmite', 3, 2)
    }, { vignettes: ['goblins', 'frogs', 'woodcutter'] }),
  site('goblin-camp', 'dusk', ['sparkles'],
    '哥布林在营地里分赃，偷来的晶石堆得像小山一样高。',
    'Goblins divide their loot in camp, their stolen crystals piled high as a hill.',
    k => {
      const fire = k.landmark('campfire', { room: 3.4 })
      k.around(fire, [['tent', 3]], { face: 'in', r0: 1.8, r1: 3 })
      k.around(fire, [['crystal', 3, 1.2], ['cart', 1]], { r0: 2.4, r1: 4 })
    }, { vignettes: ['goblins', 'frogs', 'woodcutter'] }),
  site('mirror-lake', 'night', ['sparkles'],
    '镜湖平得像一面镜子，倒映着头顶的晶石穹顶。',
    'Mirror Lake lies flat as glass, reflecting the crystal dome overhead.',
    k => {
      const lake = k.lake('mirror', { r: [3.5, 7], center: true })
      k.shore(lake, [['crystal', 6, 1.2]])
      k.boats(lake, 1)
    }, { vignettes: ['frogs', 'goblins', 'woodcutter'] }),
  site('prism-bridge', 'night', ['sparkles'],
    '晶石桥把光折成七彩，桥下是看不见底的深渊。',
    'The crystal bridge splits light into rainbows; below it, the abyss has no bottom.',
    k => {
      const chasm = k.river('void', { half: 1.25, bridge: true })
      if (!chasm) k.lake('void', { r: [3, 5], center: true })
      k.landmark('bigcrystal', { shore: true, scale: .8, room: 1.4 })
      k.clusters('crystal', 3, 3)
    }, { vignettes: ['goblins', 'frogs', 'woodcutter'] }),
  site('abyss-lift', 'dusk', ['sparkles'],
    '升降梯通往晶石深谷的最深处，铁链的吱嘎声从未停过。',
    'The lift descends to the deepest hollow, its chains creaking without end.',
    k => {
      const lift = k.landmark('lift', { room: 2.6, plaza: 'paving' })
      k.around(lift, [['cart', 2], ['lamp', 2], ['crystal', 2]], { r0: 2.4, r1: 4.6 })
    }, { lamps: ['lamp', 12], vignettes: ['goblins', 'frogs', 'woodcutter'] }),
  site('crystal-thicket', 'night', ['sparkles'],
    '晶簇像树木一样生长，在黑暗中闪烁着紫色和青色的光。',
    'Crystals grow here like trees, shimmering violet and cyan in the dark.',
    k => {
      const heart = k.landmark('bigcrystal', { center: true, room: 2.2, plaza: 'glow' })
      k.around(heart, [['crystal', 5, 1.2]], { r0: 1.8, r1: 3.6 })
      k.clusters('crystal', 5, 4, [.9, 1.4])
    }, { groves: 1.4, vignettes: ['goblins', 'frogs', 'woodcutter'] }),
  site('heart-of-mine', 'night', ['sparkles'],
    '矿脉之心跳动着纯净的能量，晶核巨像想把它据为己有。',
    'The Heart of the Mine pulses with pure energy, and the Prism Colossus wants it for itself.',
    k => {
      const heart = k.landmark('bigcrystal', { scale: 1.35, center: true, room: 2.6, plaza: 'glow', plazaR: 1.4 })
      k.around(heart, [['crystal', 7, 1.1]], { r0: 2.4, r1: 3.4, face: 'out' })
      k.around(heart, [['cart', 1], ['lamp', 2]], { r0: 3.6, r1: 5.4 })
    }, { vignettes: ['goblins', 'frogs', 'woodcutter'] }),
  // ---------------------------------------------------------------- Stormcrest
  site('spruce-pass', 'morning', ['mist'],
    '云杉林覆盖着山口，暴风雨来临前的空气格外安静。',
    'Spruce forest blankets the pass, and the air is strangely still before the storm.',
    k => {
      k.cliffs(6)
      k.roadside('signpost', 1)
      const camp = k.landmark('tent', { room: 2.2 })
      k.around(camp, [['campfire', 1], ['logs', 1]], { r0: 1.4, r1: 2.6 })
    }, { groves: 1.6, vignettes: ['hunter', 'woodcutter', 'penguins'] }),
  site('penguin-cove', 'day', ['birds'],
    '企鹅在湾里嬉戏，它们还不知道暴风雨就要来了。',
    'Penguins frolic in the cove, unaware that the storm is coming.',
    k => {
      const cove = k.lake('water', { bay: true, r: [5, 10] })
      k.shore(cove, [['rock', 5, 1.2]])
      k.piers(cove, 1)
    }, { vignettes: ['penguins', 'hunter', 'woodcutter'] }),
  site('galeway', 'day', ['rain', 'leaves'],
    '狂风呼啸着穿过栈道，连飞行的敌人都被吹得东倒西歪。',
    'Gales howl along the walkway, tossing even the flying enemies around.',
    k => {
      k.cliffs(9)
      const post = k.landmark('flag', { scale: 1.6, room: 1.6 })
      k.around(post, [['flag', 2, 1.3], ['logs', 1]], { r0: 1.2, r1: 2.6 })
    }, { vignettes: ['hunter', 'penguins', 'woodcutter'] }),
  site('rodspire', 'dusk', ['rain'],
    '古人建起避雷尖塔，把雷电引入地下，如今它是你的护身符。',
    'The ancients raised the rodspire to ground the lightning; now it is your talisman.',
    k => {
      const spire = k.landmark('rodspire', { center: true, room: 2, plaza: 'paving' })
      k.around(spire, [['ruin', 2], ['menhir', 2]], { r0: 2.4, r1: 4.6 })
      k.cliffs(4)
    }, { vignettes: ['hunter', 'penguins', 'woodcutter'] }),
  site('icecliff-outpost', 'day', ['snow'],
    '哨所建在冰崖边缘，哨兵在风雪中坚守岗位。',
    'The outpost clings to the edge of the ice cliff, its sentries holding fast in the blizzard.',
    k => {
      k.cliffs(7)
      const camp = k.landmark('campfire', { room: 3 })
      k.around(camp, [['tent', 2]], { face: 'in', r0: 1.7, r1: 2.7 })
      k.around(camp, [['flag', 1], ['logs', 1]], { r0: 1.8, r1: 3.2 })
      k.roadside('signpost', 1)
    }, { lamps: ['lamp', 13], vignettes: ['penguins', 'hunter', 'woodcutter'] }),
  site('falls-highland', 'day', ['mist'],
    '高地的瀑布从云中落下，汇成一道把战场一分为二的激流。',
    'The highland falls drop out of the clouds and become the torrent that splits the battlefield.',
    k => {
      const river = k.river('water', { head: true })
      if (river) k.falls('water', river)
      else k.falls('water')
      k.cliffs(4)
    }, { vignettes: ['hunter', 'penguins', 'woodcutter'] }),
  site('ruined-mills', 'golden', ['leaves'],
    '风暴摧毁了高原上的风车，只剩残垣在风中呜咽。',
    'Storms wrecked the highland windmills, leaving only ruins moaning in the wind.',
    k => {
      const mill = k.landmark('millruin', { room: 2 })
      k.landmark('millruin', { room: 2, near: mill, dist: 10, scale: .9 })
      k.field('wheat', { near: mill, w: 5, d: 3.6 })
      k.around(mill, [['fence', 2], ['haystack', 1], ['rock', 2]], { r0: 2.2, r1: 4.4 })
    }, { vignettes: ['hunter', 'woodcutter', 'penguins'] }),
  site('stormcloud-summit', 'night', ['rain'],
    '站在雷云之巅，闪电就在脚下炸开。',
    'On the summit, lightning bursts beneath your feet.',
    k => {
      k.cliffs(9, 'crag', [1.2, 1.6])
      k.stoneCircle('menhir', 2.6, 5)
    }, { vignettes: ['hunter', 'penguins', 'woodcutter'] }),
  site('storm-throne', 'night', ['rain'],
    '雷霆龙王端坐在风暴王座上，打败它，这片大陆将迎来晴空。',
    'The Storm Drake King sits upon the storm throne; defeat it and the land will see clear skies.',
    k => {
      const throne = k.landmark('throne', { center: true, room: 3.2, plaza: 'paving', plazaR: 1.2 })
      k.around(throne, [['rodspire', 2, .7]], { r0: 3.4, r1: 5.2 })
      k.cliffs(4)
    }, { vignettes: ['hunter', 'penguins', 'woodcutter'] }),
  site('market-square', 'golden', ['pollen', 'birds'],
    '集市广场上摊贩吆喝，钟楼的钟声提醒大家：敌人已经到了外城门。',
    'Hawkers cry across the market square, and the bell tower warns that the enemy is at the outer gate.',
    k => {
      const market = k.field('market', { w: 7.5, d: 5.5 })
      k.around(market, [['fountain', 1], ['lamp', 2], ['cart', 1]], { r0: 3.4, r1: 5.5 })
      k.around(market, [['townhouse', 2], ['rowhouse', 1]], { r0: 5, r1: 8, face: 'in' })
    }, { lamps: ['lamp', 10], vignettes: ['woodcutter', 'hunter', 'frogs'] }),
  site('cathedral-close', 'dusk', ['birds'],
    '大教堂的玫瑰窗在暮色里发光，修士们把伤员抬进了回廊。',
    'The cathedral\'s rose window glows in the dusk, and the monks are carrying the wounded into the cloister.',
    k => {
      const church = k.landmark('cathedral', { room: 3.4, plaza: 'paving', plazaR: 1.2 })
      k.field('graves', { near: church, w: 6, d: 4.5 })
      k.around(church, [['belltower', 1], ['lamp', 2]], { r0: 3.6, r1: 6 })
    }, { lamps: ['lamp', 11], vignettes: ['woodcutter', 'hunter', 'frogs'] }),
  site('pirate-docks', 'dusk', ['rain'],
    '海盗把抢来的货物堆满了码头，火把下的酒桶随时可能被点燃。',
    'The pirates have piled their loot on the docks, and the barrels under the torches could go up at any moment.',
    k => {
      const bay = k.lake('water', { bay: true, r: [6, 10] })
      k.piers(bay, 2)
      k.boats(bay, 2)
      const camp = k.landmark('tent', { room: 2.6, shore: !!bay })
      k.around(camp, [['campfire', 1], ['cart', 1], ['logs', 1], ['flag', 2]], { r0: 1.6, r1: 3.4 })
    }, { lamps: ['lamp', 12], vignettes: ['penguins', 'hunter', 'goblins'] }),
]

/** Sites by key, for the chapter table. */
export const SITE_BY_KEY: Record<string, Site> = Object.fromEntries(SITES.map(site => [site.key, site]))
