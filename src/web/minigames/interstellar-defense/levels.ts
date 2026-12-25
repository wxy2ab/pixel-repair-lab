// The 55 battles: five lessons, then ten for every people. One night the lamps of the star gates go out, and each of the five
// sets out for a reason of its own. Every battle asks a question of the kind "how do you beat these?": the opponent opens
// with squads that something of the player's own is good against.
// `LEVEL_TUNE` is written by scripts/tune-interstellar-defense.mjs.
import { DOCTRINES, type Doctrine } from './commander'
import { raceById, RACES, squadPower, unitById, unitIndex, UNITS, upgradeCost } from './content'
import { rivals } from './counters'
import { SITE_COST } from './sites'
import { t, type BattleConfig, type BuildDef, type Feature, type RaceId, type Role, type SideSetup, type SiteKind, type SkyId, type Text } from './types'

export type Grade = 'lesson' | 'easy' | 'medium' | 'hard' | 'expert'
export const LEVEL_COUNT = 55, LESSONS = 5, CAMPAIGN = 10
export const GRADES: Record<Grade, Text> = { lesson: t('教学', 'Lesson'), easy: t('简单', 'Easy'), medium: t('中等', 'Medium'), hard: t('困难', 'Hard'), expert: t('超难', 'Expert') }
export interface LevelSpec {
  n: number
  race: RaceId; foe: RaceId
  grade: Grade
  /** 1-based position inside its own campaign. */
  index: number
  name: Text; story: Text
  /** How the journey of a race ends, told once its last battle is won. */
  end?: Text
  config: BattleConfig
  wit: number; doctrine: Doctrine
  /** Squads the opponent swears by. */
  fond: readonly string[]
  /** The third star: winning within this many seconds, or, where the gate has to be held, with no more than this many buildings lost. */
  par: number
  seed: number
}
/** Share of its own core a side needs to keep for the second star. */
export const WHOLE = .7

/** What each people is after, in the order of the campaigns. */
export const TALES: readonly { race: RaceId; name: Text }[] = [
  { race: 'human', name: t('守门人', 'The Gatekeepers') }, { race: 'swarm', name: t('断掉的歌', 'The Broken Song') }, { race: 'radiant', name: t('借出的光', 'Light on Loan') },
  { race: 'dark', name: t('最后一次检修', 'The Last Service') }, { race: 'meteor', name: t('醒来的山', 'The Waking Hill') },
]
const STAIRS: Record<RaceId, string> = { human: 'EEEEMMMHHX', swarm: 'EEEMMMHHHX', radiant: 'EEEMMMHHHX', dark: 'EEMMMHHHXX', meteor: 'EEMMMHHHXX' }
const LETTER: Record<string, Grade> = { E: 'easy', M: 'medium', H: 'hard', X: 'expert' }
/** What opens up on both sides with the first five battles of a campaign, by kind, so whoever knows one race knows them all. */
const OPENS: readonly (readonly Feature[])[] = [['line', 'assault', 'crews', 'radar', 'rapid', 'arms', 'supply', 'strike'], ['vehicles', 'flak', 'drill', 'armour', 'drop'], ['wings', 'mortar', 'frenzy', 'mend'], ['giants', 'beam', 'dome', 'bastion', 'vortex'], ['doom']]

type Ready = NonNullable<SideSetup['ready']>[number]
const CREWS = new Map(RACES.flatMap(race => race.builds.flatMap(def => (def.crews ?? []).map(crew => [crew.id, def.role] as const))))
/** What stands from the start, and how many levels it has: `rapid2` is a tower, `wasps` the camp that sends wasps. A star in front marks one that only fights for places. */
const standing = (list: string): Ready[] => list.split(' ').filter(Boolean).map(word => {
  const [, star, name, level] = /^(\*?)([a-z]+)(\d?)$/.exec(word)!, role = CREWS.get(name)
  return { role: role ?? name as Role, level: Number(level) || 1, ...role && { crew: name }, ...star && { special: true as const } }
})
const numbered = (list: string) => list.split(' ').filter(Boolean).map(word => { const [, name, n] = /^([a-z]+)(\d?)$/.exec(word)!; return [name, Number(n) || 1] as const })
const holding = (list: string) => numbered(list).map(([kind, level]) => ({ kind: kind as SiteKind, level }))
const drilled = (list: string) => numbered(list).map(([unit, rank]) => ({ unit, rank }))

interface Row {
  zh: string; en: string; tale: readonly [zh: string, en: string]; end?: readonly [zh: string, en: string]
  /** Map and layout: `crater 4`. */
  map: string; foe: RaceId; style: string; sky?: SkyId
  /** What the opponent owns when the battle opens, and what the player does. */
  ready: string; holds?: string; drills?: string; mine?: string; own?: string
  /** The gate of the player's side needs so many seconds to charge. Then the battle is won. */
  hold?: number
  /** Both start with a grown base and a full purse. */
  grand?: true
}
const ROWS: Record<RaceId, readonly Row[]> = {
  human: [
    { zh: '灯灭之夜', en: 'The Night the Lamps Went Out', map: 'causeway 4', foe: 'radiant', style: 'even', ready: 'archers', tale: ['星门上的灯一夜之间全灭了。光辉族一口咬定是守门人弄丢的，晶弓已经拉满。', 'Overnight every lamp on the star gate went out. The Radiants blame the gatekeepers, and their bows are drawn.'] },
    { zh: '背后有虫', en: 'Behind You!', map: 'canopy 2', foe: 'swarm', style: 'flood', ready: 'mantises', tale: ['去查线路，得穿过菇林。这里的刀螳从不走正面，专从头顶跳到你背后。', 'The cables run through the mushroom grove. Its mantises never come from the front. They leap overhead and land behind you.'] },
    { zh: '日轮压顶', en: 'Suns Overhead', map: 'glacier 6', foe: 'radiant', style: 'sky', ready: 'sunships', tale: ['冰原上空停着几艘日轮舰，一道光就能犁开整条阵线。可它们薄得像纸灯笼。', 'Sunships hang over the ice, and a single beam ploughs through a whole line. Then again, they are as thin as paper lanterns.'] },
    { zh: '第一次充能', en: 'First Charge', map: 'causeway 12', foe: 'dark', style: 'steel', ready: 'gravities nailers', mine: 'rapid rifles', hold: 270, tale: ['备用电源接上了，星门要充四分半钟。暗械推着引力炮车来到门口，想把整扇门吸走。', 'The spare power is on, and the gate needs four and a half minutes. Dark machines roll up with gravity guns to drag the whole thing away.'] },
    { zh: '火山出门散步', en: 'Volcanoes out for a Walk', map: 'anvil 8', foe: 'meteor', style: 'guns', sky: 'belt', ready: 'volcanoes slingers', tale: ['高地上的火山自己长了腿。陨岩族说，门上的嗡嗡声一停，它们就睡不着了。', 'The volcanoes on the heights have grown legs. Since the gate stopped humming, say the meteor kin, they cannot sleep.'] },
    { zh: '卵比兵多', en: 'More Eggs than Soldiers', map: 'crater 2', foe: 'swarm', style: 'flood', ready: 'broods poppers2', holds: 'ore', tale: ['虫母在陨坑里产了一地的卵，孵得比我们打得快。得先找到产卵的那几只。', 'Brood mothers have filled the crater with eggs, and they hatch faster than we can shoot. Go for the mothers first.'] },
    { zh: '白班和夜班', en: 'Day Shift, Night Shift', map: 'shards 8', foe: 'human', style: 'guns', ready: 'guns2 rockets rapid', holds: 'ore', tale: ['守门人分白班和夜班，都说灯是对方关的。吵着吵着，夜班把重炮推了出来。', 'The keepers work a day shift and a night shift, and each says the other switched off the lamps. Now the night shift has brought out its cannons.'] },
    { zh: '拆门的来了', en: 'Here to Take It Apart', map: 'glacier 14', foe: 'dark', style: 'steel', ready: 'cranes2 stases gravities', holds: 'wrecks', mine: 'rapid2', hold: 330, tale: ['暗械带着图纸来了：坏门要整扇拆掉重造。可灯芯刚刚有点发红，再等五分半钟就好。', 'The machines have brought plans: a broken gate must be taken apart and rebuilt. But the wick has begun to glow. Five and a half minutes more!'] },
    { zh: '会走路的灯塔', en: 'Lighthouses on Legs', map: 'canopy 14', foe: 'radiant', style: 'reach', sky: 'dust', ready: 'beacons2 prisms2 archers2 rapid2', holds: 'gate ore', drills: 'beacon1 prism1', tale: ['光辉族把灯塔都叫了起来，一座座迈着长腿往门口走。星尘一刮，谁也看不清谁。', 'The Radiants have called up their lighthouses, and they stride towards the gate on long legs. When the dust blows, nobody can see a thing.'] },
    { zh: '守门人的灯', en: 'The Keepers’ Lamp', map: 'causeway 18', foe: 'swarm', style: 'even', grand: true, ready: 'stags2 wasps2 stingers2', holds: 'wrecks', drills: 'stag1 wasp1', tale: ['门后飘来一阵歌声，整窝虫群都往门里挤。可灯没亮，开门就是深空。', 'A song drifts out from behind the gate, and the whole swarm tries to squeeze through. But without its lamp the gate opens onto empty space.'],
      end: ['第一盏灯亮了。守门人这才看清，灯座上有五个手印，自己的只是其中一个。', 'The first lamp is lit. Only now do the keepers see five handprints on its base. Theirs is just one of them.'] },
  ],
  swarm: [
    { zh: '歌声断了', en: 'The Song Stops', map: 'shards 2', foe: 'radiant', style: 'even', ready: 'discs', tale: ['母后的歌从星门传来，哄着每一窝卵睡觉。昨夜歌断了，卵全醒了，光辉族还嫌我们太吵。', 'The queen’s song came through the star gate and lulled every nest. Last night it stopped, all the eggs woke up, and now the Radiants complain about the noise.'] },
    { zh: '站得真整齐', en: 'Such Neat Rows', map: 'anvil 4', foe: 'human', style: 'flood', sky: 'lean', ready: 'rifles', tale: ['顺着回声，找到一座人类哨站。他们站得整整齐齐，正好一口酸吐过去。', 'The echo leads to a human outpost. They stand in such neat rows that one mouthful of acid would do.'] },
    { zh: '大炮太吵', en: 'Cannons Are Loud', map: 'crater 8', foe: 'human', style: 'steel', sky: 'rich', ready: 'guns rifles', mine: 'wasps rapid', tale: ['人类的重炮一响，什么歌都听不见。这种炮又贵又脆，最怕头顶有虫。', 'When the human cannons fire, nobody can hear a song. They cost a lot and break easily, and nothing scares them more than wings overhead.'] },
    { zh: '把门哼亮', en: 'Humming It Awake', map: 'canopy 8', foe: 'dark', style: 'reach', ready: 'grapplers hackers', holds: 'ore', mine: 'rapid', hold: 300, tale: ['虫群围着一座小星门哼歌，哼满五分钟它就会亮。暗械说，这不合规定。', 'The swarm hums around a small star gate. Five minutes of it, and the lamp will light. Against regulations, say the machines.'] },
    { zh: '两窝一首歌', en: 'Two Nests, One Song', map: 'glacier 2', foe: 'swarm', style: 'sky', ready: 'mantises2 wasps', holds: 'ore', own: 'ore', tale: ['另一窝虫也在找这首歌，还把调子唱错了。谁听了都想纠正它们。', 'Another nest is looking for the same song and sings it out of tune. Nobody can listen to that without stepping in.'] },
    { zh: '石头不会唱歌', en: 'Stones Can’t Sing', map: 'anvil 16', foe: 'meteor', style: 'sky', sky: 'belt', ready: 'comets2 slingers', holds: 'ore', tale: ['陨岩族说，山也在等那首歌。可它们一开口，滚出来的全是石头。', 'The meteor kin say their hills miss that song too. But whenever they open their mouths, out come boulders.'] },
    { zh: '铁巨人', en: 'Iron Giants', map: 'causeway 22', foe: 'human', style: 'steel', sky: 'cargo', ready: 'titans2 hammers2', holds: 'well', drills: 'titan1', tale: ['守门人派出泰坦，一脚一个坑，把回声全踩碎了。补给船还在给它们送零件。', 'The keepers send titans, and every step stamps an echo flat. Freighters keep bringing them spare parts.'] },
    { zh: '灯光下的摇篮', en: 'A Cradle in the Light', map: 'crater 16', foe: 'radiant', style: 'sky', ready: 'beacons2 seraphs2 archers', holds: 'gate', mine: 'rapid2', hold: 330, tale: ['这扇门一亮，歌就能传过来。光辉族的灯塔围了一圈，非说亮光都归它们。', 'Once this gate is lit, the song can come through. The lighthouses of the Radiants stand all around it and claim the light as theirs.'] },
    { zh: '静音模式', en: 'Silent Mode', map: 'shards 14', foe: 'dark', style: 'drill', sky: 'relics', ready: 'stases2 gravities2 nailers2 beam', holds: 'ore well', drills: 'stasis1 gravity1', tale: ['暗械开了静音模式，碰到什么就定住什么。虫群什么都不怕，就怕安静。', 'The machines have switched to silent mode and freeze whatever they touch. The swarm fears nothing in the world but silence.'] },
    { zh: '门后的歌', en: 'The Song behind the Gate', map: 'causeway 6', foe: 'human', style: 'even', grand: true, ready: 'titans2 guns2 rifles2 rapid2', holds: 'aegis', drills: 'titan1 cannon1', tale: ['歌声就在最后一扇门后面，近得能听清每个字。守门人死守着，说什么也不开。', 'The song is right behind the last gate, so close that every word is clear. The keepers will not open it for anything.'],
      end: ['第二盏灯亮了，歌声涌了出来。母后一直在唱，只是门关着，谁也没听见。', 'The second lamp is lit, and the song comes pouring out. The queen had never stopped singing. With the gate shut, nobody could hear her.'] },
  ],
  radiant: [
    { zh: '上门讨债', en: 'Calling In the Loan', map: 'glacier 10', foe: 'human', style: 'even', ready: 'hammers', tale: ['一千年前，光辉族把光借给了星门。如今灯灭了，借条还在，守门人却抡起了锤子。', 'A thousand years ago the Radiants lent their light to the star gate. The lamps are out, the note is still good, and the keepers answer with hammers.'] },
    { zh: '圆圆的灯', en: 'Round Little Lamps', map: 'canopy 6', foe: 'swarm', style: 'flood', ready: 'poppers', tale: ['菇林里滚来一大群亮晶晶的圆灯。等等，那不是灯。', 'A crowd of shiny round lamps comes rolling through the grove. Wait. Those are not lamps.'] },
    { zh: '日轮启程', en: 'The Sunship Sails', map: 'causeway 2', foe: 'human', style: 'steel', sky: 'rich', ready: 'rifles tanks', tale: ['第一艘日轮舰出发去收账。它贵得吓人，又薄得像纸，记得派人护着。', 'The first sunship sets out to collect. It costs a fortune and is as thin as paper, so give it an escort.'] },
    { zh: '灯下最黑', en: 'Darkest under the Lamp', map: 'shards 20', foe: 'dark', style: 'sky', ready: 'gravities darts', holds: 'ore', mine: 'rapid', hold: 300, tale: ['小星门的灯芯刚点着，得护它五分钟。暗械说，这是未经批准的明火。', 'The wick of a small star gate has just caught, and it needs five minutes of shelter. An unauthorised open flame, say the machines.'] },
    { zh: '两张借条', en: 'Two Notes', map: 'crater 12', foe: 'radiant', style: 'even', ready: 'discs2 seraphs', holds: 'ore', own: 'ore', tale: ['另一队光辉族也拿着借条，笔迹一模一样。两边都说对方那张是假的。', 'Another band of Radiants holds a note in the very same hand. Each side calls the other’s a fake.'] },
    { zh: '飞虫扑灯', en: 'Moths to a Lamp', map: 'anvil 20', foe: 'swarm', style: 'steel', sky: 'dust', ready: 'stags2 wasps', holds: 'ore', tale: ['灯一亮，毒蜂和巨锹王全来了。星尘一刮，它们反而飞得更近。', 'Light one lamp, and every wasp and stag beetle comes running. When the dust blows, they only come closer.'] },
    { zh: '山抱着光', en: 'The Hill That Kept the Light', map: 'glacier 20', foe: 'meteor', style: 'steel', ready: 'hills2 thorns2 slingers', holds: 'drones', drills: 'hill1', tale: ['有一份光借给了山，让它夜里不怕黑。如今山醒了，抱着光不肯撒手。', 'Some of the light was lent to a hill that was afraid of the dark. Now the hill is awake and will not let go of it.'] },
    { zh: '天亮之前', en: 'Before Dawn', map: 'causeway 10', foe: 'human', style: 'sky', sky: 'flare', ready: 'swifts2 guns2 rifles', holds: 'ore', mine: 'rapid2', hold: 330, tale: ['恒星每爆发一次，门上的灯就亮一分。守门人的炮艇想赶在天亮前把门抢回去。', 'With every flare of the star the lamp on the gate burns brighter. The keepers’ gunships want the gate back before dawn.'] },
    { zh: '影子的账本', en: 'The Shadows’ Ledger', map: 'crater 20', foe: 'dark', style: 'drill', sky: 'relics', ready: 'cranes2 shades2 nailers2 beam', holds: 'nano ore', drills: 'shade2 crane1', tale: ['暗械也记着账：哪盏灯亮了多久，一秒不差。它们说，是光辉族欠了电费。', 'The machines keep books too: every lamp, and every second it burned. According to them, it is the Radiants who owe for the power.'] },
    { zh: '还光', en: 'Paying It Back', map: 'canopy 12', foe: 'swarm', style: 'even', grand: true, ready: 'broods2 bloaters2 stingers2', holds: 'aegis', drills: 'brood1 bloater1', tale: ['最后一份光压在虫巢底下，几千颗卵靠它取暖。要不要拿回来，见了面再说。', 'The last of the light lies beneath a nest and keeps thousands of eggs warm. Whether to take it back can be settled face to face.'],
      end: ['第三盏灯亮了。借条翻过来，背面还有一行字：不用还，夜里给大家留盏灯就行。', 'The third lamp is lit. On the back of the note there is one more line: no need to pay it back, just leave a lamp on for everyone at night.'] },
  ],
  dark: [
    { zh: '第一条：清场', en: 'Rule One: Clear the Site', map: 'causeway 14', foe: 'human', style: 'even', ready: 'snipers', tale: ['星门坏了，检修队开机。手册第一条：施工现场不准有人。现场站着三百个人。', 'The star gate is broken, so the repair crew wakes up. Rule one: nobody on site during maintenance. Three hundred people are on site.'] },
    { zh: '第二条：清除异物', en: 'Rule Two: Remove Foreign Matter', map: 'shards 6', foe: 'swarm', style: 'flood', ready: 'poppers', tale: ['异物卡在桥上，亮晶晶，圆滚滚，碰一下就炸。手册没写该怎么扫。', 'Something is stuck on the bridge. It is shiny and round and blows up when touched. The manual does not say how to sweep it.'] },
    { zh: '第三条：避免强光', en: 'Rule Three: Avoid Bright Light', map: 'glacier 18', foe: 'radiant', style: 'sky', sky: 'flare', ready: 'sunships archers', holds: 'ore', tale: ['日轮舰把工地照得雪亮，传感器全花了。仪表显示：亮度超标四十倍。', 'Sunships flood the site with light, and every sensor goes blank. The gauge reads forty times over the limit.'] },
    { zh: '第四条：不得停工', en: 'Rule Four: No Stopping', map: 'anvil 12', foe: 'swarm', style: 'flood', ready: 'broods mantises', holds: 'ore', mine: 'rapid', hold: 300, tale: ['星门重启要五分钟，中途断电就得从头来。虫母偏偏把卵产在了配电箱里。', 'Restarting the gate takes five minutes, and one power cut means starting over. Of all places, the brood mothers have laid their eggs in the fuse box.'] },
    { zh: '第二版手册', en: 'The Second Edition', map: 'crater 22', foe: 'dark', style: 'drill', ready: 'saws2 nailers', holds: 'ore', own: 'ore', tale: ['对面来了另一支检修队，手里是第二版手册。它们的第一条，被划掉了。', 'Another repair crew turns up with the second edition of the manual. In theirs, rule one has been crossed out.'] },
    { zh: '天上掉零件', en: 'Parts from Above', map: 'canopy 20', foe: 'meteor', style: 'sky', sky: 'belt', ready: 'comets2 slingers2', holds: 'well', drills: 'comet1', tale: ['陨石带里什么都往下掉，有一半能当零件用。陨岩族说，那是它们的表弟。', 'All sorts of things fall out of the meteor belt, and half of them would do as spare parts. Those are our cousins, say the meteor kin.'] },
    { zh: '小心轻放', en: 'Handle with Care', map: 'shards 18', foe: 'radiant', style: 'reach', sky: 'ion', ready: 'prisms2 dancers2 archers', holds: 'gate', drills: 'dancer1', tale: ['光辉族的棱镜箱上写着「易碎」，它们偏要推着上前线。一场雷暴正往这边来。', 'The crates of the Radiants say “fragile”, and still they wheel their prisms to the front. A thunderstorm is on its way.'] },
    { zh: '最后一根保险丝', en: 'The Last Fuse', map: 'causeway 20', foe: 'human', style: 'steel', sky: 'cargo', ready: 'titans2 hammers2 rapid2', holds: 'ore', mine: 'rapid2', hold: 330, tale: ['仓库里只剩一根保险丝，已经装上了。泰坦每跺一脚，它就跳一下。', 'There was one fuse left in stock, and now it is in. Every time a titan stamps, it jumps.'] },
    { zh: '图纸上没有山', en: 'Not on the Plan', map: 'anvil 0', foe: 'meteor', style: 'guns', sky: 'relics', ready: 'hills2 thorns2 slingers2 mortar2', holds: 'wrecks ore', drills: 'hill1 thorn1', tale: ['图纸上这里是平地，眼前却坐着一座山，还在打哈欠。旧日的机械也跟着醒了。', 'The plan shows flat ground. Instead a hill sits here, and it is yawning. The machines of old are waking up as well.'] },
    { zh: '最后一页', en: 'The Last Page', map: 'glacier 4', foe: 'human', style: 'even', grand: true, ready: 'rifles2 swifts2 tanks2 rapid2', holds: 'arsenal', drills: 'trooper1 swift1', tale: ['手册少了最后一页，它一直贴在守门人的门上。检修队想读完它，想了一千年。', 'The last page of the manual is missing. It has been pinned to the keepers’ gate all along, and the crew has wanted to read it for a thousand years.'],
      end: ['第四盏灯亮了。最后一页上写着：修好以后，请留下来，和大家一起住。', 'The fourth lamp is lit. The last page says: once everything works, please stay and live here with everyone.'] },
  ],
  meteor: [
    { zh: '山醒了', en: 'The Hill Wakes', map: 'anvil 10', foe: 'swarm', style: 'even', ready: 'mantises', tale: ['星门嗡嗡响了一万年，老山听着它睡觉。声音一停，老山翻了个身，压扁了刀螳的窝。', 'For ten thousand years the star gate hummed and the old hill slept. The hum stopped, the hill rolled over, and flattened a nest of mantises.'] },
    { zh: '别锯爷爷', en: 'Don’t Saw Grandpa', map: 'canopy 16', foe: 'dark', style: 'drill', ready: 'saws', tale: ['暗械的锯轮正在锯一座小山。那座小山，是大家的爷爷。', 'The saws of the machines are cutting into a small hill. That small hill is everybody’s grandfather.'] },
    { zh: '酸雨季节', en: 'Acid Season', map: 'glacier 16', foe: 'swarm', style: 'steel', ready: 'bloaters rhinos', holds: 'ore', tale: ['酸囊虫隔着冰谷往这边吐酸，大家身上全是坑。得有人从天上过去，跟它们谈谈。', 'Bloaters spit acid across the ice valley and leave everyone pitted. Somebody should fly over and have a word with them.'] },
    { zh: '哄山睡觉', en: 'Lullaby for a Hill', map: 'crater 4', foe: 'radiant', style: 'even', ready: 'prisms discs', holds: 'ore', mine: 'rapid', hold: 300, tale: ['小星门充能时会嗡嗡响，老山听着直打瞌睡。五分钟，谁也别吵它。', 'A small star gate hums while it charges, and it makes the old hill drowsy. Five minutes, and nobody must wake it.'] },
    { zh: '石头扔石头', en: 'Stones Throwing Stones', map: 'shards 10', foe: 'meteor', style: 'flood', ready: 'slingers2 comets', holds: 'ore', own: 'ore', tale: ['隔壁山的亲戚也没睡好，见谁都想扔块石头。可我们就是石头。', 'The family from the next hill has not slept either and throws stones at everyone. We are stones.'] },
    { zh: '采石场', en: 'The Quarry', map: 'anvil 22', foe: 'human', style: 'steel', sky: 'dust', ready: 'guns2 tanks2 rapid', holds: 'ore', drills: 'cannon1', tale: ['守门人缺石料修门，开着战车进了山。没人告诉他们，石头会还手。', 'The keepers need stone to mend the gate and drive their tanks into the hills. Nobody told them that stone hits back.'] },
    { zh: '太亮了睡不着', en: 'Too Bright to Sleep', map: 'canopy 10', foe: 'radiant', style: 'sky', sky: 'flare', ready: 'seraphs2 beacons2 archers', holds: 'gate', drills: 'seraph1', tale: ['光辉族在山头挂满了灯，说黑着不安全。老山把头埋进土里，还是亮。', 'The Radiants have hung the hilltops with lamps, because the dark is not safe. The old hill buries its head, and it is still too bright.'] },
    { zh: '别挠痒痒', en: 'No Tickling', map: 'glacier 8', foe: 'swarm', style: 'flood', ready: 'wasps2 diggers2 stingers', holds: 'wrecks', mine: 'rapid2', hold: 330, tale: ['门就快充满了，潜地虫却在山底下打洞，挠得老山直笑。它一笑就是地震。', 'The gate is almost charged, but diggers burrow under the hill and tickle it. When the hill laughs, the ground shakes.'] },
    { zh: '那不是鼾声', en: 'That Was Not Snoring', map: 'shards 0', foe: 'dark', style: 'sky', sky: 'ion', ready: 'darts2 gravities2 nailers2 beam2', holds: 'ore well', drills: 'dart2 gravity1', tale: ['雷暴里飞来一群暗镖机，专挑山尖撞。老山刚闭上一只眼。', 'Out of the thunderstorm comes a swarm of darts that dive at every peak. The old hill had just closed one eye.'] },
    { zh: '第五盏灯', en: 'The Fifth Lamp', map: 'crater 14', foe: 'dark', style: 'even', sky: 'nova', grand: true, ready: 'cranes2 nailers2 hackers2 beam2', holds: 'skygun', drills: 'crane1 nailer1', tale: ['最后一盏灯立在山顶上，再不点就来不及了。暗械要先拆开检查，谁劝也不听。', 'The last lamp stands on the hilltop, and time is running out. The machines insist on taking it apart first and listen to nobody.'],
      end: ['第五盏灯亮了，星门又嗡嗡响起来，老山打起了呼噜。从此五族轮流守夜，灯再也没灭过。', 'The fifth lamp is lit, the gate hums again, and the old hill starts to snore. From that night on the five peoples take turns to keep watch, and the lamps never go out.'] },
  ],
}

/** Income of the opponent, and what the third star takes. */
const LEVEL_TUNE: Record<number, readonly [eco: number, par: number]> = {
// tune:begin
  6: [1, 340], 7: [0.59, 370], 8: [0.58, 200], 9: [0.39, 2], 10: [0.81, 210], 11: [0.63, 250], 12: [0.88, 200], 13: [1.04, 2], 14: [1.18, 200], 15: [1.05, 560],
  16: [0.97, 210], 17: [0.54, 320], 18: [0.61, 280], 19: [0.79, 2], 20: [1.06, 160], 21: [0.65, 170], 22: [0.69, 300], 23: [1.7, 2], 24: [0.96, 180], 25: [0.66, 270],
  26: [1, 150], 27: [0.64, 340], 28: [1, 170], 29: [0.57, 2], 30: [0.82, 150], 31: [0.83, 150], 32: [1.29, 220], 33: [0.56, 2], 34: [1.05, 270], 35: [1.12, 570],
  36: [1, 270], 37: [1, 150], 38: [0.54, 150], 39: [0.44, 2], 40: [1.54, 150], 41: [0.75, 300], 42: [2.03, 150], 43: [0.62, 2], 44: [0.78, 230], 45: [0.93, 200],
  46: [1, 320], 47: [0.42, 390], 48: [0.52, 270], 49: [0.67, 2], 50: [0.68, 190], 51: [0.58, 270], 52: [0.57, 230], 53: [0.82, 2], 54: [0.59, 340], 55: [1.23, 360],
// tune:end
}

/** The opponent of a lesson hardly grows: whoever stops to read, or to look around, still has some four minutes. */
interface Lesson { zh: string; en: string; tale: readonly [zh: string, en: string]; map: string; foe: RaceId; par: number; open: readonly Feature[]; mine: Partial<SideSetup>; rival: Partial<SideSetup> }
const BASICS: readonly Feature[] = ['line', 'assault'], SECOND: readonly Feature[] = [...BASICS, 'radar', 'crews'], THIRD: readonly Feature[] = [...SECOND, 'vehicles'], FOURTH: readonly Feature[] = [...THIRD, 'wings', 'rapid', 'flak', 'arms', 'armour', 'drill']
const LESSON_ROWS: readonly Lesson[] = [
  { zh: '第一座兵营', en: 'The First Camp', map: 'crater 6', foe: 'swarm', par: 180, open: BASICS, tale: ['造兵营、升级，看大军自己开火。', 'Build camps, upgrade them and watch the army fight by itself.'],
    mine: { gold: 260, eco: 1.15 }, rival: { gold: 60, eco: .13, ready: standing('stingers') } },
  { zh: '雷达会说话', en: 'What the Radar Says', map: 'glacier 2', foe: 'swarm', par: 240, open: SECOND, tale: ['天上全是毒蜂，锤子够不着。让雷达告诉你该换什么兵。', 'The sky is full of wasps, and hammers cannot reach them. Let the radar tell you whom to send instead.'],
    mine: { gold: 330, eco: 1.15, ready: standing('hammers') }, rival: { gold: 60, eco: .07, ready: standing('wasps') } },
  { zh: '抢下晶矿', en: 'Taking the Vein', map: 'causeway 2', foe: 'swarm', par: 240, open: THIRD, tale: ['大军只管往前打。资源点要你点名，兵才会去抢。', 'The army only marches on. It takes your word to send troops for a place.'],
    mine: { gold: 320, eco: 1.1, ready: standing('rifles') }, rival: { gold: 60, eco: .09, ready: standing('stingers') } },
  { zh: '练出绝活', en: 'Learning a Trick', map: 'anvil 6', foe: 'swarm', par: 270, open: FOURTH, tale: ['升级核心，开炮塔，再把兵练出绝活。', 'Raise the core, put up a tower, and teach your soldiers a trick.'],
    mine: { gold: 480, eco: 1.2, ready: standing('rifles2 hammers2') }, rival: { gold: 60, eco: .1, ready: standing('stingers rhinos') } },
  { zh: '运筹帷幄', en: 'The Grand Plan', map: 'canopy 4', foe: 'swarm', par: 330, open: [...FOURTH, 'giants', 'mortar', 'beam', 'dome', 'supply', 'strike', 'drop', 'bastion', 'frenzy', 'mend', 'vortex'], tale: ['战术会自己充能。忙不过来，就把换编和建造交给副官。', 'Tactics charge by themselves. Too much at once? Leave squads and building to your aide.'],
    mine: { gold: 520, eco: 1.25, core: 3, ready: standing('rifles2 hammers2 tanks rapid radar') }, rival: { gold: 60, eco: .11, ready: standing('stingers2 mantises') } },
]
const EVERYTHING: readonly Feature[] = OPENS.flat()

/** Purses of the player and the opponent. */
const GOLD: Record<Exclude<Grade, 'lesson'>, readonly [mine: number, theirs: number]> = { easy: [380, 220], medium: [340, 300], hard: [330, 330], expert: [330, 360] }
const GRAND = { core: 3, gold: 1500 } as const
const WIT: Record<Grade, number> = { lesson: .1, easy: .28, medium: .45, hard: .85, expert: 1 }
const spotOf = (text: string) => { const [map, layout] = text.split(' '); return { map, layout: Number(layout) } }
const wordsOf = ({ zh, en, tale }: { zh: string; en: string; tale: readonly [string, string] }) => ({ name: t(zh, en), story: t(...tale) })
/** What a side's head start would cost. */
function worth(race: RaceId, { ready = [], holds = [] }: Pick<SideSetup, 'ready' | 'holds'>) {
  const { builds } = raceById.get(race)!, dues = (n: number, price: (level: number) => number) => Array.from({ length: n - 1 }, (_, k) => price(k + 1)).reduce((a, b) => a + b, 0)
  return ready.reduce((sum, { role, level = 1 }) => { const def = builds.find(b => b.role === role)!; return sum + def.cost + dues(level, l => upgradeCost(def, l)) }, 0) + holds.reduce((sum, { level = 1 }) => sum + 120 + dues(level, l => SITE_COST[l - 1]), 0)
}

export function getLevel(n: number): LevelSpec {
  if (!Number.isInteger(n) || n < 1 || n > LEVEL_COUNT) throw RangeError('No level ' + n)
  if (n <= LESSONS) {
    const row = LESSON_ROWS[n - 1]
    return { n, race: 'human', foe: row.foe, grade: 'lesson', index: n, ...wordsOf(row), wit: WIT.lesson, doctrine: DOCTRINES[0], fond: [], par: row.par, seed: n * 101,
      config: { ...spotOf(row.map), calm: true, closed: EVERYTHING.filter(o => !row.open.includes(o)), sides: [{ race: 'human', gold: 300, eco: 1, ...row.mine }, { race: row.foe, gold: 100, eco: .3, ...row.rival }] } }
  }
  const k = (n - LESSONS - 1) % CAMPAIGN, { race } = TALES[Math.floor((n - LESSONS - 1) / CAMPAIGN)], row = ROWS[race][k], grade = LETTER[STAIRS[race][k]] as Exclude<Grade, 'lesson'>
  const [eco, par] = LEVEL_TUNE[n] ?? [grade === 'easy' ? .6 : 1, row.hold ? 6 : 420]
  const rival = { ready: standing(row.ready), holds: holding(row.holds ?? ''), drills: drilled(row.drills ?? '') }, player = { ready: standing(row.mine ?? ''), holds: holding(row.own ?? '') }
  // Whoever faces a standing base starts with the crystals to answer it.
  const ahead = worth(row.foe, rival) - worth(race, player), [mine, theirs] = GOLD[grade], purse = row.grand ? GRAND.gold : mine
  return { n, race, foe: row.foe, grade, index: k + 1, ...wordsOf(row), end: row.end && t(...row.end), wit: WIT[grade], doctrine: DOCTRINES.find(d => d.id === row.style)!, fond: rival.ready.flatMap(({ crew }) => crew ?? []), par, seed: n * 101,
    config: { ...spotOf(row.map), sky: row.sky, hold: row.hold, briefed: true, closed: OPENS.slice(k + 1).flat(), sides: [
      { race, gold: purse + Math.max(0, Math.round(ahead * .085) * 10), eco: 1, core: row.grand && GRAND.core, ...player },
      { race: row.foe, gold: row.grand ? GRAND.gold : ahead ? 200 : theirs, eco, core: row.grand && GRAND.core, ...rival }] } }
}
/** What the player gets to know with this level: nothing after the first five of a campaign. */
export function newcomers({ race, grade, index, config }: LevelSpec): BuildDef[] {
  const { builds } = raceById.get(race)!, before = grade === 'lesson' ? LESSON_ROWS.slice(0, index - 1).flatMap(row => row.open) : OPENS.slice(0, index - 1).flat()
  return builds.filter(b => !config.closed?.includes(b.role) && !before.includes(b.role))
}
/** Whom the opponent is known to open with, the strongest first, and who of the own people is good against them, as far as this battle has them. */
export function scouted({ race, config }: LevelSpec): { unit: number; answers: number[] }[] {
  const here = new Set(raceById.get(race)!.builds.flatMap(def => config.closed?.includes(def.role) ? [] : (def.crews ?? []).flatMap(crew => crew.troops.map(({ unit }) => unitIndex.get(unit)!))))
  const crews = (config.sides[1].ready ?? []).flatMap(({ crew, level = 1 }) => { const found = crew && raceById.get(config.sides[1].race)!.builds.flatMap(def => def.crews ?? []).find(o => o.id === crew); return found ? [{ found, level }] : [] })
  const mains = crews.map(({ found, level }) => ({ level, unit: unitIndex.get([...found.troops].sort((a, b) => b.count * unitById.get(b.unit)!.power - a.count * unitById.get(a.unit)!.power)[0].unit)!, power: squadPower(found) }))
  return [...new Map(mains.map(o => [o.unit, o])).values()].sort((a, b) => b.level - a.level || UNITS[b.unit].power - UNITS[a.unit].power).map(({ unit }) => ({ unit, answers: rivals(unit, race).bad.filter(k => here.has(k)).slice(0, 2) }))
}
