// The campaign in twenty chapters of four levels. Each chapter has one theme (a
// landscape, a monster or a building), and everything on its maps follows it:
// the giant set piece on the horizon, the trees, the terrain that reaches into
// the battlefield, the faction that attacks and the bosses that lead it.
import { tx, type Biome, type CastleStyle, type Feature, type Fluid, type Mood, type RoadKind, type Text, type VignetteKind, type Weather } from './types'

/** Changes to the biome's planting for one chapter, and theme props to scatter round the battlefield. */
export interface ChapterLook {
  trees?: [string, number][]
  under?: [string, number][]
  frame?: [string, number][]
  far?: [string, number][]
  groves?: number
  /** Theme props placed in small clusters away from the roads: model and how many. */
  props?: [string, number][]
}
export interface ChapterLevel {
  site: string
  name: Text
  /** Road layout, an index into the templates in maps.ts. */
  template: number
  features: Feature[]
  castle?: CastleStyle
  /** A story line that fits the chapter, in place of the site's own. */
  story?: Text
  /** Light, weather and ambient scenes, in place of the site's own when it came from another landscape. */
  mood?: Mood
  weather?: Weather[]
  vignettes?: VignetteKind[]
  /** Models and fluids in the site's recipe replaced with ones that suit the chapter. */
  swap?: Record<string, string>
  /** The fluid of the planned river and the sea, in place of the chapter's. */
  fluid?: Fluid
  /** The country road's surface, in place of the chapter's. */
  road?: RoadKind
}
export interface Chapter {
  key: string
  name: Text
  /** One line about the chapter, shown on the start card. */
  blurb: Text
  biome: Biome
  /** Which enemies attack, a key of FACTIONS in levels.ts. */
  faction: string
  /** Giant set pieces beyond the battlefield, the chapter's own first. */
  giants: string[]
  look?: ChapterLook
  /** What runs in the chapter's rivers. */
  fluid: Fluid
  /** What its roads are made of out in the country, and what its towns and castle forecourts are paved with. */
  road: RoadKind
  street: RoadKind
  levels: ChapterLevel[]
}

const lv = (site: string, zh: string, en: string, template: number, features: Feature[], extra: Partial<ChapterLevel> = {}): ChapterLevel =>
  ({ site, name: tx(zh, en), template, features, ...extra })
const story = (zh: string, en: string) => tx(zh, en)

export const CHAPTERS: Chapter[] = [
  {
    key: 'borderburg', name: tx('城郭', 'Border Town'), biome: 'meadow', faction: 'goblin', giants: ['farcastle', 'mountain'], fluid: 'water', road: 'dirt', street: 'cobble',
    blurb: tx('边境小镇的城墙外是麦田和牧场，哥布林第一次越过了界河。', 'Wheat and pastures lie outside the border town\'s walls, and goblins have crossed the boundary river for the first time.'),
    levels: [
      lv('windmill-ford', '风车渡口', 'Windmill Ford', 0, ['skyline']),
      lv('orchard-lane', '苹果园小径', 'Orchard Lane', 2, ['river', 'skyline']),
      lv('shepherd-slope', '牧羊坡', 'Shepherd Slope', 8, ['wall', 'skyline'], {
        story: story('牧羊坡下就是小镇的外城墙，羊群刚赶进城门，狼群已经追到坡上。', 'The town wall stands at the foot of the slope. The flock is barely through the gate and the wolves are already on the hill.') }),
      lv('stonebridge-post', '石桥哨站', 'Stonebridge Post', 1, ['wall', 'skyline'], { castle: 'citadel',
        story: story('石桥连着小镇的外城门。守住桥头和城墙，别让敌人冲进镇子。', 'The stone bridge leads to the town gate. Hold the bridgehead and the wall before raiders reach the streets.') }),
    ],
  },
  {
    key: 'greenwood', name: tx('森林', 'Greenwood'), biome: 'meadow', faction: 'beast', giants: ['mountain', 'rockmount'], fluid: 'water', road: 'dirt', street: 'cobble',
    blurb: tx('溪水在绿荫林里绕来绕去，野兽成群出没，林间的磨坊和灯塔是最后的歇脚处。', 'Brooks wind through the Greenwood and beasts roam in packs. Its mills and lighthouse are the last places to rest.'),
    look: { groves: 1.6, trees: [['oak', 5], ['pine', 4]], frame: [['pine', 5], ['oak', 4], ['bush', 1]], far: [['pine', 4], ['oak', 2]] },
    levels: [
      lv('brookmill', '溪谷磨坊', 'Brookmill', 4, []),
      lv('elder-oaks', '古橡林', 'Elder Oaks', 9, ['river']),
      lv('foxhill', '狐狸丘', 'Foxhill', 3, ['river']),
      lv('lantern-lake', '灯塔湖', 'Lantern Lake', 11, [], { castle: 'citadel' }),
    ],
  },
  {
    key: 'highpass', name: tx('大山', 'High Pass'), biome: 'snow', faction: 'highland', giants: ['icepeak', 'mountain'], fluid: 'ice', road: 'snow', street: 'flagstone',
    blurb: tx('雪峰下的山路贴着崖壁蜿蜒，一边是凿进山腰的栈道，一边是山脚的冰河。', 'Below the peaks the road clings to the cliffs: plank walkways cut into the mountainside, and an icy river at its foot.'),
    levels: [
      lv('icefall-walk', '冰瀑栈道', 'Icefall Walk', 14, ['massif'], { mood: 'morning' }),
      lv('whitewolf-pass', '白狼隘口', 'Whitewolf Pass', 6, ['massif', 'river']),
      lv('galeway', '狂风栈道', 'Galeway', 10, ['massif'], { weather: ['snow'],
        story: story('狂风沿着栈道呼啸，木板吱嘎作响。守住山腰，敌人就过不了山口。', 'Gales howl along the creaking walkway. Hold the mountainside and nobody crosses the pass.') }),
      lv('avalanche-ridge', '雪崩山脊', 'Avalanche Ridge', 5, ['massif', 'river'], { mood: 'golden', castle: 'citadel' }),
    ],
  },
  {
    key: 'redsand', name: tx('沙洲', 'Redsand Shoals'), biome: 'desert', faction: 'desert', giants: ['mesa', 'rockmount'], fluid: 'water', road: 'sand', street: 'flagstone',
    blurb: tx('赤砂河在沙漠里分成几股，河洲上的驿站和古道养活了整条商路。', 'The Redsand River splits into channels across the desert, and the inns and old roads on its shoals feed the whole caravan route.'),
    look: { props: [['palm', 4]] },
    levels: [
      lv('camelbell-inn', '驼铃驿站', 'Camelbell Inn', 12, ['river']),
      lv('oasis-gate', '绿洲之门', 'Oasis Gate', 0, []),
      lv('quicksand-road', '流沙古道', 'Quicksand Road', 13, ['river']),
      lv('redsand-gorge', '赤砂峡谷', 'Redsand Gorge', 9, ['massif'], { castle: 'palace' }),
    ],
  },
  {
    key: 'royalcity', name: tx('城市', 'Royal City'), biome: 'meadow', faction: 'rebels', giants: ['farcastle', 'colossus'], fluid: 'water', road: 'dirt', street: 'flagstone',
    blurb: tx('王都的外城挤满了商铺和民居，城墙一道套着一道，最里面是王宫。', 'The capital\'s outer town is packed with shops and homes, wall within wall, with the palace at its heart.'),
    levels: [
      lv('wheatfield-cross', '麦田十字', 'Wheatfield Cross', 1, ['wall', 'skyline'], {
        story: story('麦田十字路口就在外城门外，农夫们正把收成运进城。', 'The wheatfield crossroads lie just outside the town gate, and farmers are hauling the harvest inside.') }),
      lv('market-square', '集市广场', 'Market Square', 11, ['wall', 'skyline'], { castle: 'greatgate' }),
      lv('cathedral-close', '大教堂区', 'Cathedral Close', 20, ['wall', 'skyline'], { castle: 'citadel' }),
      lv('greenvale-keep', '王都内城', 'Inner Keep', 3, ['wall', 'skyline'], { castle: 'palace',
        story: story('叛军已经打到内城门下。王宫的旗帜还在，守住它，王都就没有陷落。', 'The rebels have reached the inner gate. While the palace banners still fly, the capital has not fallen.') }),
    ],
  },
  {
    key: 'turtlelake', name: tx('巨龟', 'Turtle Lake'), biome: 'swamp', faction: 'swamp', giants: ['turtleisle', 'rockmount'], fluid: 'swamp', road: 'mud', street: 'flagstone',
    blurb: tx('传说湖心那座长满树的小岛是一只沉睡的巨龟，沼泽里的怪物想把它吵醒。', 'Legend says the wooded island in the lake is a sleeping giant turtle, and the marsh monsters mean to wake it.'),
    look: { props: [['reeds', 8]] },
    levels: [
      lv('reed-shallows', '芦苇浅滩', 'Reed Shallows', 18, ['coast'], {
        story: story('芦苇浅滩对面就是龟背岛。湖水起了波纹，好像有什么东西在呼吸。', 'Across the reed shallows lies the turtle\'s island. Ripples cross the lake as if something is breathing.') }),
      lv('gator-crossing', '鳄鱼渡', 'Gator Crossing', 10, ['coast']),
      lv('rotplank-pier', '腐木栈桥', 'Rotplank Pier', 2, ['coast'], { road: 'planks' }),
      lv('fogpit-hollow', '龟背湖心', 'Turtleback Hollow', 7, ['coast'], { castle: 'citadel',
        story: story('巨龟醒了，湖心的小岛正在移动。它背上的怪物全都冲向了岸边。', 'The turtle has woken and its island is moving. Every monster on its back is charging the shore.') }),
    ],
  },
  {
    key: 'frostfields', name: tx('雪地', 'Frostfields'), biome: 'snow', faction: 'frost', giants: ['icepeak', 'farcastle'], fluid: 'ice', road: 'snow', street: 'flagstone',
    blurb: tx('冰原上的营地靠冰湖和霜晶矿过冬，暴风雪里传来一阵阵狼嚎。', 'Camps on the ice plains winter on the frozen lake and the rimecrystal mine, and wolves howl in the blizzard.'),
    levels: [
      lv('cedar-camp', '雪松营地', 'Cedar Camp', 16, ['river']),
      lv('frozen-ferry', '冰湖渡口', 'Frozen Ferry', 5, []),
      lv('aurora-flats', '极光平原', 'Aurora Flats', 4, ['massif']),
      lv('rimecrystal-mine', '霜晶矿坑', 'Rimecrystal Mine', 15, ['massif'], { castle: 'palace' }),
    ],
  },
  {
    key: 'sunsetisles', name: tx('海岛', 'Sunset Isles'), biome: 'desert', faction: 'sea', giants: ['mountain', 'rockmount'], fluid: 'water', road: 'sand', street: 'flagstone',
    blurb: tx('珊瑚礁围着几座小岛，岛上的神殿和集市在落日里闪着金光。', 'Coral reefs ring the little islands, where temples and markets glow gold at sunset.'),
    look: { trees: [['palm', 6], ['bush', 1]], under: [['bush', 2], ['rock', 1]], frame: [['palm', 5], ['bush', 2], ['rock', 1]], far: [['palm', 3], ['crag', 1]],
      groves: .8, props: [['palmhut', 3], ['coral', 6]] },
    levels: [
      lv('sun-temple', '日落神殿', 'Sunset Temple', 8, ['coast'], { mood: 'golden', weather: ['birds'],
        story: story('岛上的神殿正对着落日，祭司说这里的珊瑚能照亮整片海湾。', 'The island temple faces the setting sun, and its priests say the coral here lights the whole bay.') }),
      lv('scorpion-bazaar', '椰林集市', 'Palm Market', 19, ['coast'], { weather: ['birds'],
        story: story('椰林下的集市卖着贝壳、香料和鱼干，海盗的船帆已经出现在海平线上。', 'Under the palms the market sells shells, spices and dried fish, and pirate sails are on the horizon.') }),
      lv('windcarved-pillars', '海蚀石林', 'Sea Stacks', 12, ['coast'], { weather: ['birds', 'mist'],
        story: story('海浪把礁石雕成一根根石柱，退潮时露出通往主岛的小路。', 'The waves have carved the reef into stone pillars, and low tide uncovers a path to the main island.') }),
      lv('sunken-obelisk', '沉没方尖碑', 'Sunken Obelisk', 6, ['coast'], { castle: 'citadel', weather: ['birds'],
        story: story('半截方尖碑沉在潟湖里，碑上的刻文指向群岛的宝藏。', 'A half-sunk obelisk stands in the lagoon, its carvings pointing to the treasure of the isles.') }),
    ],
  },
  {
    key: 'skullcove', name: tx('海盗船', 'Skull Cove'), biome: 'storm', faction: 'sea', giants: ['galleon', 'rockmount'], fluid: 'water', road: 'dirt', street: 'cobble',
    blurb: tx('骷髅湾里停着一艘大海盗船，船长带着手下抢光了沿岸的每一座港口。', 'A great pirate ship lies at anchor in Skull Cove, and its crew have looted every harbour on the coast.'),
    levels: [
      lv('penguin-cove', '企鹅湾', 'Penguin Cove', 13, ['coast'], {
        story: story('企鹅在码头边晒太阳，可海盗的小艇已经划进了湾里。', 'Penguins sun themselves by the docks, but pirate longboats are already rowing into the cove.') }),
      lv('pirate-docks', '海盗码头', 'Pirate Docks', 14, ['coast']),
      lv('wreck-bay', '沉船湾', 'Wreck Bay', 3, ['coast'], {
        story: story('被海盗击沉的商船横在浅滩上，船舱里的货物引来了一群掠夺者。', 'A merchant ship the pirates sank lies across the shallows, and its cargo has drawn a band of looters.') }),
      lv('blazing-fort', '断崖要塞', 'Clifftop Fort', 17, ['coast'], { castle: 'citadel', weather: ['rain'],
        story: story('断崖上的旧要塞是海湾最后的掩护。炮台女王调转炮口，要把它和运油船一起轰进海里。', 'The old clifftop fort is the cove\'s last cover. The Cannon Queen turns her guns to blast it into the sea along with the oil ships.') }),
    ],
  },
  {
    key: 'crystaldeeps', name: tx('地下', 'Crystal Deeps'), biome: 'crystal', faction: 'underground', giants: ['cavepillar', 'crystalpeak'], fluid: 'mirror', road: 'rock', street: 'crystal',
    blurb: tx('矿道深处是一座发光的地下世界，晶石长成森林，岩柱撑着看不见的穹顶。', 'Deep in the mine lies a glowing underworld where crystals grow like forests and pillars hold up an unseen vault.'),
    levels: [
      lv('glowstone-mouth', '萤石洞口', 'Glowstone Mouth', 16, ['massif'], { mood: 'morning' }),
      lv('amethyst-tunnels', '紫晶矿道', 'Amethyst Tunnels', 20, ['massif']),
      lv('goblin-camp', '哥布林营地', 'Goblin Camp', 11, ['massif'], { mood: 'golden' }),
      lv('abyss-lift', '深渊升降梯', 'Abyss Lift', 7, ['massif'], { mood: 'night', castle: 'citadel' }),
    ],
  },
  {
    key: 'emberforge', name: tx('熔岩', 'Emberforge'), biome: 'volcano', faction: 'forge', giants: ['volcano', 'rockmount'], fluid: 'lava', road: 'rock', street: 'basalt',
    blurb: tx('熔岩河从火山流下，锻炉日夜不熄，叛军想夺走这里的火。', 'Lava rivers pour off the volcano and the forges never go cold. The rebels want this fire for themselves.'),
    levels: [
      lv('cinder-trail', '炭烬小道', 'Cinder Trail', 18, ['river']),
      lv('lava-bridge', '熔岩桥', 'Lava Bridge', 12, ['river']),
      lv('obsidian-mine', '黑曜石矿', 'Obsidian Mine', 9, ['massif'], { mood: 'day' }),
      lv('forge-gate', '锻炉之门', 'Forge Gate', 15, ['massif'], { castle: 'citadel' }),
    ],
  },
  {
    key: 'phoenixpeak', name: tx('凤凰', 'Phoenix Peak'), biome: 'volcano', faction: 'dragon', giants: ['phoenixpeak', 'volcano'], fluid: 'lava', road: 'rock', street: 'basalt',
    blurb: tx('火山顶上栖着一只炎凤，它每次振翅，整座山都会下起火雨。', 'A blaze phoenix nests on the volcano\'s peak, and whenever it beats its wings, fire rains on the whole mountain.'),
    levels: [
      lv('sulfur-springs', '硫磺泉', 'Sulfur Springs', 14, ['massif'], {
        story: story('硫磺泉冒着热气，泉水里漂着炎凤掉落的羽毛，还在燃烧。', 'The sulfur springs steam, and phoenix feathers float in them, still burning.') }),
      lv('ashen-town', '灰烬城镇', 'Ashen Town', 19, ['wall', 'skyline'], {
        story: story('小镇被凤凰的火雨烧过一次，居民重新砌好了城墙。', 'The town burned once under the phoenix\'s fire, and its people have rebuilt the walls.') }),
      lv('molten-river', '熔金河', 'Molten River', 1, ['massif', 'river'], { fluid: 'gold' }),
      lv('caldera-rim', '炎凤之巢', 'Phoenix Nest', 17, ['massif'], { mood: 'golden', castle: 'palace',
        story: story('火山口边就是炎凤的巢。在这里拦住它，它就飞不下山。', 'The phoenix nests on the caldera rim. Stop it here and it never leaves the mountain.') }),
    ],
  },
  {
    key: 'glimmerwood', name: tx('魔法森林', 'Glimmerwood'), biome: 'swamp', faction: 'fey', giants: ['crystalpeak', 'rockmount'], fluid: 'swamp', road: 'dirt', street: 'flagstone',
    blurb: tx('萤火虫照亮的秘林里，蘑菇长得比房子还高，女巫的坩埚咕嘟作响。', 'In the firefly-lit wood the mushrooms grow taller than houses and a witch\'s cauldron bubbles.'),
    look: { trees: [['mushroom', 3], ['oak', 3], ['crystal', 1]], under: [['mushroom', 3], ['bush', 1]], frame: [['oak', 3], ['mushroom', 3], ['deadtree', 1]],
      groves: 1.3, props: [['reeds', 4]] },
    levels: [
      lv('firefly-wood', '萤火林', 'Firefly Wood', 6, ['river']),
      lv('mushroom-village', '蘑菇村', 'Mushroom Village', 13, ['river']),
      lv('witch-hut', '巫婆小屋', 'Witch Hut', 10, []),
      lv('crystal-thicket', '晶簇森林', 'Crystal Thicket', 20, [], { mood: 'morning', castle: 'citadel',
        story: story('秘林深处长出了一片晶簇，树根把晶石抬出地面，像一座会发光的森林。', 'Deep in the wood a crystal thicket has sprouted. Roots lift the crystals out of the ground like a glowing forest.') }),
    ],
  },
  {
    key: 'wizardspire', name: tx('魔法屋', 'Wizard\'s Spire'), biome: 'crystal', faction: 'fey', giants: ['wizardtower', 'crystalpeak'], fluid: 'mirror', road: 'rock', street: 'crystal',
    blurb: tx('大法师的高塔外飘着书页和镜子，塔下的回廊和湖泊都是实验室的一部分。', 'The archmage\'s tower is wreathed in floating pages and mirrors, and the galleries and lakes beneath it all belong to the laboratory.'),
    levels: [
      lv('echo-gallery', '回音长廊', 'Echo Gallery', 16, ['wall'], { mood: 'dusk',
        story: story('回音长廊连着法师塔的外院，每一面墙都会重复你的脚步声。', 'The Echo Gallery leads into the spire\'s outer court, and every wall repeats your footsteps.') }),
      lv('mirror-lake', '镜湖', 'Mirror Lake', 7, [], { mood: 'morning' }),
      lv('prism-bridge', '棱光桥', 'Prism Bridge', 18, [], { mood: 'day', road: 'crystal' }),
      lv('heart-of-mine', '塔底魔核', 'Spire Core', 15, ['wall'], { castle: 'palace',
        story: story('法师塔的魔力来自地下的晶石矿脉，敌人想把这颗心脏挖走。', 'The spire draws its power from the crystal vein below, and the enemy means to dig out its heart.') }),
    ],
  },
  {
    key: 'foxfire', name: tx('妖狐', 'Foxfire Maples'), biome: 'shadow', faction: 'fey', giants: ['foxgiant', 'darkspire'], fluid: 'void', road: 'gravel', street: 'slate',
    blurb: tx('枫林里挂着狐火灯笼，九尾妖狐在月下设宴，招来了满山妖怪。', 'Foxfire lanterns hang in the maples, where the nine-tailed fox holds a moonlit feast that draws every spirit on the mountain.'),
    look: { trees: [['maple', 6], ['deadtree', 1]], under: [['bush', 2], ['thorn', 1]], frame: [['maple', 5], ['deadtree', 2], ['crag', 1]],
      far: [['maple', 3], ['crag', 2]], props: [['shrine', 2]] },
    levels: [
      lv('bloodthorn-garden', '红枫庭院', 'Maple Court', 12, ['river'], { mood: 'golden',
        story: story('庭院里的枫叶红得像火，石狐守着每一盏灯笼。', 'The maples in the court burn red, and stone foxes guard every lantern.') }),
      lv('darkmoon-plaza', '月下广场', 'Moonlit Plaza', 4, [], { road: 'slate',
        story: story('满月升起时，妖狐的宾客会从广场的雕像底下钻出来。', 'When the full moon rises, the fox\'s guests crawl out from under the plaza statue.') }),
      lv('phantom-arcade', '狐火回廊', 'Foxfire Arcade', 19, ['river'], { mood: 'morning', road: 'slate',
        story: story('狐火在回廊的拱门间跳动，跟着它走的人再也找不到出口。', 'Foxfire flickers between the arches, and whoever follows it never finds the way out.') }),
      lv('dusk-cemetery', '狐冢', 'Fox Barrow', 5, [], { mood: 'night', castle: 'citadel',
        story: story('九尾妖狐的老巢藏在墓园后面，今晚它要亲自出来。', 'The nine-tailed fox\'s den hides behind the cemetery, and tonight it comes out in person.') }),
    ],
  },
  {
    key: 'krakenstrait', name: tx('海怪', 'Kraken Strait'), biome: 'storm', faction: 'sea', giants: ['kraken', 'rockmount'], fluid: 'water', road: 'dirt', street: 'cobble',
    blurb: tx('风暴海峡里潜伏着巨大的海怪，触手一卷就能拖走整艘船。', 'A giant kraken lurks in the storm strait, and one coil of its tentacles can drag down a whole ship.'),
    levels: [
      lv('icecliff-outpost', '浪崖哨所', 'Surfcliff Post', 17, ['coast'], { weather: ['rain'],
        story: story('哨兵在浪崖上点起烽火，海峡里的触手越来越近。', 'The sentries light the beacon on the surf cliff as the tentacles in the strait creep closer.') }),
      lv('rodspire', '避雷尖塔', 'Rodspire', 0, ['coast'], {
        story: story('尖塔把雷电引进了海里，海怪被激怒了。', 'The spire has drawn lightning into the sea, and the kraken is enraged.') }),
      lv('ruined-mills', '风车残垣', 'Ruined Mills', 13, ['coast'], {
        story: story('海怪掀起的巨浪冲垮了海边的风车，幸存的磨坊主还守在废墟里。', 'The kraken\'s waves wrecked the seaside windmills, and the surviving millers still hold the ruins.') }),
      lv('stormcloud-summit', '怒涛之巅', 'Wavebreak Summit', 20, ['coast'], { castle: 'palace',
        story: story('从海峡最高的礁岩上能看见海怪的全身，它正朝城堡游来。', 'From the highest crag of the strait you can see the whole kraken, and it is swimming for the castle.') }),
    ],
  },
  {
    key: 'worldtree', name: tx('世界之树', 'World Tree'), biome: 'swamp', faction: 'beast', giants: ['worldtree', 'rockmount'], fluid: 'water', road: 'dirt', street: 'flagstone',
    blurb: tx('世界之树的根扎进了整片沼泽，树冠上住着一座小镇，树心里沉睡着古老的守护者。', 'The World Tree\'s roots reach under the whole marsh, a town lives in its crown, and an ancient guardian sleeps in its heart.'),
    look: { groves: 1.3, props: [['reeds', 4]] },
    levels: [
      lv('spruce-pass', '树根营地', 'Rootcamp', 8, ['river'], { vignettes: ['frogs', 'hunter', 'woodcutter'],
        story: story('探险队在世界之树的树根下扎营，每一条树根都比城墙还粗。', 'The expedition camps under the World Tree\'s roots, each one thicker than a city wall.') }),
      lv('falls-highland', '树冠飞瀑', 'Canopy Falls', 15, [], { vignettes: ['frogs', 'hunter', 'woodcutter'],
        story: story('雨水从树冠上倾泻成瀑布，在树根之间汇成河流。', 'Rain pours off the canopy in waterfalls and gathers into rivers between the roots.') }),
      lv('hydra-lair', '九头蛇巢', 'Hydra Lair', 14, ['massif'], { mood: 'dusk', road: 'mud' }),
      lv('elder-heart', '古树之心', 'Elder Heart', 7, ['river'], { castle: 'palace' }),
    ],
  },
  {
    key: 'dragonridge', name: tx('巨龙', 'Dragon Ridge'), biome: 'volcano', faction: 'dragon', giants: ['dragonmount', 'volcano'], fluid: 'lava', road: 'rock', street: 'basalt',
    blurb: tx('龙骨岭上埋着上一条巨龙的骸骨，新的龙王已经在火山里孵化。', 'The bones of the last great dragon lie on the ridge, and a new dragon king has hatched in the volcano.'),
    levels: [
      lv('dragonbone-ridge', '龙骨岭', 'Dragonbone Ridge', 18, ['massif']),
      lv('storm-throne', '龙王宝座', 'Dragon Throne', 19, ['massif'], { mood: 'day', weather: ['embers'], vignettes: ['goblins', 'hunter', 'woodcutter'],
        swap: { rodspire: 'spire' },
        story: story('龙王的宝座立在火山岩上，四周堆满抢来的金币。', 'The dragon king\'s throne stands on volcanic rock, heaped with stolen gold.') }),
      lv('black-dragon-nest', '黑龙巢穴', 'Black Dragon Nest', 16, ['massif']),
      lv('tyrant-furnace', '龙焰熔炉', 'Dragonfire Furnace', 12, ['massif'], { mood: 'golden', castle: 'citadel',
        story: story('巨龙用龙焰点着了熔炉，铸造攻城的铁甲。', 'The dragon has lit the furnace with its own flame to forge siege armour.') }),
    ],
  },
  {
    key: 'shadowrealm', name: tx('妖域', 'Shadow Realm'), biome: 'shadow', faction: 'demon', giants: ['darkspire', 'colossus'], fluid: 'void', road: 'gravel', street: 'slate',
    blurb: tx('虚空撕开了天空，倒塌的城门后面是一座被暗影吞没的城市。', 'The void has torn the sky open, and past the fallen gate lies a city swallowed by shadow.'),
    levels: [
      lv('broken-gate', '破碎城门', 'Broken Gate', 17, ['wall', 'skyline']),
      lv('void-library', '虚空图书馆', 'Void Library', 13, [], { road: 'slate' }),
      lv('spire-bridge', '尖塔之桥', 'Spire Bridge', 6, [], { mood: 'morning' }),
      lv('evernight-hall', '永夜大厅', 'Evernight Hall', 15, ['wall', 'skyline'], { castle: 'palace' }),
    ],
  },
  {
    key: 'demonlair', name: tx('魔巢', 'Demon\'s Lair'), biome: 'shadow', faction: 'demon', giants: ['demonthrone', 'darkspire'], fluid: 'void', road: 'rock', street: 'slate',
    blurb: tx('魔王的巢穴里堆满了魔卵，在最深处的王座上，魔王终于站了起来。', 'Demon eggs fill the lair, and on the deepest throne the Demon King finally rises.'),
    look: { props: [['hive', 2], ['eggs', 5]] },
    levels: [
      lv('ravenwatch', '鸦啼废塔', 'Crowcall Ruin', 20, ['massif'], { mood: 'day', weather: ['wisps', 'birds'],
        vignettes: ['goblins', 'hunter', 'frogs'],
        story: story('魔巢外的废塔上落满了乌鸦，它们替魔王盯着每一条路。', 'Crows crowd the ruined tower outside the lair, watching every road for the Demon King.') }),
      lv('frostforge-hold', '魔焰铁堡', 'Hellforge Hold', 7, ['wall'], { weather: ['embers'], vignettes: ['goblins', 'hunter', 'woodcutter'],
        story: story('魔王的铁匠在这座铁堡里锻造魔兵，炉火是幽紫色的。', 'The Demon King\'s smiths forge hellish arms in this keep, and its fires burn violet.') }),
      lv('pharaoh-tomb', '魔卵金字塔', 'Brood Pyramid', 19, ['massif'], { mood: 'golden', weather: ['wisps'], swap: { palm: 'deadtree' },
        story: story('金字塔里摆满了魔卵，每一颗都在跳动。', 'The pyramid is packed with demon eggs, and every one of them is pulsing.') }),
      lv('throne-of-shadows', '魔王王座', 'Demon Throne', 15, ['massif'], { castle: 'palace',
        story: story('最后一战。魔王从王座上站起来，带着整个魔巢扑向你的城堡。', 'The last battle. The Demon King rises from the throne and hurls the whole lair at your castle.') }),
    ],
  },
]

export const CHAPTER_SIZE = 4
export const chapterIndex = (n: number) => Math.min(CHAPTERS.length - 1, Math.floor((n - 1) / CHAPTER_SIZE))
export const chapterOf = (n: number) => CHAPTERS[chapterIndex(n)]
export const chapterLevel = (n: number) => chapterOf(n).levels[(n - 1) % CHAPTER_SIZE]
