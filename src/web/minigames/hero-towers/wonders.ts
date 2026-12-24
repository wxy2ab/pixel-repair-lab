// Map wonders. Once every tower is unlocked, each map from level 16 on has one thing that exists only there and that the player
// acts on: a log slide to loose, bells to ring in order, a tortoise that sells blessings, an old gun to buy, eggs to seal before
// they hatch. This file holds what they are, where they stand and what they do. wonderWorks.ts plays them, wonderPlay.ts holds
// the rules of the riddles, wonderView.ts draws them.
import { tx, type SoldierModel, type Text, type TowerKind } from './types'

export const WONDER_START = 16
export type WonderFamily = 'lever' | 'riddle' | 'ally' | 'beast' | 'rescue' | 'works'
export const FAMILY_TEXT: Record<WonderFamily, Text> = {
  lever: tx('机关', 'Mechanism'), riddle: tx('谜题', 'Riddle'), ally: tx('盟军', 'Allies'),
  beast: tx('神兽', 'Beast'), rescue: tx('救援', 'Rescue'), works: tx('工程', 'Works'),
}

/** What rolls down a road, falls on it, lies over a stretch of it or strikes out of nowhere. They only name the look. */
export type Rolling = 'log' | 'bale' | 'cart' | 'penguin'
export type Falling = 'boulder' | 'pillar' | 'icehole' | 'blast' | 'steam' | 'lightning' | 'fireball'
export type Flooding = 'sun' | 'lava' | 'sulfur' | 'spore' | 'poison' | 'roots' | 'iron' | 'soulfire' | 'birdfire' | 'fire' | 'cold'
export type Sweeping = 'collapse' | 'quake' | 'wave' | 'water'
export type Striking = 'bite' | 'ray' | 'dragon' | 'azure' | 'volley'
export type Raining = 'coconut' | 'shell' | 'ember' | 'crow'
export type Dazing = 'bell' | 'sleep' | 'frog' | 'moon' | 'fox' | 'turtle' | 'mist'

/** Shares are of a foe's full health, so a wonder is worth as much on level 80 as on level 16. Bosses take a small part. */
export type Deed =
  /** Bodies that roll up the road against the march. Each hits every foe once until it has hit `mass` of them. */
  | { do: 'roll'; what: Rolling; n: number; hit: number; mass: number; reach: number; speed: number; gap: number; push?: number; stun?: number; burn?: number }
  /** Something comes down at these places along the road (metres from the spot, minus is towards the enemy). `hold`: the first one blocks the road. */
  | { do: 'fall'; what: Falling; at: number[]; r: number; hit: number; gap?: number; delay?: number; stun?: number; push?: number; burn?: number; hold?: number }
  /** The road is shut for some seconds; whoever stands under it is hit. */
  | { do: 'gate'; what: 'portcullis' | 'gap'; hold: number; hit: number }
  | { do: 'flood'; what: Flooding; from: number; to: number; dur: number; burn?: number; slow?: number; root?: number; hit?: number; strip?: boolean; air?: boolean }
  /** Everybody on a stretch (or on the whole map) is thrown back down the road. Whoever has less than `finish` left does not get up again. */
  | { do: 'sweep'; what: Sweeping; from: number; to: number; all?: boolean; push: number; hit: number; stun?: number; finish?: number }
  | { do: 'daze'; what: Dazing; r: number; stun?: number; slow?: [f: number, t: number]; air?: boolean }
  /** The strongest foes within r of the spot's stretch of road, or anywhere (r 0). */
  | { do: 'bolt'; what: Striking; n: number; hit: number; r: number; air?: boolean }
  | { do: 'rain'; what: Raining; n: number; every: number; hit: number; r: number; stun?: number; flyersFirst?: boolean }
  | { do: 'gust'; push: number; hit: number; r: number; slow?: [f: number, t: number] }
  | { do: 'squad'; model: SoldierModel; n: number; hp: number; dmg: [number, number]; life: number; armor?: number; tint?: string; scale?: number; hold?: number }
  | { do: 'guard'; tower: TowerKind; level: number; spec?: string }
  /** Towers hit harder or faster, foes pay more. Without a time it lasts for the rest of the battle. */
  | { do: 'bless'; dmg?: number; rate?: number; bounty?: number; t?: number }
  | { do: 'gold'; n: number } | { do: 'lives'; n: number }
  | { do: 'mark'; r: number; amp: number; t: number }
  /** Rivals forget their arts and shields go down, everywhere. */
  | { do: 'bare'; t: number; hit?: number }
  | { do: 'back'; n: number; from: number; to: number }
  | { do: 'lure'; from: number; to: number; t: number; pace: number }
  | { do: 'echo' } | { do: 'copy'; life: number }
  | { do: 'mend'; heal: number; cds?: number }
  | { do: 'wake'; kind: string; n: number }
  | { do: 'hush'; waves: number }
  | { do: 'sabotage'; hp: number }

export interface ActDef {
  /** Gold in a note is written {120}: what it is worth at level 16, told as what it is worth here. */
  id: string; name: Text; note: Text
  /** Gold at level 16; prices grow with what a battle earns. `dearer` is added with every use. */
  cost?: number; dearer?: number
  /** Seconds the hero has to work on the spot. Without it a word is enough, from anywhere. */
  work?: number
  /** Seconds until this spot can act again, and how often it acts at all. */
  cool?: number; uses?: number
  deeds?: Deed[]
  /** The stretch of road it reaches, in metres from the spot: shown on the road, and a sign of a good moment. */
  span?: [number, number]
  /** Offered once the riddle is solved, until it is, or once an ally stands at this very spot. */
  when?: 'solved' | 'unsolved' | 'manned'
}
/** Extra models of a spot: where it stands (metres from the middle, z towards the viewer) and when it shows. */
export interface PropDef {
  m: string; x?: number; y?: number; z?: number; s?: number; rot?: number; c?: string
  /** Turned about its own length, for what lies on its side. */
  roll?: number
  /** Joints to draw; all of them when left out. */
  j?: string[]
  /** Shows only while the spot is ready, being made ready again, lit, dark, or from a stage on (or up to one). */
  on?: 'ready' | 'cool' | 'lit' | 'dark' | 'solved' | 'unsolved'
  from?: number; until?: number
  /** Keeps the joint still. */
  still?: boolean
}
export interface SpotDef {
  /** How far along its road it stands (0 enemy gate, 1 castle), and how much room it takes. */
  at: number; r: number
  name?: Text
  props: PropDef[]
  /** What spans the road at the spot's place. */
  over?: PropDef[]
  acts?: ActDef[]
  mark?: Mark
  /** An allied tower comes to stand beside it. */
  pad?: boolean
}
/** How the player plays with it, beyond pressing a button. */
export type Play =
  | { kind: 'lever' }
  /** Touch the marks in this order. The places are shuffled every battle; a wrong one puts them all out. */
  | { kind: 'order'; marks: Mark[]; keep: number; turn?: boolean }
  | { kind: 'tune'; notes: number; keep: number }
  /** Touching one switches it and its neighbours. All have to burn at once. */
  | { kind: 'lamps'; keep: number }
  | { kind: 'dials'; sides: number }
  /** Hidden in one of the spots; the others tell how near it was. */
  | { kind: 'seek' }
  | { kind: 'trace'; stay: number; want: number; keep: number }
  /** Boxes that speak; only one of them tells the truth, and only one may be opened. New ones come every few waves. */
  | { kind: 'casket'; waves: number }
  /** Touch while the light is on. `wants` good ones to wake it the first time. */
  | { kind: 'moment'; period: number; window: number; wants: number }
  | { kind: 'swell'; period: number }
  | { kind: 'tide'; low: number; high: number; max: number }
  | { kind: 'pressure'; full: number; hold: number }
  | { kind: 'channel'; full: number }
  | { kind: 'load'; max: number }
  | { kind: 'brew' } | { kind: 'combo' }
  /** Fed or built in stages. From the last one on it acts by itself, or its acts open up. */
  | { kind: 'feed'; stages: number; every?: number; ends?: boolean }
  | { kind: 'rebuild'; every: number }
  | { kind: 'rescue'; waves: number[] }
  | { kind: 'light'; t: number }
  | { kind: 'upkeep'; t: number }
  | { kind: 'invest'; pay: number; waves: number }
  | { kind: 'wander'; stay: number; away: number }
  | { kind: 'grow'; every: number; most: number }
  | { kind: 'storm'; every: number }
  | { kind: 'seal'; waves: number[]; foe: string; n: number }
  | { kind: 'theft'; angry: number; foe: string; n: number }
  | { kind: 'domino'; gap: number }
  | { kind: 'beam'; burn: number }
  | { kind: 'wind'; turn: number }
  | { kind: 'gather' }
  | { kind: 'friend' }
  | { kind: 'rampart'; walls: ('barricade' | 'stonewall' | 'archwall')[] }
  | { kind: 'pair'; within: number }

export interface WonderDef {
  id: string; family: WonderFamily; name: Text
  /** Why it is there, in a sentence, and what the player does with it. */
  story: Text; how: Text
  play: Play; color: string
  /** Its sign, where that of its family would mislead. */
  icon?: string
  acts: ActDef[]; spots: SpotDef[]
}

/** Signs on stones, bells, boxes and badges, on a 24 by 24 field. */
export const MARKS = {
  dawn: 'M3 17h18M7 17a5 5 0 0 1 10 0M12 4v5m-3-2 3-3 3 3M4.5 11.5l1.8 1.4M19.5 11.5l-1.8 1.4',
  noon: 'M12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10zM12 1.8v2.6M12 19.6v2.6M1.8 12h2.6M19.6 12h2.6M4.8 4.8l1.8 1.8M17.4 17.4l1.8 1.8M4.8 19.2l1.8-1.8M17.4 6.6l1.8-1.8',
  dusk: 'M3 17h18M7 17a5 5 0 0 1 10 0M12 9V4m-3 2 3 3 3-3M4.5 11.5l1.8 1.4M19.5 11.5l-1.8 1.4',
  newmoon: 'M12 4a8 8 0 1 1 0 16 8 8 0 0 1 0-16z',
  crescent: 'M15.5 4.6a8 8 0 1 0 0 14.8 9.6 9.6 0 0 1 0-14.8z',
  halfmoon: 'M12 4a8 8 0 1 1 0 16 8 8 0 0 1 0-16zM12 4v16M12 7.5h5.6M12 11h7.6M12 14.5h7M12 18h4.5',
  fullmoon: 'M12 4a8 8 0 1 1 0 16 8 8 0 0 1 0-16zM8 9.2h8M6.5 12h11M8 14.8h8M10 6.8h4M10 17.2h4',
  flame: 'M12 21c-4 0-6.6-2.6-6.6-6.2 0-3 2-4.6 3.2-7 .5 1.4 1.2 2.2 2.2 2.6C10.600 7 11.600 4.600 14 2.600c-.2 3 4.600 5.800 4.600 11.400 0 4-2.700 7-6.600 7zM12 21c-1.700-.4-2.600-1.700-2.600-3.200 0-1.600 1.200-2.500 2.400-4.200 1.300 1.500 2.700 2.500 2.700 4.300 0 1.600-.9 2.700-2.500 3.100z',
  frost: 'M12 2.500v19M3.800 7.200l16.400 9.600M3.800 16.800l16.400-9.600M9.500 4.400 12 6.600l2.500-2.200M9.500 19.600l2.500-2.200 2.500 2.200',
  thunder: 'M13.800 2.500 5.500 13.500h5.300L9.400 21.500l9-11.600h-5.700z',
  frog: 'M4.500 14c0-4 3.300-6 7.500-6s7.500 2 7.500 6-3.300 5.500-7.500 5.500S4.500 18 4.500 14zM7.500 8.500a2.200 2.200 0 1 1 3-2.600M13.500 5.900a2.200 2.200 0 1 1 3 2.600M8 14.500c2.500 1.800 5.500 1.800 8 0',
  toadstool: 'M3.500 12c0-5 3.800-8 8.500-8s8.500 3 8.500 8zM9.500 12c0 3-.8 5-1.500 7.500h8c-.7-2.500-1.500-4.500-1.500-7.500M8 8.500h.1M12.500 7h.1M16 9.500h.1',
  moongrass: 'M12 21C12 14 10 9 5 6M12 21c0-8 2-12.500 7.500-15M12 21c0-5-3-7.500-7.500-8M12 21c0-5 3-7 7.500-7.500M12 21V8',
  scale: 'M12 3c5 3 7.500 6.500 7.500 10.500A7.500 7.500 0 0 1 4.500 13.500C4.500 9.500 7 6 12 3zM12 3v18M8 9.500c1.500 1.600 6.500 1.600 8 0M6 14c2.500 2 9.500 2 12 0',
  one: 'M8.500 7.500 12.500 4v16M8 20h9', two: 'M7.500 8c0-5 9-5 9 0 0 4-9 6.500-9 12h9.500', three: 'M7.500 5h9l-5 6c3 0 5.500 1.500 5.500 4.500 0 5-8 5.500-9.800 2',
  four: 'M14.500 20V4L6 15h12',
  east: 'M4 16c4-1 4-5 8-6 3-.7 5 .8 8-2M15.500 5.500 20 8l-3.500 3.700M4 16c3 3 7 3 10 1M8 12.500 6.500 9.500',
  west: 'M5 9l1.500-4L10 7h4l3.500-2L19 9v5c0 4-3 6-7 6s-7-2-7-6zM9 11.500v1M15 11.500v1M12 14.500v2M8 17.500c2.500 1.200 5.500 1.200 8 0M12 7v3',
  south: 'M12 20c0-5-2-8-8-9 4-1.500 6.500-.5 8 2 1.500-2.500 4-3.500 8-2-6 1-8 4-8 9zM12 13V6M12 6c-1.500-.5-2-1.800-1.500-3.200M12 6l3-1.500',
  north: 'M5 14c0-4 3-6.500 7-6.500S19 10 19 14zM5 14H3M19 14h2.500M8 14v3.500M16 14v3.500M9.500 10.500 12 8l2.500 2.500L12 14z',
} as const
export type Mark = keyof typeof MARKS
const toe = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r * 1.25} 0 1 0 ${r * 2} 0a${r} ${r * 1.25} 0 1 0-${r * 2} 0`
/** What a place without a sign of its own shows. */
export const FAMILY_ICON: Record<WonderFamily, string> = {
  lever: 'M5 20.500h14M8 20.500v-4.500h8v4.500M12 16 17 6.500M15.200 5.200a2.200 2.200 0 1 0 4.400 0 2.200 2.200 0 1 0-4.400 0',
  riddle: 'M8 9.200a4 4 0 1 1 6.200 3.300c-1.500 1-2.200 1.700-2.200 3.500M12 19.800v.1',
  ally: 'M6 21.500V3M6 4h12l-3 4.200 3 4.200H6',
  beast: `M12 12.500c-3 0-5.200 2.500-5.200 4.800 0 1.700 1.300 2.700 3 2.700h4.400c1.700 0 3-1 3-2.700 0-2.300-2.200-4.800-5.200-4.800z${toe(5.500, 11, 1.300)}${toe(9.500, 6.800, 1.400)}${toe(14.500, 6.800, 1.400)}${toe(18.500, 11, 1.300)}`,
  rescue: 'M3.500 11.500 12 4l8.500 7.500M6 10v10.500h12V10M12 19c-1.900 0-3-1.200-3-2.800 0-1.800 1.600-2.400 2-4.200 2.100 1.200 4 2.500 4 4.400 0 1.500-1.200 2.600-3 2.600z',
  works: 'M3.500 20.500 12.500 11.500M10.500 6.500l7 7M9 8l4-4 7 7-4 4z',
}

const act = (id: string, name: Text, note: Text, o: Partial<ActDef> = {}): ActDef => ({ id, name, note, ...o })
const p = (m: string, x = 0, z = 0, o: Partial<PropDef> = {}): PropDef => ({ m, x, z, ...o })
const spot = (at: number, r: number, props: PropDef[], o: Partial<SpotDef> = {}): SpotDef => ({ at, r, props, ...o })

/** One for every level from 16 on, chosen for what its picture shows. Neighbours never play alike. */
export const WONDERS: Record<number, WonderDef> = {
  16: { id: 'loose-crag', family: 'lever', color: '#e2a26a', play: { kind: 'lever' }, name: tx('悬空落石', 'Loose Crag'),
    story: tx('峡谷顶上悬着几块风化的巨石，只差一根撬棍。', 'Weathered boulders hang over the gorge. All they need is a crowbar.'),
    how: tx('等敌军挤进崖下再撬。落石砸伤一片，最前面那块还会堵路。', 'Wait until they crowd below the cliff. The rocks crush a group and the first one blocks the road.'),
    acts: [act('pry', tx('撬动巨石', 'Pry it loose'), tx('落下三块巨石，每块打掉 65% 生命，堵路 10 秒', 'Three boulders, 65% of health each, road blocked for 10 s'),
      { work: 1.3, cool: 68, span: [-4.4, 4.4], deeds: [{ do: 'fall', what: 'boulder', at: [-2.8, 0, 2.8], r: 1.7, hit: .65, gap: .32, stun: 1, hold: 10 }] })],
    spots: [spot(.44, 1.45, [p('crag', 0, -.55, { s: .82, j: ['root'] }), p('boulder', -.05, -.5, { y: 2.35, s: .72, on: 'ready' }), p('lever', .95, .55, { rot: -.5 })])] },
  17: { id: 'burning-bales', family: 'lever', color: '#ffb04a', play: { kind: 'lever' }, name: tx('火草垛', 'Burning Bales'),
    story: tx('麦农把没来得及收的草垛堆在坡上，留了一支火把给你。', 'The farmers left their unsold bales on the slope, and a torch for you.'),
    how: tx('点着草垛推下坡，撞到的敌人会烧上几秒。', 'Light them and push. Whoever they hit keeps burning for a while.'),
    acts: [act('light', tx('点燃草垛', 'Light the bales'), tx('四个火草垛滚过 16 米路面，撞掉 24% 生命，再烧掉 26%', 'Four bales roll 16 m: 24% of health, then 26% more by fire'),
      { work: 1.2, cool: 58, span: [-16, 0], deeds: [{ do: 'roll', what: 'bale', n: 4, hit: .24, burn: .26, mass: 6, reach: 16, speed: 7, gap: .55 }] })],
    spots: [spot(.62, 1.4, [p('bale', -.6, -.35, { y: .62, on: 'ready' }), p('bale', .62, -.4, { y: .62, on: 'ready' }), p('bale', 0, -.38, { y: 1.62, on: 'ready' }), p('campfire', .75, .75, { s: .6 }), p('haystack', -.95, .6, { s: .75 })])] },
  18: { id: 'mercenary-stall', family: 'ally', color: '#ffd27a', play: { kind: 'lever' }, name: tx('佣兵摊位', 'Mercenary Stall'),
    story: tx('集市上有三队老兵在等雇主，只有一支肯为你留下。', 'Three veteran crews are waiting for work in the market. Only one can stay with you.'),
    how: tx('看清敌情再挑。他们自带满级塔，立在摊位旁，不占你的塔位。', 'Read the enemy first. They bring a full tower of their own and take none of your pads.'),
    acts: [act('archers', tx('雇弓手队', 'Hire archers'), tx('4 级箭塔，神射手专精', 'Level 4 Archer Tower, Marksmen'), { cost: 250, uses: 1, deeds: [{ do: 'guard', tower: 'archer', level: 4, spec: 'marksman' }] }),
      act('mages', tx('雇法师团', 'Hire mages'), tx('4 级魔法塔，奥术专精', 'Level 4 Mage Tower, Arcane Sanctum'), { cost: 280, uses: 1, deeds: [{ do: 'guard', tower: 'mage', level: 4, spec: 'arcane' }] }),
      act('gunners', tx('雇炮兵班', 'Hire gunners'), tx('4 级炮塔，连发炮专精', 'Level 4 Cannon Tower, Gatling Cannon'), { cost: 270, uses: 1, deeds: [{ do: 'guard', tower: 'cannon', level: 4, spec: 'gatling' }] })],
    spots: [spot(.56, 1.2, [p('stall', 0, 0, { s: .9 }), p('signpost', 1.05, .5, { s: .8 })], { pad: true })] },
  19: { id: 'three-bells', family: 'riddle', color: '#ffe08a', name: tx('三时钟', 'The Three Bells'),
    play: { kind: 'order', marks: ['dawn', 'noon', 'dusk'], keep: 0 },
    story: tx('三口钟管着教区的早、中、晚。敲对次序，全城的钟都会应和。', 'Three bells keep morning, noon and evening. Ring them in turn and the whole close answers.'),
    how: tx('钟架上刻着日头：按从日出到日落的次序敲。敲错要重来。', 'The sun is carved on each frame. Ring from sunrise to sunset; a wrong one starts over.'),
    acts: [act('ring', tx('敲钟', 'Ring it'), tx('按日出、正午、日落的次序敲响三口钟', 'Ring dawn, noon and dusk in that order'), { work: .5, when: 'unsolved' }),
      act('toll', tx('齐鸣', 'Toll them all'), tx('钟声震晕全场敌人 2.6 秒，会飞的也算', 'Stuns every foe on the map for 2.6 s, flyers too'),
        { work: .9, cool: 66, when: 'solved', deeds: [{ do: 'daze', what: 'bell', r: 0, stun: 2.6, air: true }] })],
    spots: [.26, .5, .74].map(at => spot(at, 1.05, [p('bell')])) },
  20: { id: 'portcullis', family: 'lever', color: '#9fb6d8', play: { kind: 'lever' }, name: tx('千斤闸', 'The Portcullis'),
    story: tx('内城的旧闸门还吊在路中间，绞盘上了油，一松就落。', 'The old gate of the keep still hangs over the road, its winch freshly oiled.'),
    how: tx('松开绞盘，闸门砸下来把敌军截成两段。', 'Let go of the winch and the gate cuts the column in two.'),
    acts: [act('drop', tx('放下闸门', 'Drop the gate'), tx('砸掉闸下敌人 60% 生命，断路 14 秒', '60% of health to whoever stands below, road shut for 14 s'),
      { work: 1.1, cool: 72, span: [-2, 1.2], deeds: [{ do: 'gate', what: 'portcullis', hold: 14, hit: .6 }] })],
    spots: [spot(.55, 1, [p('windlass', 0, 0)], { over: [p('portcullis')] })] },
  21: { id: 'reed-tortoise', family: 'beast', color: '#8fe0a4', play: { kind: 'seek' }, name: tx('芦苇灵龟', 'Tortoise in the Reeds'),
    story: tx('浅滩里住着一只活了千年的灵龟，怕吵，躲在某一丛芦苇里。', 'A thousand-year-old tortoise lives in the shallows. It dislikes noise and hides in one of the reed beds.'),
    how: tx('拨开芦苇找它，扑空时水纹会告诉你远近。找到后可以用金币换祝福。', 'Part the reeds. If you miss, the ripples tell how near it was. Once found it trades blessings for gold.'),
    acts: [act('part', tx('拨开芦苇', 'Part the reeds'), tx('看看灵龟在不在这一丛', 'See whether it hides here'), { work: .7, when: 'unsolved' }),
      act('life', tx('长寿', 'Long Life'), tx('堡垒生命加 2', '+2 lives'), { cost: 130, dearer: 60, uses: 3, when: 'solved', deeds: [{ do: 'lives', n: 2 }] }),
      act('calm', tx('龟息', 'Slow Breath'), tx('全场敌人变慢一半，10 秒', 'All foes at half speed for 10 s'), { cost: 90, dearer: 20, cool: 42, when: 'solved', deeds: [{ do: 'daze', what: 'turtle', r: 0, slow: [.5, 10], air: true }] })],
    spots: [.2, .42, .62, .82].map(at => spot(at, .95, [p('reeds', -.4, -.2, { s: 1.15 }), p('reeds', .35, -.35, { s: 1 }), p('reeds', .1, .4, { s: .85 }), p('tortoise', 0, 0, { s: .52, on: 'lit' })])) },
  22: { id: 'crocodile-ford', family: 'lever', color: '#a9d36a', play: { kind: 'lever' }, name: tx('喂鳄鱼', 'Feed the Crocodile'),
    story: tx('渡口的老鳄鱼只认肉腥味，你往哪儿扔，它就往哪儿扑。', 'The old crocodile at the ford follows the smell of meat, wherever you throw it.'),
    how: tx('敌军过渡口时扔块肉，它会一口吞掉最壮的那个。喂得越多，它越挑嘴。', 'Throw meat while they cross: it swallows the strongest one whole. The more you feed it, the pickier it gets.'),
    acts: [act('feed', tx('扔一块肉', 'Throw some meat'), tx('吞掉渡口里最壮的敌人，首领只咬掉一块', 'Swallows the strongest foe at the ford; bosses only lose a bite'),
      { cost: 45, dearer: 12, cool: 24, span: [-4, 4], deeds: [{ do: 'bolt', what: 'bite', n: 1, hit: 1, r: 4 }] })],
    spots: [spot(.48, 1.55, [p('crocodile', 0, 0, { rot: .5, s: .9 })])] },
  23: { id: 'rotten-pier', family: 'lever', color: '#c9a36a', play: { kind: 'lever' }, name: tx('断栈桥', 'Cut the Pier'),
    story: tx('这段栈桥全靠几根烂绳子吊着，修桥的工匠就在旁边等着。', 'A few rotten ropes hold this stretch of the pier. The carpenters stand ready to mend it.'),
    how: tx('砍断绳子，桥上的敌人掉进水里再爬回来。桥修好前谁也过不去。', 'Cut the ropes and everybody on it goes for a swim. Nobody crosses until it is mended.'),
    acts: [act('cut', tx('砍断绳索', 'Cut the ropes'), tx('打掉 40% 生命并冲回 9 米，断桥 7 秒', '40% of health, washed back 9 m, bridge out for 7 s'),
      { work: 1, cool: 66, span: [-4, 4], deeds: [{ do: 'sweep', what: 'collapse', from: -4, to: 4, push: 9, hit: .4, stun: 1.2, finish: .2 }, { do: 'gate', what: 'gap', hold: 7, hit: 0 }] })],
    spots: [spot(.5, .95, [p('windlass', 0, 0, { s: .9 }), p('logs', .9, .5, { s: .7 })])] },
  24: { id: 'breathing-isle', family: 'beast', color: '#7ff0c8', play: { kind: 'moment', period: 4.6, window: 1.1, wants: 3 }, name: tx('巨龟之息', 'The Breathing Isle'),
    story: tx('脚下的小岛是一只巨龟的背。它吸气时，龟壳上的符文会亮。', 'The island is the back of a giant tortoise. When it breathes in, the runes on its shell light up.'),
    how: tx('等符文亮起的那一下去拍。第一次要拍准三回才能叫醒它，之后一回就够。', 'Knock while the rune is lit. Three good knocks wake it the first time, after that one is enough.'),
    acts: [act('knock', tx('拍醒它', 'Knock'), tx('巨龟翻身：全场地面敌人震退 7 米，晕 1.4 秒', 'It turns over: all ground foes thrown back 7 m and stunned for 1.4 s'),
      { work: .15, cool: 64, deeds: [{ do: 'sweep', what: 'quake', from: 0, to: 0, all: true, push: 7, hit: .08, stun: 1.4 }] })],
    spots: [spot(.52, 1, [p('runestone')], { mark: 'north' })] },
  25: { id: 'log-slide', family: 'lever', color: '#d29a5c', play: { kind: 'lever' }, name: tx('滚木坡', 'Log Slide'),
    story: tx('伐木工把一冬的木头都码在坡顶，两根桩子拦着。', 'A winter of timber is stacked at the top of the slope behind two stakes.'),
    how: tx('拔掉木桩，圆木顺着路碾过去。敌人越密，碾倒的越多。', 'Pull the stakes and the logs roll down the road. The denser the crowd, the better.'),
    acts: [act('loose', tx('放滚木', 'Loose the logs'), tx('五根圆木滚过 18 米路面，每根撞掉 38% 生命', 'Five logs roll 18 m, 38% of health each'),
      { work: 1.1, cool: 60, span: [-18, 0], deeds: [{ do: 'roll', what: 'log', n: 5, hit: .38, mass: 6, reach: 18, speed: 8, gap: .5, stun: .4 }] })],
    spots: [spot(.66, 1.5, [p('lograck', 0, 0), ...([[.523, .58, 225], [.642, .02, 225], [.76, -.535, 345], [1.065, .405, 45], [1.184, -.153, 345]] as const)
      .map(([y, z, turn]) => p('log', 0, z, { y, roll: turn * Math.PI / 180, on: 'ready' }))])] },
  26: { id: 'thin-ice', family: 'lever', color: '#a8e6ff', play: { kind: 'lever' }, name: tx('凿冰', 'Thin Ice'),
    story: tx('渡口的冰面有两处特别薄，当地人拿红旗标了出来。', 'The ice of the ferry is thin in two places. The locals marked them with flags.'),
    how: tx('敌人踩上去再凿。掉进冰窟的敌人爬出来也冻得走不快。', 'Break it while they stand on it. Whoever climbs out is too cold to walk fast.'),
    acts: [act('break', tx('凿开冰面', 'Break the ice'), tx('打掉 45% 生命，寒气拖慢后来的敌人 7 秒', '45% of health, and the cold slows those behind for 7 s'),
      { work: .8, cool: 52, span: [-2.2, 2.2], deeds: [{ do: 'fall', what: 'icehole', at: [0], r: 2.3, hit: .45, stun: 1 }, { do: 'flood', what: 'cold', from: -2.4, to: 2.4, dur: 7, slow: .5 }] })],
    spots: [.36, .68].map(at => spot(at, .8, [p('lever', 0, 0), p('flag', .7, .35, { s: .8 })])) },
  27: { id: 'aurora-pillars', family: 'riddle', color: '#7dffcf', play: { kind: 'lamps', keep: 42 }, name: tx('极光柱', 'Aurora Pillars'),
    story: tx('三根冰柱能把极光引下来，但它们互相牵着，动一根，挨着的也会变。', 'Three pillars can draw down the aurora, but they are linked: touch one and its neighbours change too.'),
    how: tx('让三根柱子同时亮。极光照着的时候，所有塔都打得更快。', 'Get all three to shine at once. While the aurora lasts, every tower fires faster.'),
    acts: [act('touch', tx('触碰冰柱', 'Touch the pillar'), tx('这根和挨着它的都会明暗互换。全亮后塔的射速加 35%，42 秒', 'Switches this one and its neighbours. All lit: towers fire 35% faster for 42 s'), { work: .4, deeds: [{ do: 'bless', rate: 1.35, t: 42 }] })],
    spots: [.28, .52, .76].map(at => spot(at, .85, [p('brazier', 0, 0, { c: '#cfeaff' })])) },
  28: { id: 'ore-carts', family: 'lever', color: '#8fd0ff', play: { kind: 'load', max: 5 }, name: tx('矿车', 'Ore Cart'),
    story: tx('矿坑口停着一辆矿车，轨道正对着敌军来的路。', 'An ore cart stands at the mouth of the pit, its rails facing the road they come by.'),
    how: tx('一铲一铲往里装，装得越满撞得越狠。什么时候松闸由你定。', 'Load it shovel by shovel. The fuller it is, the harder it hits. You choose when to let go.'),
    acts: [act('load', tx('装一铲矿', 'Load a shovel'), tx('最多装五铲', 'Five shovels at most'), { work: 1 }),
      act('go', tx('松开车闸', 'Release the brake'), tx('冲过 20 米路面，每铲矿让撞击多打掉 17% 生命', 'Runs 20 m; each shovel adds 17% of health to the blow'),
        { work: .5, cool: 14, span: [-20, 0], deeds: [{ do: 'roll', what: 'cart', n: 1, hit: .17, mass: 4, reach: 20, speed: 10, gap: 0, stun: .8 }] })],
    spots: [spot(.6, 1.25, [p('minecart', 0, .1, { on: 'ready' }), p('crystal', -.95, -.55, { s: .7 }), p('rock', .95, -.5, { s: .5 })])] },
  29: { id: 'sunset-statues', family: 'riddle', color: '#ffb46a', play: { kind: 'dials', sides: 4 }, name: tx('望日石像', 'Statues of the Setting Sun'),
    story: tx('三尊石像曾一起望着落日。风沙把它们吹偏了。', 'Three statues once watched the sun go down together. The sand has turned them away.'),
    how: tx('把石像都转向落日（地图左边），神庙的金库会打开，落日之光也归你用。', 'Turn them all to the sunset, on the left of the map. The vault opens and the light of the setting sun is yours.'),
    acts: [act('turn', tx('转动石像', 'Turn the statue'), tx('每次转四分之一圈，三尊都对了得 {120} 金币', 'A quarter turn each time; all three right pay {120} gold'), { work: .45, when: 'unsolved', deeds: [{ do: 'gold', n: 120 }] }),
      act('beam', tx('引来落日', 'Call the sunset'), tx('光束扫过 11 米路面 5 秒，每秒烧掉 8% 生命', 'Light burns 11 m of road for 5 s, 8% of health a second'),
        { work: .8, cool: 62, when: 'solved', span: [-5.5, 5.5], deeds: [{ do: 'flood', what: 'sun', from: -5.5, to: 5.5, dur: 5, burn: .08, air: true }] })],
    spots: [.3, .52, .74].map(at => spot(at, .85, [p('statue', 0, 0, { s: .85 })])) },
  30: { id: 'monkey-troop', family: 'beast', color: '#ffd86a', play: { kind: 'lever' }, name: tx('猴群', 'Monkey Troop'),
    story: tx('椰林里的猴子记仇也记恩，请它们吃香蕉，它们就替你扔椰子。', 'The monkeys of the grove remember a favour. Treat them to bananas and they throw coconuts for you.'),
    how: tx('椰子砸谁全看猴子心情，天上地下都不放过。', 'They throw at whomever they like, on the ground or in the air.'),
    acts: [act('treat', tx('请吃香蕉', 'Treat them'), tx('10 秒里砸下 22 个椰子，每个打掉 14% 生命并砸晕', '22 coconuts in 10 s, 14% of health each, and a daze'),
      { cost: 55, dearer: 10, cool: 38, span: [-7, 7], deeds: [{ do: 'rain', what: 'coconut', n: 22, every: .45, hit: .14, r: 7.5, stun: .5 }] })],
    spots: [spot(.54, 1.2, [p('palm', -.35, -.45, { s: 1 }), p('monkey', .5, .25), p('monkey', -.55, .5, { rot: .6, s: .9 }), p('monkey', .05, -.05, { rot: -.5, s: .85 })])] },
  31: { id: 'stone-dominoes', family: 'lever', color: '#e8c79a', play: { kind: 'domino', gap: .75 }, name: tx('石柱连倒', 'Stone Dominoes'),
    story: tx('海风把石柱掏空了根，它们一根挨着一根，正好排在路边。', 'The sea wind has hollowed the pillars. They stand in a row along the road.'),
    how: tx('推倒一根，它会撞倒后面还立着的。从哪根推起，决定砸到哪一段。', 'Push one and it knocks over those still standing behind it. Where you start decides which stretch is hit.'),
    acts: [act('push', tx('推倒石柱', 'Push it over'), tx('每根砸掉 50% 生命，并撞倒下一根', '50% of health each, and it topples the next'),
      { work: 1, cool: 74, span: [-1.9, 1.9], deeds: [{ do: 'fall', what: 'pillar', at: [0], r: 1.9, hit: .5, stun: .9 }] })],
    spots: [.42, .52, .62].map(at => spot(at, .85, [p('hoodoo', 0, 0, { s: .72, on: 'ready' }), p('pillar', 0, 0, { s: .7, on: 'cool' })])) },
  32: { id: 'tide-obelisk', family: 'lever', color: '#74e0ff', play: { kind: 'tide', low: 15, high: 18, max: 4 }, name: tx('潮汐方尖碑', 'Obelisk of the Tides'),
    story: tx('方尖碑只在退潮时露出基座，那是唯一能碰到它的时候。', 'Only at low tide does the obelisk show its base. That is the only time to touch it.'),
    how: tx('趁退潮多充几次能，攒够了随时可以放。涨潮时碰不到，但不会丢。', 'Charge it while the tide is out, release it whenever you like. High tide hides it but takes nothing away.'),
    acts: [act('charge', tx('充能', 'Charge'), tx('每格多劈两个最壮的敌人，最多四格', 'Each charge strikes two more of the strongest foes, four at most'), { work: 1 }),
      act('fire', tx('释放', 'Release'), tx('每格劈两道光，每道打掉 45% 生命', 'Two rays a charge, 45% of health each'), { cool: 6, deeds: [{ do: 'bolt', what: 'ray', n: 2, hit: .45, r: 0, air: true }] })],
    spots: [spot(.5, .95, [p('obelisk', 0, 0, { s: .95 })], { mark: 'thunder' })] },
  33: { id: 'penguin-slide', family: 'beast', color: '#bfe8ff', play: { kind: 'lever' }, name: tx('企鹅冲锋', 'Penguin Slide'),
    story: tx('一群企鹅在坡上排队，等人喊开饭。鱼往下一扔，它们就跟着滑。', 'The penguins queue on the slope for dinner. Throw a fish down and they slide after it.'),
    how: tx('企鹅不怎么疼，但能把整队敌人撞回去。', 'They hardly hurt, but they knock a whole column back.'),
    acts: [act('fish', tx('扔鱼', 'Throw the fish'), tx('七只企鹅滑过 17 米，每只把敌人撞退 2.6 米', 'Seven penguins slide 17 m, each knocks foes back 2.6 m'),
      { cost: 50, dearer: 8, cool: 34, span: [-17, 0], deeds: [{ do: 'roll', what: 'penguin', n: 7, hit: .09, mass: 99, reach: 17, speed: 8.5, gap: .35, push: 2.6, stun: .7 }] })],
    spots: [spot(.68, 1.2, [p('penguin', -.5, 0, { s: 1.15 }), p('penguin', .15, .35, { rot: .5, s: 1.05 }), p('penguin', .6, -.2, { rot: -.4, s: 1.15 }), p('penguin', -.1, -.5, { s: 1 }), p('signpost', -.95, .45, { s: .7 })])] },
  34: { id: 'pirate-guns', family: 'ally', color: '#ffb27a', play: { kind: 'lever' }, name: tx('海盗旧炮', 'The Pirates\' Old Guns'),
    story: tx('码头留着两门海盗的旧炮，看炮的老水手开价公道。', 'Two old pirate guns are left on the docks, and the sailor who minds them asks a fair price.'),
    how: tx('一门守前段，一门守后段。买下的炮自己会打，还能下令齐射。', 'One covers the front, one the rear. Once bought they fire by themselves, and can be told to give a broadside.'),
    acts: [act('buy', tx('买下火炮', 'Buy the gun'), tx('4 级炮塔，攻城炮专精，立在旁边', 'Level 4 Cannon Tower beside it, Siege Mortar'), { cost: 260, uses: 1, deeds: [{ do: 'guard', tower: 'cannon', level: 4, spec: 'siege' }] }),
      act('broadside', tx('齐射', 'Broadside'), tx('九发炮弹轰这一段路，每发打掉 13% 生命', 'Nine shells on this stretch, 13% of health each'),
        { cool: 48, when: 'manned', span: [-6, 6], deeds: [{ do: 'rain', what: 'shell', n: 9, every: .26, hit: .13, r: 6 }] })],
    spots: [.34, .7].map(at => spot(at, 1, [p('kegs', 0, 0, { s: .85 }), p('flag', .8, -.4)], { pad: true })) },
  35: { id: 'talking-chests', family: 'riddle', color: '#ffd45e', play: { kind: 'casket', waves: 4 }, name: tx('会说话的宝箱', 'Talking Chests'),
    story: tx('沉船里冲上来三只箱子，盖上刻着字。船长日志写着：三句话里只有一句是真的。', 'Three chests washed up from the wreck, each with a line on its lid. The log says only one of the three lines is true.'),
    how: tx('三句话里只有一句是真的。一只装着金币，一只是空的，一只有诅咒，每回只许开一只。每四波冲上来新的三只。', 'Only one of the three lines is true. One chest holds gold, one is empty, one is cursed, and you may open only one. Three new ones wash up every four waves.'),
    acts: [act('open', tx('打开宝箱', 'Open the chest'), tx('开对了得 {320} 金币，诅咒会放出一队骷髅', 'The right one holds {320} gold; the curse lets out a band of skeletons'), { work: .8, deeds: [{ do: 'gold', n: 320 }, { do: 'wake', kind: 'skeleton', n: 5 }] })],
    spots: (['one', 'two', 'three'] as const).map((mark, i) => spot(.3 + i * .2, .8, [p('chest', 0, 0, { s: 1.15 })], { mark })) },
  36: { id: 'powder-store', family: 'lever', color: '#ff8a5a', play: { kind: 'lever' }, name: tx('火药桶', 'Powder Kegs'),
    story: tx('要塞撤退时来不及搬走三堆火药，引信还是干的。', 'The garrison left three stacks of powder behind. The fuses are still dry.'),
    how: tx('点火到爆炸有两秒半，得提前算好敌人走到哪儿。', 'The fuse burns for two and a half seconds. Work out where they will be by then.'),
    acts: [act('fuse', tx('点燃引信', 'Light the fuse'), tx('2.5 秒后炸掉附近敌人 70% 生命', 'After 2.5 s: 70% of health to all nearby'),
      { work: .5, cool: 78, span: [-3, 3], deeds: [{ do: 'fall', what: 'blast', at: [0], r: 3, hit: .7, delay: 2.5, stun: 1 }] })],
    spots: [.28, .5, .72].map(at => spot(at, .95, [p('kegs', 0, 0, { on: 'ready' }), p('logs', 0, 0, { s: .6, on: 'cool' })])) },
  37: { id: 'glowstones', family: 'lever', color: '#9dffb0', play: { kind: 'light', t: 22 }, name: tx('萤石灯', 'Glowstones'),
    story: tx('洞口的萤石敲一下会亮上一阵，谁也别想在光底下藏身。', 'Strike a glowstone and it shines for a while. Nobody hides in that light.'),
    how: tx('光圈里的敌人受伤加三成，影行者也会现形。哪段在打，就点哪盏。', 'Foes in the light take 30% more damage and night walkers show themselves. Light the stretch you fight on.'),
    acts: [act('strike', tx('敲亮萤石', 'Strike it'), tx('照亮 5.5 米内 22 秒，受伤加 30%', 'Lights 5.5 m for 22 s, +30% damage taken'), { work: .6, cool: 46, span: [-5.5, 5.5] })],
    spots: [.28, .52, .76].map(at => spot(at, .85, [p('crystal', 0, 0, { s: 1.35, c: '#7dffa8' }), p('crystal', .55, .3, { s: .7, c: '#7dffa8' })])) },
  38: { id: 'singing-crystals', family: 'riddle', color: '#d59bff', play: { kind: 'tune', notes: 4, keep: 72 }, name: tx('鸣晶', 'Singing Crystals'),
    story: tx('矿道里的晶石会唱歌。跟着唱对了，整条矿脉都会一起响。', 'The crystals of the tunnels sing. Sing their song back and the whole vein joins in.'),
    how: tx('先听它们亮起的次序，再照样敲一遍。随时可以重听。', 'Watch the order they light up in, then strike them the same way. You can always hear it again.'),
    acts: [act('strike', tx('敲响晶石', 'Strike it'), tx('按旋律敲对四下，全场敌人掉 18% 生命，克制塔的本事失灵 9 秒', 'Four right notes: 18% of health to all foes, and their arts against towers fail for 9 s'),
        { work: .3, deeds: [{ do: 'bare', t: 9, hit: .18 }] }),
      act('listen', tx('再听一遍', 'Hear it again'), tx('从头播放旋律', 'Plays the tune from the start'))],
    spots: ([['#ff8fb8', .26], ['#ffd76a', .44], ['#7fe8ff', .62], ['#b58cff', .8]] as const).map(([c, at]) => spot(at, .8, [p('crystal', 0, 0, { s: 1.5, c }), p('crystal', -.5, .3, { s: .7, c })])) },
  39: { id: 'bribed-goblins', family: 'ally', color: '#a6e25f', play: { kind: 'lever' }, name: tx('收买哥布林', 'Bribed Goblins'),
    story: tx('这帮哥布林谁给钱帮谁。对面军营的伙食也归他们管。', 'These goblins work for whoever pays. They also cook for the camp across the field.'),
    how: tx('一边是使坏，一边是干活，两样都收钱。', 'Mischief on one side, honest work on the other. Both cost money.'),
    acts: [act('mischief', tx('给他们下泻药', 'Spoil their stew'), tx('下一波敌人只剩 72% 生命', 'The next wave comes with 72% of its health'), { cost: 110, dearer: 25, cool: 40, deeds: [{ do: 'sabotage', hp: .72 }] }),
      act('bombers', tx('雇爆破手', 'Hire the bombers'), tx('4 级炸弹塔，巨型炸药专精，立在营地旁', 'Level 4 Bomb Tower beside the camp, Big Bombs'), { cost: 270, uses: 1, deeds: [{ do: 'guard', tower: 'bomb', level: 4, spec: 'dynamite' }] })],
    spots: [spot(.5, 1.25, [p('tent', -.35, -.4, { s: 1 }), p('goblin', .55, .35), p('goblin', -.45, .75, { rot: .7 }), p('campfire', .2, .75, { s: .5 })], { pad: true })] },
  40: { id: 'abyss-lift', family: 'works', color: '#ffcf8a', play: { kind: 'lever' }, name: tx('深渊升降梯', 'The Abyss Lift'),
    story: tx('底下的矮人矿工听见打仗，正等着人把他们拉上来。可升降梯一次只能装一样。', 'The dwarves below heard the fighting and want to come up. The lift takes one load at a time.'),
    how: tx('要人还是要矿？每次运上来都要重新放绳子。', 'Men or ore? The cable has to be let down again after every trip.'),
    acts: [act('miners', tx('接矿工', 'Bring up miners'), tx('五个矿工上来守路 34 秒', 'Five miners hold the road for 34 s'), { cost: 70, cool: 40, span: [-2, 2], deeds: [{ do: 'squad', model: 'footman', n: 5, hp: 300, dmg: [22, 34], life: 34, armor: .35, tint: '#ffb35a', scale: .92 }] }),
      act('ore', tx('吊矿石', 'Bring up ore'), tx('卖得 {75} 金币', 'Worth {75} gold'), { cool: 40, deeds: [{ do: 'gold', n: 75 }] })],
    spots: [spot(.5, 1.7, [p('lift', 0, 0, { s: .82 })])] },
  41: { id: 'steam-vents', family: 'lever', color: '#ffb38a', play: { kind: 'pressure', full: 46, hold: 12 }, name: tx('蒸汽喷口', 'Steam Vents'),
    story: tx('地火一直在烧水，铁盖压得越久，底下憋得越凶。', 'The fire below keeps boiling. The longer the lid stays on, the angrier it gets.'),
    how: tx('压力越高喷得越狠。憋满后只撑得住 12 秒，过了就自己泄光。', 'More pressure, bigger blast. At full it holds for 12 seconds, then blows off for nothing.'),
    acts: [act('vent', tx('掀开铁盖', 'Throw the lid'), tx('满压时打掉 62% 生命，并掀退 5 米', 'At full pressure: 62% of health and thrown back 5 m'), { work: .5, span: [-3, 3], deeds: [{ do: 'fall', what: 'steam', at: [0], r: 3, hit: .62, push: 5, stun: .8 }] })],
    spots: [.38, .66].map(at => spot(at, 1, [p('steamvent')])) },
  42: { id: 'drawbridge', family: 'lever', color: '#ff9a5a', play: { kind: 'lever' }, name: tx('熔岩吊桥', 'Drawbridge over the Lava'),
    story: tx('这座桥本来就是给守军留的后手，绞盘在你这边。', 'The bridge was built for this. The winch is on your side.'),
    how: tx('敌人走到桥中间再收桥。受了重伤的站不稳，会直接掉下去。', 'Raise it while they are halfway. The badly wounded lose their footing and fall.'),
    acts: [act('raise', tx('收起吊桥', 'Raise the bridge'), tx('桥上敌人掉 45% 生命并甩回 6 米，断路 9 秒', '45% of health, thrown back 6 m, road cut for 9 s'),
      { work: 1.2, cool: 68, span: [-3.5, 3.5], deeds: [{ do: 'sweep', what: 'collapse', from: -3.5, to: 3.5, push: 6, hit: .45, stun: .8, finish: .25 }, { do: 'gate', what: 'gap', hold: 9, hit: 0 }] })],
    spots: [spot(.48, 1, [p('windlass', 0, 0)])] },
  43: { id: 'lava-sluice', family: 'lever', color: '#ff7a3a', play: { kind: 'lever' }, name: tx('熔岩闸', 'Lava Sluice'),
    story: tx('矿工用这道闸把熔岩引去熔矿。今天可以借来用用。', 'The miners lead lava to their furnace through this gate. Today it can go somewhere else.'),
    how: tx('放熔岩漫过一段路。火蜥蜴例外，它们泡在里面反而舒服。', 'Let it run over the road. Salamanders are the exception: they enjoy the bath.'),
    acts: [act('open', tx('提起闸门', 'Lift the gate'), tx('熔岩漫过 10 米路面 7 秒，每秒烧掉 9% 生命', 'Lava covers 10 m of road for 7 s, 9% of health a second'),
      { work: 1.1, cool: 74, span: [-5.5, 4.5], deeds: [{ do: 'flood', what: 'lava', from: -5.5, to: 4.5, dur: 7, burn: .09, slow: .65 }] })],
    spots: [spot(.54, 1.35, [p('sluice', 0, 0, { c: '#ffb08a' })])] },
  44: { id: 'forge-golem', family: 'works', color: '#ffa04a', play: { kind: 'feed', stages: 3, ends: true }, name: tx('熔炉傀儡', 'The Forge Golem'),
    story: tx('锻炉里锁着一具没完工的傀儡，差的就是几炉好铁。', 'An unfinished golem is locked in the forge. All it lacks is a few good pours of iron.'),
    how: tx('投三炉铁把它铸完。它会下场打上一分钟，散架后再喂三炉又能重铸。', 'Three pours finish it. It fights for a minute, falls apart, and can be cast again.'),
    acts: [act('pour', tx('投一炉铁', 'Pour some iron'), tx('第三炉后傀儡下场，扛得住整队敌人 60 秒', 'After the third the golem comes out and holds a whole company for 60 s'),
      { cost: 70, dearer: 5, cool: 5, span: [-3, 3], deeds: [{ do: 'squad', model: 'golem', n: 1, hp: 2600, dmg: [120, 170], life: 60, armor: .5, tint: '#ffb27a', scale: 1.5, hold: 5 }] })],
    spots: [spot(.52, 1.75, [p('forge', 0, 0, { s: .85 }), p('golem', .95, 1, { s: .8, from: 1, c: '#c98a5a' })])] },
  45: { id: 'sulfur-wind', family: 'lever', color: '#e6e05a', play: { kind: 'wind', turn: 13 }, name: tx('看风放毒', 'Sulphur on the Wind'),
    story: tx('硫磺泉的毒雾跟着风走。风向标转到哪边，雾就往哪边飘。', 'The fumes of the springs go where the wind goes. The vane shows which way.'),
    how: tx('风每 13 秒转一次。等它对准敌人最多的那段路再开阀。', 'The wind turns every 13 seconds. Open the valve when it points at the busiest stretch.'),
    acts: [act('open', tx('打开阀门', 'Open the valve'), tx('毒雾盖住风口那段路 9 秒，每秒毒掉 6% 生命', 'Fumes cover the stretch downwind for 9 s, 6% of health a second'),
      { work: .6, cool: 44, deeds: [{ do: 'flood', what: 'sulfur', from: -4.5, to: 4.5, dur: 9, burn: .06, slow: .75 }] })],
    spots: [spot(.5, 1.25, [p('steamvent', -.35, .15, { s: .85 }), p('windvane', .85, -.45, { s: .95 })])] },
  46: { id: 'burning-homes', family: 'rescue', color: '#ffb0a0', play: { kind: 'rescue', waves: [5, 9, 13] }, name: tx('火场救人', 'Burning Homes'),
    story: tx('三户人家困在着火的屋里。救出来的人都愿意留下帮忙。', 'Three families are trapped in burning houses. Whoever you save will stay and help.'),
    how: tx('房子撑不了太久，头顶的火圈就是剩下的时间。救一家，得一份帮手。', 'The houses will not last; the ring of fire shows how long. Every family you save helps in its own way.'),
    acts: [act('save', tx('冲进去救人', 'Get them out'), tx('救人要 2 秒', 'Takes 2 seconds'), { work: 2, uses: 1 })],
    spots: [
      spot(.24, 1.35, [p('house', 0, 0, { s: .72 })], { name: tx('猎户家', 'The hunters'), pad: true, acts: [act('save', tx('救出猎户', 'Save the hunters'), tx('他们在旁边立起 4 级箭塔，游侠连射专精', 'They raise a level 4 Archer Tower beside it, Rangers'), { work: 2, uses: 1, deeds: [{ do: 'guard', tower: 'archer', level: 4, spec: 'ranger' }] })] }),
      spot(.5, 1.35, [p('house', 0, 0, { s: .72 })], { name: tx('铁匠家', 'The smiths'), acts: [act('save', tx('救出铁匠', 'Save the smiths'), tx('此后所有塔的伤害加 8%', 'All towers deal 8% more from now on'), { work: 2, uses: 1, deeds: [{ do: 'bless', dmg: 1.08 }] })] }),
      spot(.76, 1.35, [p('house', 0, 0, { s: .72 })], { name: tx('药师家', 'The healers'), acts: [act('save', tx('救出药师', 'Save the healers'), tx('堡垒生命加 4，英雄回满', '+4 lives, the hero is healed'), { work: 2, uses: 1, deeds: [{ do: 'lives', n: 4 }, { do: 'mend', heal: 1 }] })] })] },
  47: { id: 'gold-caster', family: 'works', color: '#ffd84a', play: { kind: 'invest', pay: 1.65, waves: 2 }, name: tx('铸金坊', 'The Gold Caster'),
    story: tx('铸金师傅愿意拿你的金币入股，两波之后连本带利还你。', 'The caster will take your gold into the melt and pay it back with interest after two waves.'),
    how: tx('这两波里漏过敌人，师傅就吓跑了，只退本钱。', 'Let anyone through in those two waves and he takes fright: you only get back what you put in.'),
    acts: [act('put', tx('入股', 'Invest'), tx('两波没有漏怪，还你 1.65 倍', 'Two waves without a leak pay 1.65 times'), { cost: 150, dearer: 30 })],
    spots: [spot(.6, 1.3, [p('ladle', 0, 0, { s: .85 }), p('chest', .85, .75, { s: .6, still: true })])] },
  48: { id: 'phoenix-egg', family: 'beast', color: '#ff8a4a', play: { kind: 'feed', stages: 3, every: 19 }, name: tx('孵凤凰', 'Hatch the Phoenix'),
    story: tx('巢里剩着一枚凤凰蛋，火再旺些就能孵出来。', 'One phoenix egg is left in the nest. A hotter fire would hatch it.'),
    how: tx('添三次火，每次隔一会儿。孵出来后，它每隔一阵就去烧敌人最多的那段路。', 'Feed the fire three times, with a pause between. Once hatched it keeps burning the busiest stretch of road.'),
    acts: [act('stoke', tx('添火', 'Feed the fire'), tx('第三次后凤凰破壳，每 19 秒喷一次火', 'After the third it hatches and breathes fire every 19 s'),
      { cost: 90, dearer: 20, cool: 15, deeds: [{ do: 'flood', what: 'birdfire', from: -5, to: 5, dur: 3.2, burn: .075, air: true }] })],
    spots: [spot(.5, 1.25, [p('bigegg', 0, 0, { j: ['root'] }), p('bigegg', 0, 0, { j: ['egg'], on: 'unsolved' })])] },
  49: { id: 'fireflies', family: 'riddle', color: '#d8ff7a', play: { kind: 'trace', stay: 13, want: 3, keep: 58 }, name: tx('追萤火', 'Follow the Fireflies'),
    story: tx('萤火虫记得宝藏埋在哪儿。跟紧它们，别跟丢。', 'The fireflies remember where the treasure lies. Follow them and do not lose them.'),
    how: tx('它们停下时追到跟前，它们会飞去下一处。连追三处就到地方了。', 'Catch up while they rest and they fly on. Three in a row and you are there.'),
    acts: [act('follow', tx('追过去', 'Follow'), tx('连追三处：挖出 {260} 金币，英雄技能全部就绪', 'Three in a row: {260} gold and all hero skills ready'), { work: .3, deeds: [{ do: 'gold', n: 260 }, { do: 'mend', heal: .5, cds: 0 }] })],
    spots: [.18, .36, .54, .7, .86].map(at => spot(at, .7, [p('stump', 0, 0, { s: 1.1 }), p('mushroom', .45, .25, { s: .7 })])) },
  50: { id: 'spore-choice', family: 'ally', color: '#ff9ad0', play: { kind: 'lever' }, name: tx('蘑菇村的孢子', 'Spores of the Mushroom Folk'),
    story: tx('蘑菇村民每次只肯摇一种孢子，摇完要歇一阵。', 'The mushroom folk will shake out one kind of spore at a time, and then they rest.'),
    how: tx('红的伤人，蓝的催眠，金的让敌人掉更多钱。看局面挑。', 'Red hurts, blue sends to sleep, gold makes them drop more coins. Choose what you need.'),
    acts: [act('red', tx('红孢子', 'Red spores'), tx('10 米路面 8 秒，每秒毒掉 6% 生命', '10 m of road for 8 s, 6% of health a second'), { cost: 60, cool: 42, span: [-5, 5], deeds: [{ do: 'flood', what: 'spore', from: -5, to: 5, dur: 8, burn: .06 }] }),
      act('blue', tx('蓝孢子', 'Blue spores'), tx('5 米内的敌人睡 3.2 秒', 'Foes within 5 m sleep for 3.2 s'), { cost: 60, cool: 42, span: [-5, 5], deeds: [{ do: 'daze', what: 'sleep', r: 5, stun: 3.2, air: true }] }),
      act('gold', tx('金孢子', 'Golden spores'), tx('15 秒内击杀金币翻倍', 'Double gold for kills for 15 s'), { cost: 40, cool: 42, deeds: [{ do: 'bless', bounty: 2, t: 15 }] })],
    spots: [spot(.52, 1.35, [p('mushhouse', 0, -.2, { s: .78 }), p('mushroom', .95, .6, { s: 1.1 }), p('mushroom', -.95, .65, { s: .9 })])] },
  51: { id: 'witch-brew', family: 'riddle', color: '#8dff7a', play: { kind: 'brew' }, name: tx('女巫的坩埚', 'The Witch\'s Cauldron'),
    story: tx('女巫出门了，坩埚还热着，架子上摆着四样料。', 'The witch is out, the cauldron is still hot, and four jars stand on the shelf.'),
    how: tx('任选两样下锅，熬出什么全看配对。六种药，试过的会记下来。', 'Drop in any two. The pair decides the brew. There are six, and those you have tried are written down.'),
    acts: [act('frog', tx('蛙腿', 'Frog leg'), tx('下锅', 'Into the pot'), { work: .3 }), act('toadstool', tx('毒蘑菇', 'Toadstool'), tx('下锅', 'Into the pot'), { work: .3 }),
      act('moongrass', tx('月光草', 'Moongrass'), tx('下锅', 'Into the pot'), { work: .3 }), act('scale', tx('龙鳞', 'Dragon scale'), tx('下锅', 'Into the pot'), { work: .3 })],
    spots: [spot(.52, 1.05, [p('cauldron')])] },
  52: { id: 'prism-beam', family: 'works', color: '#9af0ff', play: { kind: 'beam', burn: .075 }, name: tx('棱晶光束', 'The Prism'),
    story: tx('一束天光穿过晶簇，被这块棱晶折成了一道火线。', 'A shaft of daylight falls through the thicket, and this prism bends it into a line of fire.'),
    how: tx('光一直照着，你只管转棱晶，把它移到下一段路。', 'The light never stops. Turn the prism to move it to the next stretch.'),
    acts: [act('turn', tx('转动棱晶', 'Turn the prism'), tx('光束移到下一处，照到的敌人每秒掉 7.5% 生命', 'Moves the beam to the next place; 7.5% of health a second'), { work: .4 })],
    spots: [spot(.5, .95, [p('prism')])] },
  53: { id: 'echo-horn', family: 'lever', color: '#c9b8ff', play: { kind: 'lever' }, name: tx('回声号角', 'The Echoing Horn'),
    story: tx('长廊会把听见的声音再说一遍，号角能让它说得更响。', 'The gallery repeats whatever it hears, and the horn makes it say it louder.'),
    how: tx('先放一个英雄技能，再吹号角，长廊会在敌人最密的地方重放一次。', 'Use a hero skill, then blow the horn: the gallery repeats it where the crowd is thickest.'),
    acts: [act('blow', tx('吹响号角', 'Blow the horn'), tx('免费重放英雄上一个技能，不占冷却', 'Repeats the last hero skill for free, cooldown untouched'), { work: .7, cool: 38, deeds: [{ do: 'echo' }] })],
    spots: [spot(.54, 1.25, [p('echohorn', 0, 0, { s: .9 })])] },
  54: { id: 'mirror-lake', family: 'ally', color: '#a8f0ff', play: { kind: 'lever' }, name: tx('镜湖倒影', 'The Mirror Lake'),
    story: tx('湖水照得见塔的影子。往里投几枚金币，影子会站起来。', 'The lake holds the reflection of your towers. Throw in some gold and the reflection stands up.'),
    how: tx('倒影照着你最贵的那座塔来，等级和专精都一样，过一阵就散。', 'It copies your costliest tower, level and mastery included, and fades after a while.'),
    acts: [act('mirror', tx('唤起倒影', 'Raise the reflection'), tx('照搬你最贵的塔，站 36 秒', 'A copy of your costliest tower for 36 s'), { cost: 90, dearer: 10, cool: 58, deeds: [{ do: 'copy', life: 36 }] })],
    spots: [spot(.52, 1.05, [p('fountain', 0, 0, { s: .8 })], { pad: true })] },
  55: { id: 'rainbow-bridge', family: 'lever', color: '#ffb0f0', play: { kind: 'lever' }, name: tx('虹桥', 'The Rainbow Bridge'),
    story: tx('虹桥能通到别处，只是没人说得准它今天接到哪一头。', 'The rainbow leads somewhere else, though nobody can say where it ends today.'),
    how: tx('敌人踩上去再拨动棱光，他们会从起点重新走一遍。', 'Turn the light while they stand on it and they start their march all over again.'),
    acts: [act('shift', tx('拨动棱光', 'Turn the light'), tx('把这一段最多 9 个敌人送回起点，首领除外', 'Sends up to 9 foes on this stretch back to the start; not bosses'),
      { work: .9, cool: 72, span: [-3.5, 3.5], deeds: [{ do: 'back', n: 9, from: -3.5, to: 3.5 }] })],
    spots: [spot(.66, .95, [p('prism', 0, 0, { c: '#ffd0f4' })])] },
  56: { id: 'demon-core', family: 'lever', color: '#ff5a8a', play: { kind: 'channel', full: 5 }, name: tx('魔核', 'The Demon Core'),
    story: tx('塔底的魔核认主人：谁把手放上去，它就替谁积攒怒气。', 'The core below the tower obeys whoever lays a hand on it, and gathers anger for them.'),
    how: tx('英雄站着不动就在蓄力，随时可以放。贪过了头，它会炸到自己。', 'It charges while the hero stands there. Release it any time. Get greedy and it turns on you.'),
    acts: [act('gather', tx('注入怒气', 'Gather'), tx('蓄力约 5 秒到顶，再不放就过载：英雄被震晕，魔核停摆', 'Full in about 5 s; after that it overloads, stuns the hero and goes dark'), { work: 99 }),
      act('burst', tx('释放', 'Release'), tx('全场敌人掉血，满蓄力时 42% 生命', 'Hurts every foe, 42% of health at full charge'), { cool: 60, deeds: [{ do: 'bare', t: 0, hit: .42 }] })],
    spots: [spot(.52, 1.2, [p('core')])] },
  57: { id: 'white-deer', family: 'beast', color: '#fff0d0', play: { kind: 'wander', stay: 26, away: 38 }, name: tx('白鹿', 'The White Deer'),
    story: tx('枫林里的白鹿从不在一个地方久留。见到它的人都会走运。', 'The white deer of the maple garden never stays long. Whoever meets it is lucky.'),
    how: tx('它停下来的时候赶过去，挑一份祝福。它随后就走，过一阵换个地方出现。', 'Reach it while it rests and choose a blessing. Then it leaves, and shows up elsewhere later.'),
    acts: [act('might', tx('求胜', 'For victory'), tx('塔的伤害加 30%，25 秒', 'Towers deal 30% more for 25 s'), { work: .4, deeds: [{ do: 'bless', dmg: 1.3, t: 25 }] }),
      act('wealth', tx('求财', 'For wealth'), tx('得 {110} 金币', '{110} gold'), { work: .4, deeds: [{ do: 'gold', n: 110 }] }),
      act('peace', tx('求平安', 'For safety'), tx('堡垒生命加 2，英雄与士兵回满', '+2 lives; hero and soldiers healed'), { work: .4, deeds: [{ do: 'lives', n: 2 }, { do: 'mend', heal: 1 }] })],
    spots: [.2, .42, .62, .82].map(at => spot(at, .8, [p('maple', -.35, -.4, { s: .7 }), p('deer', .25, .15, { s: 1.6, c: '#ffffff', on: 'lit' })])) },
  58: { id: 'moon-dial', family: 'riddle', color: '#cfe0ff', name: tx('月相盘', 'The Moon Dial'),
    play: { kind: 'order', marks: ['newmoon', 'crescent', 'halfmoon', 'fullmoon'], keep: 60, turn: true },
    story: tx('广场的四块月石记着月亮怎么圆起来，又怎么缺下去。', 'Four moonstones on the plaza remember how the moon grows round and wanes again.'),
    how: tx('先从新月点到满月。月光歇了以后，下一回要倒着来。', 'First from the new moon to the full. When the moonlight has rested, the next time runs backwards.'),
    acts: [act('touch', tx('点亮月石', 'Touch the stone'), tx('四块全对：全场敌人慢一半，受伤加 20%，9 秒', 'All four right: every foe at half speed and +20% damage taken for 9 s'),
      { work: .35, deeds: [{ do: 'daze', what: 'moon', r: 0, slow: [.5, 9], air: true }, { do: 'mark', r: 0, amp: .2, t: 9 }] })],
    spots: [.22, .42, .62, .82].map(at => spot(at, .8, [p('runestone')])) },
  59: { id: 'foxfire', family: 'lever', color: '#8ab8ff', play: { kind: 'lever' }, name: tx('狐火引路', 'Foxfire'),
    story: tx('回廊里的狐火专带人走回头路。', 'The foxfire of the arcade is good at leading people back the way they came.'),
    how: tx('点起狐火，路过的敌人会迷迷糊糊跟着它往回走，首领不上当。', 'Light it and passing foes follow it back in a daze. Bosses do not fall for it.'),
    acts: [act('light', tx('点起狐火', 'Light the foxfire'), tx('9 米内的敌人掉头往回走 4 秒', 'Foes on 9 m of road turn back for 4 s'), { work: .5, cool: 50, span: [-4.5, 4.5], deeds: [{ do: 'lure', from: -4.5, to: 4.5, t: 4, pace: 1.5 }] })],
    spots: [.42, .72].map(at => spot(at, .75, [p('spiritlamp', 0, 0, { s: 1.15 }), p('grave', .55, .2, { s: .8 })])) },
  60: { id: 'nine-tailed-fox', family: 'beast', color: '#ffa8d8', play: { kind: 'friend' }, name: tx('九尾狐的买卖', 'Bargains with the Fox'),
    story: tx('狐冢的九尾狐什么都肯换，命也行。她只跟当面见过的人做生意。', 'The nine-tailed fox trades in anything, lives included. She deals only with those she has met.'),
    how: tx('先让英雄去见她一面，之后随时能谈。', 'Send the hero to meet her once. After that a word is enough.'),
    acts: [act('meet', tx('登门拜访', 'Pay a visit'), tx('见过面才好谈买卖', 'She has to see you first'), { work: 1, when: 'unsolved' }),
      act('sell', tx('以命换财', 'Lives for gold'), tx('失去 2 点生命，得 {170} 金币', 'Lose 2 lives, gain {170} gold'), { cool: 26, when: 'solved', deeds: [{ do: 'lives', n: -2 }, { do: 'gold', n: 170 }] }),
      act('buy', tx('以财换命', 'Gold for lives'), tx('堡垒生命加 2', '+2 lives'), { cost: 120, dearer: 45, cool: 26, when: 'solved', deeds: [{ do: 'lives', n: 2 }] }),
      act('dance', tx('请她起舞', 'Ask for a dance'), tx('全场敌人看呆 2.4 秒', 'Every foe stares for 2.4 s'), { cost: 70, dearer: 12, cool: 44, when: 'solved', deeds: [{ do: 'daze', what: 'fox', r: 0, stun: 2.4, air: true }] })],
    spots: [spot(.56, 1.3, [p('shrine', 0, -.6, { s: .75 }), p('foxspirit', 0, .45, { s: .5 })])] },
  61: { id: 'crossbow-posts', family: 'ally', color: '#a8d0ff', play: { kind: 'lever' }, name: tx('空弩位', 'Empty Crossbow Posts'),
    story: tx('哨所还有三个空弩位，山下的弩手按位收钱。', 'Three posts of the outpost stand empty. The crossbowmen in the valley charge by the post.'),
    how: tx('三处守三段路，一处一处补。补齐以后，可以下令全哨齐射。', 'Each covers its own stretch. Man them one by one; with all three you can order a volley.'),
    acts: [act('man', tx('雇弩手', 'Man the post'), tx('4 级重弩塔，连弩专精', 'Level 4 Heavy Crossbow, Repeater'), { cost: 170, uses: 1, deeds: [{ do: 'guard', tower: 'ballista', level: 4, spec: 'repeater' }] }),
      act('volley', tx('全哨齐射', 'Volley'), tx('最壮的 9 个敌人各掉 30% 生命', '30% of health to the 9 strongest foes'), { cool: 50, when: 'solved', deeds: [{ do: 'bolt', what: 'volley', n: 9, hit: .3, r: 0, air: true }] })],
    spots: [.26, .52, .78].map(at => spot(at, .9, [p('standard-silk', 0, 0, { s: .9 }), p('logs', .55, .35, { s: .6 })], { pad: true })) },
  62: { id: 'storm-rods', family: 'lever', color: '#ffe95a', play: { kind: 'storm', every: 23 }, name: tx('引雷针', 'Lightning Rods'),
    story: tx('这座山每隔一阵就打雷。雷往哪儿落，看哪根针升得最高。', 'Thunder strikes this mountain at regular intervals, and always at the highest rod.'),
    how: tx('雷自己会来，你只管在它落下前升起该升的那根。', 'The lightning comes by itself. All you do is raise the right rod in time.'),
    acts: [act('raise', tx('升起这根', 'Raise this one'), tx('下一道雷劈在这里：打掉 58% 生命并晕住', 'The next bolt strikes here: 58% of health and a stun'), { work: .5, span: [-3.2, 3.2], deeds: [{ do: 'fall', what: 'lightning', at: [0], r: 3.2, hit: .58, stun: 1.2 }] })],
    spots: [.3, .54, .78].map(at => spot(at, .85, [p('rodspire', 0, 0, { s: .55 })])) },
  63: { id: 'mend-windmills', family: 'works', color: '#d0f0ff', play: { kind: 'rebuild', every: 21 }, name: tx('重修风车', 'Mend the Windmills'),
    story: tx('三座风车只剩架子。修起来，它们扇出的风够会飞的喝一壶。', 'Three windmills are only frames now. Mended, their wind is more than most wings can bear.'),
    how: tx('修好一座就多一阵风，自己会吹，专治飞行敌人。', 'Every one you mend blows by itself from then on, and flyers hate it.'),
    acts: [act('mend', tx('修好风车', 'Mend it'), tx('每 21 秒吹退附近飞行敌人 6 米，打掉 16% 生命，地面敌人变慢', 'Every 21 s: flyers nearby blown back 6 m, 16% of health; ground foes slowed'),
      { cost: 85, dearer: 25, work: 1.5, span: [-7, 7], deeds: [{ do: 'gust', push: 6, hit: .16, r: 9, slow: [.65, 3] }] })],
    spots: [.28, .52, .76].map(at => spot(at, 1.35, [p('millruin', 0, 0, { s: .72, until: 0 }), p('windmill', 0, 0, { s: .72, from: 1 })])) },
  64: { id: 'great-wave', family: 'lever', color: '#6ad0ff', play: { kind: 'swell', period: 8 }, name: tx('借浪', 'Borrow the Wave'),
    story: tx('山顶下就是怒海。防波闸什么时候开，决定放进来的是水花还是巨浪。', 'The raging sea lies right below. Open the gate at the right moment and it lets in a giant, not a splash.'),
    how: tx('看浪高：涨到最高时开闸，冲得最远。', 'Watch the swell. Open it at the crest for the strongest push.'),
    acts: [act('open', tx('打开防波闸', 'Open the breakwater'), tx('浪尖开闸：冲退 12 米，打掉 36% 生命', 'At the crest: washed back 12 m, 36% of health'), { cool: 56, span: [-15, 2], deeds: [{ do: 'sweep', what: 'wave', from: -15, to: 2, push: 12, hit: .36, stun: .8 }] })],
    spots: [spot(.6, 1.35, [p('sluice')])] },
  65: { id: 'waking-roots', family: 'lever', color: '#9ade6a', play: { kind: 'lever' }, name: tx('树根醒来', 'Waking Roots'),
    story: tx('营地底下全是老树的根，敲三下树桩，它们就会伸出来抓人。', 'The camp stands on old roots. Knock on the stump and they reach up to grab whoever walks there.'),
    how: tx('树根把一段路上的敌人牢牢缠住，正好让塔慢慢打。', 'They hold everybody on a stretch of road, just long enough for the towers.'),
    acts: [act('knock', tx('敲树桩', 'Knock on the stump'), tx('12 米路面缠住 3.6 秒，每秒勒掉 5% 生命', 'Holds 12 m of road for 3.6 s, 5% of health a second'), { work: .7, cool: 50, span: [-6, 6], deeds: [{ do: 'flood', what: 'roots', from: -6, to: 6, dur: 3.8, burn: .05, root: 3.6 }] })],
    spots: [spot(.5, 1, [p('stump', 0, 0, { s: 1.9 }), p('mushroom', .75, .3, { s: .7 })])] },
  66: { id: 'falls-sluice', family: 'lever', color: '#7adfff', play: { kind: 'lever' }, name: tx('飞瀑水闸', 'The Falls\' Sluice'),
    story: tx('树冠上的瀑布平时流进水渠，提起闸就全冲到路上。', 'The falls run into a channel. Lift the gate and it all comes down the road.'),
    how: tx('水从高处往回冲，越靠近水闸的敌人被冲得越远。', 'It washes them back the way they came, furthest for those nearest the gate.'),
    acts: [act('lift', tx('提起水闸', 'Lift the gate'), tx('16 米路面冲退 9 米，打掉 14% 生命', '16 m of road washed back 9 m, 14% of health'), { work: 1, cool: 54, span: [-15, 1.5], deeds: [{ do: 'sweep', what: 'water', from: -15, to: 1.5, push: 9, hit: .14, stun: .6 }] })],
    spots: [spot(.64, 1.35, [p('sluice', 0, 0, { c: '#d8f0ff' })])] },
  67: { id: 'stolen-eggs', family: 'beast', color: '#b0e86a', play: { kind: 'theft', angry: 3, foe: 'spider', n: 6 }, name: tx('偷蛇蛋', 'Steal the Eggs'),
    story: tx('九头蛇的蛋孵出来认第一眼看到的人。前提是你能偷到手。', 'A hydra hatchling follows whoever it sees first. You only have to steal the egg.'),
    how: tx('偷蛋要花三秒。每偷三次，守巢的毒蛛就会追出来。', 'Stealing takes three seconds. Every third theft brings out the spiders that guard the nest.'),
    acts: [act('steal', tx('偷一枚蛋', 'Steal an egg'), tx('孵出三条小九头蛇，替你守路 40 秒', 'Three hatchlings hold the road for 40 s'), { work: 3, cool: 40, span: [-2.5, 2.5], deeds: [{ do: 'squad', model: 'hydra', n: 3, hp: 420, dmg: [42, 60], life: 40, armor: .2, tint: '#c8ff9a', scale: .55 }] })],
    spots: [spot(.48, 1.45, [p('nest', 0, 0, { s: .72 }), p('eggs', 0, .05, { y: .3, s: 1, on: 'ready' })])] },
  68: { id: 'elder-heart', family: 'works', color: '#8affa0', play: { kind: 'grow', every: 3, most: 12 }, name: tx('古树之心', 'The Elder Heart'),
    story: tx('古树的心还在跳，一波浇一次水，它就长一圈年轮。', 'The heart of the old tree still beats. Water it once a wave and it adds a ring.'),
    how: tx('每长三圈，所有塔的伤害永久加 6%。早浇早受益，漏了一波不倒扣。', 'Every third ring gives all towers 6% more damage for good. Start early; a missed wave costs nothing else.'),
    acts: [act('water', tx('浇水', 'Water it'), tx('每波一次', 'Once a wave'), { work: .8, deeds: [{ do: 'bless', dmg: 1.06 }] })],
    spots: [spot(.58, 1.5, [p('eldertree', 0, -.2, { s: .52 })])] },
  69: { id: 'bone-dragon', family: 'riddle', color: '#7af0e0', play: { kind: 'gather' }, name: tx('拼龙骨', 'Assemble the Dragon'),
    story: tx('岭上散着一条龙的骨头。拼回去，它还记得怎么喷火。', 'The bones of a dragon lie scattered on the ridge. Put together, it still remembers how to breathe fire.'),
    how: tx('捡回头骨、翼骨和脊骨。拼好后，每次让它喷一口冷火。', 'Bring back the skull, the wings and the spine. Then have it breathe cold fire whenever it is ready.'),
    acts: [act('fetch', tx('捡起龙骨', 'Pick up the bone'), tx('送回骨架那里', 'It goes back to the skeleton'), { work: 1, uses: 1 })],
    spots: [spot(.5, 1.9, [p('bonedragon', 0, 0, { s: .8, j: ['spine'], from: 1 }), p('bonedragon', 0, 0, { s: .8, j: ['wings'], from: 2 }), p('bonedragon', 0, 0, { s: .8, j: ['skull'], from: 3 }), p('campfire', 0, .2, { s: .7, until: 0 })], { name: tx('骨架', 'The skeleton'), acts: [
      act('breathe', tx('龙骨吐息', 'Breath of bone'), tx('14 米路面烧 4 秒，每秒 11% 生命', '14 m of road for 4 s, 11% of health a second'), { cool: 54, when: 'solved', span: [-7, 7], deeds: [{ do: 'flood', what: 'soulfire', from: -7, to: 7, dur: 4, burn: .11, air: true }] })] }),
      spot(.2, .85, [p('bonedragon', 0, 0, { s: .34, j: ['spine'], on: 'ready' })], { name: tx('脊骨', 'The spine') }),
      spot(.38, .85, [p('bonedragon', 0, 0, { s: .34, j: ['wings'], on: 'ready' })], { name: tx('翼骨', 'The wings') }),
      spot(.8, .85, [p('bonedragon', 0, 0, { s: .42, j: ['skull'], on: 'ready' })], { name: tx('头骨', 'The skull') })] },
  70: { id: 'golden-dragon', family: 'beast', color: '#ffd84a', play: { kind: 'friend' }, name: tx('请金龙', 'The Golden Dragon'),
    story: tx('龙王的宝座旁睡着一条金龙，它只为像样的贡品起身。', 'A golden dragon sleeps beside the throne. It rises only for a proper tribute.'),
    how: tx('先去殿前行礼，之后献上金币，它就替你飞一趟。每次要价都会涨。', 'Bow before it once. Then offer gold and it flies for you. It asks for more every time.'),
    acts: [act('meet', tx('上前行礼', 'Bow'), tx('先让它认得你', 'So that it knows you'), { work: 1.2, when: 'unsolved' }),
      act('tribute', tx('献上贡品', 'Offer tribute'), tx('金龙扑向最壮的 8 个敌人，各掉 50% 生命', 'It strikes the 8 strongest foes for 50% of health'), { cost: 110, dearer: 30, cool: 42, when: 'solved', deeds: [{ do: 'bolt', what: 'dragon', n: 8, hit: .5, r: 0, air: true }] })],
    spots: [spot(.6, 1.45, [p('throne', 0, -.6, { s: .7 }), p('dragon', 0, .45, { y: .42, s: .42, c: '#ffd23a', on: 'ready' }), p('brazier', -.95, .5, { s: .7 }), p('brazier', .95, .5, { s: .7 })])] },
  71: { id: 'dragon-hoard', family: 'riddle', color: '#ffcf5a', play: { kind: 'casket', waves: 4 }, name: tx('黑龙的宝库', 'The Black Dragon\'s Hoard'),
    story: tx('黑龙爱收藏会说谎的箱子：四只里只有一只讲真话。', 'The black dragon collects chests that lie. Of these four only one tells the truth.'),
    how: tx('四句话里只有一句是真的。找出装着金子的那只，每回只许开一只，摸错了可能惊醒守宝的骷髅。每四波换一批。', 'Only one of the four lines is true. Find the chest with the gold; you may open only one, and a wrong one may wake the guards. A new set comes every four waves.'),
    acts: [act('open', tx('打开宝箱', 'Open the chest'), tx('开对了得 {260} 金币，惊动守卫会放出骷髅兵', 'The right one holds {260} gold; the guards are skeletons'), { work: .8, deeds: [{ do: 'gold', n: 260 }, { do: 'wake', kind: 'skeleton', n: 8 }] })],
    spots: (['one', 'two', 'three', 'four'] as const).map((mark, i) => spot(.24 + i * .18, .8, [p('chest', 0, 0, { s: 1.15, c: '#e8d0ff' })], { mark })) },
  72: { id: 'dragonfire-gun', family: 'lever', color: '#ff8040', play: { kind: 'lever' }, name: tx('龙焰炮', 'The Dragonfire Gun'),
    story: tx('熔炉里还存着一膛龙焰，炮口能对准前、中、后三段路。', 'The furnace still holds a breath of dragonfire, and its muzzle reaches the front, the middle and the rear.'),
    how: tx('一炮一装填。打前段拖时间，打后段救急。', 'One shot per load. The front buys time, the rear saves the day.'),
    acts: [act('front', tx('轰前段', 'Fire at the front'), tx('打掉 42% 生命，再烧 20%', '42% of health, then 20% by fire'), { work: .8, cool: 46, span: [-19, -12], deeds: [{ do: 'fall', what: 'fireball', at: [-17, -14], r: 3, hit: .42, burn: .2, delay: .9, gap: .35 }] }),
      act('middle', tx('轰中段', 'Fire at the middle'), tx('打掉 42% 生命，再烧 20%', '42% of health, then 20% by fire'), { work: .8, cool: 46, span: [-3, 4], deeds: [{ do: 'fall', what: 'fireball', at: [-1, 2], r: 3, hit: .42, burn: .2, delay: .6, gap: .35 }] }),
      act('rear', tx('轰后段', 'Fire at the rear'), tx('打掉 42% 生命，再烧 20%', '42% of health, then 20% by fire'), { work: .8, cool: 46, span: [11, 18], deeds: [{ do: 'fall', what: 'fireball', at: [13, 16], r: 3, hit: .42, burn: .2, delay: .9, gap: .35 }] })],
    spots: [spot(.54, 1.5, [p('ladle', -.2, -.15, { s: .95 }), p('kegs', .95, .5, { s: .6 })])] },
  73: { id: 'broken-gate', family: 'works', color: '#d8c0a0', play: { kind: 'rampart', walls: ['barricade', 'stonewall', 'archwall'] }, name: tx('重筑城门', 'Rebuild the Gate'),
    story: tx('城门碎了，门洞还在。工匠说，一层一层补，天黑前能补出个样子。', 'The gate is broken, the gateway still stands. The masons can build it up again, layer by layer.'),
    how: tx('先木栅，再石墙，最后加箭楼。被拆了可以从头再来，不占筑墙名额。', 'First timber, then stone, then a crossbow tower. If it falls, start again. It does not count as one of your walls.'),
    acts: [act('build', tx('加筑一层', 'Add a layer'), tx('木栅、石墙、箭楼，一层比一层结实', 'Timber, stone, crossbow tower: each stronger than the last'), { cost: 75, dearer: 0, work: 1.6, cool: 8, span: [-1.2, 1.2] })],
    spots: [spot(.6, 1.1, [p('windlass', -.35, 0, { s: .8 }), p('logs', .7, .3, { s: .8 }), p('rock', .55, -.55, { s: .45 })])] },
  74: { id: 'forbidden-books', family: 'riddle', color: '#b48cff', play: { kind: 'combo' }, name: tx('禁书', 'Forbidden Books'),
    story: tx('三本禁书各管一样：火、冰、雷。先翻开的定法术，后翻开的定威力。', 'Three forbidden books: fire, ice and thunder. The first you open names the spell, the second shapes it.'),
    how: tx('连翻两本就会施法。先后次序不同，六种法术各不一样。', 'Open two in a row to cast. The order matters: there are six different spells.'),
    acts: [act('open', tx('翻开这本', 'Open this book'), tx('火烧、冰冻、雷击；第二本决定是铺开、拖久还是劈得狠', 'Fire, ice or thunder; the second makes it wide, lasting or fierce'), { work: .5 })],
    spots: ([['flame', '#ff9a70'], ['frost', '#8fdcff'], ['thunder', '#ffe070']] as const).map(([mark, c], i) => spot(.32 + i * .2, .8, [p('lectern', 0, 0, { j: ['root'] }), p('lectern', 0, 0, { j: ['tome'], c })], { mark })) },
  75: { id: 'floating-stones', family: 'lever', color: '#b8c8ff', play: { kind: 'pair', within: 9 }, name: tx('抽走浮石', 'Pull the Floating Stones'),
    story: tx('尖塔之间的桥靠两组浮石托着，两头各有一根锁链。', 'Two sets of floating stones carry the bridge between the spires, each on its own chain.'),
    how: tx('拉一头，塌一段。九秒内两头都拉，中间整段一起塌。', 'Pull one and its end drops. Pull both within nine seconds and everything between them goes too.'),
    acts: [act('pull', tx('拉动锁链', 'Pull the chain'), tx('打掉 36% 生命，甩回 6 米', '36% of health, thrown back 6 m'), { work: .7, cool: 62, span: [-3, 3], deeds: [{ do: 'sweep', what: 'collapse', from: -3, to: 3, push: 6, hit: .36, stun: .8, finish: .2 }] })],
    spots: [.4, .62].map(at => spot(at, .95, [p('windlass', 0, 0, { s: .9 }), p('crystal', .8, -.4, { s: .8, c: '#b8c8ff' })])) },
  76: { id: 'ever-lamps', family: 'works', color: '#ffe0a0', play: { kind: 'upkeep', t: 78 }, name: tx('长明灯', 'The Everburning Lamps'),
    story: tx('永夜大厅只剩四盏灯。灯油烧得完，得有人惦记着添。', 'Four lamps are all the light of the hall. The oil runs out, so somebody has to think of it.'),
    how: tx('亮一盏，所有塔的伤害加 5%；四盏全亮再加 10%。每盏一次能烧 78 秒。', 'Each burning lamp gives all towers 5% more damage, all four another 10%. One filling lasts 78 seconds.'),
    acts: [act('oil', tx('添灯油', 'Add oil'), tx('重新烧满 78 秒', 'Burns for another 78 s'), { work: .6 })],
    spots: [.2, .42, .62, .82].map(at => spot(at, .8, [p('brazier', 0, 0, { s: 1.05 })])) },
  77: { id: 'rookery', family: 'beast', color: '#b0b8d8', play: { kind: 'lever' }, name: tx('收买鸦群', 'Bribe the Crows'),
    story: tx('废塔的乌鸦只爱亮晶晶的东西。对面军师的乌鸦也是从这儿借的。', 'The crows of the tower love anything shiny. The enemy\'s strategist borrows his from here.'),
    how: tx('它们先啄飞行敌人，再啄地面的。收了你的钱，这几波也不替军师探路。', 'They go for flyers first. And while they are in your pay, none of them scouts for the strategist.'),
    acts: [act('coins', tx('撒一把金币', 'Throw them coins'), tx('鸦群啄 24 口，每口 13% 生命，军师三波内探不了塔', '24 pecks of 13% of health, and no scouting for three waves'),
      { cost: 80, dearer: 14, cool: 42, deeds: [{ do: 'rain', what: 'crow', n: 24, every: .36, hit: .13, r: 0, flyersFirst: true }, { do: 'hush', waves: 3 }] })],
    spots: [spot(.54, 1.1, [p('deadtree', 0, 0, { s: 1 }), p('crow', .3, .1, { y: 1.6, s: 1.8, j: ['body'] }), p('crow', -.45, -.05, { y: 1.3, s: 1.7, j: ['body'], rot: .8 }), p('nest', 0, .55, { s: .28 })])] },
  78: { id: 'molten-iron', family: 'lever', color: '#ff9040', play: { kind: 'lever' }, name: tx('倾倒铁水', 'Pour the Iron'),
    story: tx('铁堡的坩埚吊在路边，满满一锅铁水，正愁没处倒。', 'A full crucible hangs beside the road, and nobody has a use for it. Until now.'),
    how: tx('铁水先烫后凝，把脚粘在地上，盔甲也熔了，之后谁打都疼。', 'It burns, then sets around their feet, and melts their armour for good. After that everything hurts.'),
    acts: [act('pour', tx('倾倒坩埚', 'Tip the crucible'), tx('8 米路面打掉 24% 生命，粘住 2.6 秒，护甲全失', '8 m of road: 24% of health, stuck for 2.6 s, armour gone'), { work: 1, cool: 62, span: [-4, 4], deeds: [{ do: 'flood', what: 'iron', from: -4, to: 4, dur: 3, hit: .24, root: 2.6, strip: true }] })],
    spots: [spot(.52, 1.35, [p('ladle')])] },
  79: { id: 'demon-eggs', family: 'rescue', color: '#d070ff', icon: 'M7 3h10v18H7zM9.500 6.500h5M12 6.500v8M9 10.500h6M9.500 14.500l5 3.500M14.500 14.500l-5 3.500', play: { kind: 'seal', waves: [5, 9, 13, 17], foe: 'terracotta', n: 7 }, name: tx('封印魔卵', 'Seal the Demon Eggs'),
    story: tx('金字塔里埋着四枚魔卵，一波比一波跳得快。', 'Four demon eggs are buried in the pyramid, and they beat faster with every wave.'),
    how: tx('破壳前去封住它。封一枚得一份陪葬的金子，来不及的会从你的腹地杀出来。', 'Seal each before it hatches and its grave gold is yours. Those you miss break out in the middle of your defence.'),
    acts: [act('seal', tx('贴上封印', 'Seal it'), tx('要 2.2 秒，得 {130} 金币', 'Takes 2.2 s, gives {130} gold'), { work: 2.2, uses: 1, deeds: [{ do: 'gold', n: 130 }] })],
    spots: [.28, .46, .64, .8].map(at => spot(at, .85, [p('pad', 0, 0, { s: .72 }), p('eggs', 0, 0, { y: .2, s: 1.35, c: '#d9a0ff', on: 'ready' })])) },
  80: { id: 'four-guardians', family: 'beast', color: '#fff0b0', play: { kind: 'lever' }, name: tx('四方神兽', 'The Four Guardians'),
    story: tx('青龙、白虎、朱雀、玄武守着这片土地。最后一战，它们各肯出手一次。', 'The azure dragon, the white tiger, the vermilion bird and the black tortoise watch over this land. Each will help once.'),
    how: tx('每尊只醒一次，什么时候叫醒谁，你来定。', 'Each wakes a single time. Whom you call, and when, is up to you.'),
    acts: [act('wake', tx('唤醒', 'Wake it'), tx('只有一次', 'Only once'), { work: 1, uses: 1 })],
    spots: [
      spot(.24, 1.15, [p('pad', 0, 0, { s: .95 }), p('dragon', 0, 0, { y: .95, s: .5, c: '#7fe0c0', on: 'ready' })], { name: tx('青龙', 'Azure Dragon'), mark: 'east', acts: [act('wake', tx('唤醒青龙', 'Wake the dragon'), tx('雷劈最壮的 12 个敌人，各掉 70% 生命', 'Lightning on the 12 strongest foes, 70% of health'), { work: 1, uses: 1, deeds: [{ do: 'bolt', what: 'azure', n: 12, hit: .7, r: 0, air: true }] })] }),
      spot(.44, 1.15, [p('pad', 0, 0, { s: .95 }), p('whitetiger', 0, 0, { y: .3, s: .72, on: 'ready' })], { name: tx('白虎', 'White Tiger'), mark: 'west', acts: [act('wake', tx('唤醒白虎', 'Wake the tiger'), tx('四头虎影下场扑杀 45 秒', 'Four tiger spirits fight for 45 s'), { work: 1, uses: 1, deeds: [{ do: 'squad', model: 'whitetiger', n: 4, hp: 1500, dmg: [130, 180], life: 45, armor: .35, tint: '#e8f4ff', scale: .6, hold: 2 }] })] }),
      spot(.64, 1.15, [p('pad', 0, 0, { s: .95 }), p('phoenix', 0, 0, { y: .95, s: .62, on: 'ready' })], { name: tx('朱雀', 'Vermilion Bird'), mark: 'south', acts: [act('wake', tx('唤醒朱雀', 'Wake the bird'), tx('烈火扫过 26 米路面 5 秒，每秒烧掉 12% 生命', 'Fire on 26 m of road for 5 s, 12% of health a second'), { work: 1, uses: 1, span: [-13, 13], deeds: [{ do: 'flood', what: 'birdfire', from: -13, to: 13, dur: 5, burn: .12, air: true }] })] }),
      spot(.84, 1.15, [p('pad', 0, 0, { s: .95 }), p('tortoise', 0, 0, { y: .3, s: .5, c: '#8fb0a0', on: 'ready' })], { name: tx('玄武', 'Black Tortoise'), mark: 'north', acts: [act('wake', tx('唤醒玄武', 'Wake the tortoise'), tx('全场震退 9 米并晕 2 秒，堡垒生命加 5', 'All foes thrown back 9 m and stunned for 2 s, +5 lives'), { work: 1, uses: 1, deeds: [{ do: 'sweep', what: 'quake', from: 0, to: 0, all: true, push: 9, hit: .05, stun: 2 }, { do: 'lives', n: 5 }] })] })] },
}

/** Wonders that feel at home on any land, for the endless mode. */
export const ROAMING = [17, 18, 22, 25, 28, 30, 31, 36, 37, 38, 41, 45, 51, 52, 53, 54, 57, 58, 59, 60, 61, 62, 65, 74, 76]
/** Which of them an endless battlefield gets. */
export function endlessWonder(seed: number): number {
  let h = seed ^ 0x3c6ef35f
  h = Math.imul(h ^ h >>> 15, 0x2c1b3c6d)
  h = Math.imul(h ^ h >>> 12, 0x297a2d39)
  h = (h ^ h >>> 15) >>> 0
  return ROAMING[h % ROAMING.length]
}
/** The acts a spot offers: its own, or those all spots of the wonder share. */
export const actsOf = (def: WonderDef, i: number): ActDef[] => def.spots[i].acts ?? def.acts

/** What a battle earns grows about threefold from level 16 to 60, and prices and rewards grow along. */
export const purse = (n: number) => 1 + Math.max(0, Math.min(1, (n - WONDER_START) / 44)) * 2.1
export const wonderGold = (base: number, n: number) => Math.round(base * purse(n) / 5) * 5
export const priced = (note: Text, worth: (base: number) => number): Text => {
  const fill = (s: string) => s.replace(/\{(\d+)\}/g, (_, n) => String(worth(Number(n))))
  return tx(fill(note.zh), fill(note.en))
}
