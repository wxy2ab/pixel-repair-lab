// The bosses of each chapter: two mini bosses for waves 5 and 15, two big
// bosses for waves 10 and 20, and a final boss of its own for every level.
// Each entry names its look (an enemy model, scale and tint), its build and
// its abilities; numbers come from the tier, the chapter and the build, so a
// boss's character lies in what it does rather than in hand-tuned stats.
import { CHAPTER_SIZE, chapterIndex } from './chapters'
import { tx, type DamageType, type EnemyDef, type EnemyModel, type EnemyTrait, type JamMode, type Text } from './types'

type Body = 'brute' | 'tank' | 'caster' | 'swift' | 'beast' | 'flyer'
/** One boss: id, Chinese and English names, model, scale, tint, build, abilities and battle cries. */
type Spec = [id: string, zh: string, en: string, model: EnemyModel, scale: number, tint: string | null, body: Body, kit: string,
  taunts: [string, string][]]
interface ChapterBosses { minis: [Spec, Spec]; bigs?: [Spec, Spec]; finals: [Spec, Spec, Spec, Spec] }

const BODY: Record<Body, { hp: number; armor: number; mr: number; speed: number; dmg: number; interval: number }> = {
  brute: { hp: 1, armor: .4, mr: .2, speed: .56, dmg: 1, interval: 1.5 },
  tank: { hp: 1, armor: .5, mr: .3, speed: .45, dmg: 1.2, interval: 2 },
  caster: { hp: .8, armor: .1, mr: .65, speed: .52, dmg: .7, interval: 1.4 },
  swift: { hp: .74, armor: .22, mr: .28, speed: .78, dmg: .8, interval: 1 },
  beast: { hp: .95, armor: .3, mr: .3, speed: .62, dmg: 1, interval: 1.2 },
  flyer: { hp: .65, armor: .3, mr: .4, speed: .62, dmg: 0, interval: 1 },
}
const TIER = {
  1: { hp: 1200, grow: .01, dmg: [28, 42], bounty: 120, lives: 4 },
  2: { hp: 3200, grow: .02, dmg: [60, 90], bounty: 300, lives: 8 },
  3: { hp: 6000, grow: .06, dmg: [70, 110], bounty: 500, lives: 12 },
} as const
/** Height of each model at scale 1, for health bars and aiming. */
const MODEL_HEIGHT: Partial<Record<EnemyModel, number>> = {
  grunt: .74, wolf: .63, orc: 1.23, knight: 1.27, shaman: 1.03, golem: 1.62, wraith: 1.22, warlock: 1.22, troll: 1.52, spider: .52, skeleton: 1.05,
  bat: .21, gargoyle: .45, wyvern: .37, ogre: 2.2, lich: 2.4, hydra: 2.6, demon: 3, dragon: .77, summoner: 1.2, aegis: 1.3, crossbow: 1.11,
  imp: .55, raider: .84, boarrider: 1.37, mudling: .6, emberling: .6, magmabrute: 1.8, hurler: 2.02, scarab: .35, gremlin: .56, drummer: 1.2,
  ratking: 2.3, warlord: 2.7, treantking: 3.2, yeti: 2.7, minotaur: 2.9, scorpion: 2.1, crab: 1.9, piratecaptain: 2.5, tortoise: 2.2,
  phoenix: .94, foxspirit: 2.3, krakenspawn: 2.4, demonking: 3.5, slimeking: 2.2,
}

const ROSTER: ChapterBosses[] = [
  // 1 · Border Town: goblin raiders in the farmland.
  {
    minis: [
      ['hogBoss', '猪倌头目', 'Hog Boss', 'boarrider', 1.8, '#d9a066', 'beast', 'charge', [['我的猪比你的塔结实！', 'My hogs are tougher than your towers!']]],
      ['grainThief', '偷粮贼头', 'Grain Thief Chief', 'orc', 1.8, '#c2d97a', 'brute', 'haste', [['粮仓搬空了吗？快点！', 'Is the granary empty yet? Faster!']]],
    ],
    finals: [
      ['millcrusher', '磨坊破坏王', 'Millcrusher', 'ogre', 1.1, '#c9b28a', 'brute', 'stomp hurl:grunt',
        [['风车转得太慢，我帮你们拆了它！', 'Your windmill is too slow. I will knock it down for you!'], ['渡口归我们了！', 'The ford is ours!']]],
      ['orchardGlutton', '偷果大王', 'Orchard Glutton', 'troll', 1.7, '#b7d36a', 'beast', 'regen mend',
        [['吃完苹果，再来啃你们的城墙！', 'Apples first, then your walls!'], ['越打我，我越饿。', 'The more you hit me, the hungrier I get.']]],
      ['wolfmother', '灰狼母', 'Grey Wolfmother', 'wolf', 2.6, '#b9b9c9', 'swift', 'summon:wolf:2 charge',
        [['狼群，开饭了！', 'Pack, dinner time!'], ['羊在山坡上，你们在我嘴边。', 'The sheep are on the slope, and you are in my jaws.']]],
      ['bridgeTroll', '石桥巨怪', 'Bridge Troll', 'troll', 2, '#9aa5a0', 'brute', 'rubble hurl:grunt',
        [['过桥？先交过路费！', 'Want to cross? Pay the toll first!'], ['这座桥是我的床。', 'This bridge is my bed.']]],
    ],
  },
  // 2 · Greenwood: beasts of the deep forest.
  {
    minis: [
      ['brambleSpider', '荆棘蛛', 'Bramble Spider', 'spider', 2.2, '#8a6a4a', 'beast', 'summon:spiderling:2', [['网已经织好了。', 'The web is ready.']]],
      ['nightBat', '夜蝠王', 'Night Bat Lord', 'bat', 3.5, '#6a5a8a', 'flyer', 'summon:bat:2', [['吱——天黑了！', 'Screee! Night has fallen!']]],
    ],
    finals: [
      ['millRat', '磨坊鼠王', 'Mill Rat King', 'ratking', 1, '#e6ddd0', 'brute', 'summon:rat:4 hurl:rat',
        [['这磨坊里的面粉，全归我的孩子们！', 'Every sack of flour here belongs to my children!'], ['吱吱，咬断他们的绳子！', 'Squeak! Chew through their ropes!']]],
      ['barkhide', '树皮巨魔', 'Barkhide Troll', 'troll', 2.1, '#7a8f4a', 'tank', 'regen shield:physical fortify',
        [['橡树倒下之前，我是不会倒的。', 'I fall when the oaks fall.'], ['你们的箭只能挠痒痒。', 'Your arrows only tickle.']]],
      ['redtail', '赤尾狐王', 'Redtail Fox King', 'wolf', 2.3, '#f08040', 'swift', 'blink summon:wolf:2',
        [['追得上我吗？', 'Catch me if you can!'], ['狐狸丘上，狐狸说了算。', 'On Foxhill, the fox rules.']]],
      ['lanternBrood', '灯湖蛛后', 'Lantern Lake Broodqueen', 'spider', 2.6, '#8fd08a', 'beast', 'summon:spiderling:3 haste mend',
        [['灯一盏一盏地灭，网一张一张地织。', 'One lantern out, one web spun.'], ['孩子们，去湖边吃个饱！', 'Children, feast by the lake!']]],
    ],
  },
  // 3 · High Pass: mountain clans on the cliff roads.
  {
    minis: [
      ['cragHurler', '岩投手', 'Crag Hurler', 'hurler', 1.3, '#b0b8c0', 'brute', 'hurl:rat', [['接住这个！', 'Catch!']]],
      ['snowGargoyle', '雪翼石像鬼', 'Snowwing Gargoyle', 'gargoyle', 2, '#cfe0f0', 'flyer', 'summon:crow:2', [['山风在为我歌唱。', 'The mountain wind sings for me.']]],
    ],
    finals: [
      ['frostback', '霜背雪怪', 'Frostback Yeti', 'yeti', 1, '#e6f3ff', 'tank', 'stomp rubble mend',
        [['栈道太窄，正好一脚踩断！', 'Narrow walkway. One stomp and it snaps!'], ['冰瀑是我的滑梯。', 'The icefall is my slide.']]],
      ['whiteWolf', '白狼王', 'White Wolf King', 'wolf', 2.8, '#f0f4ff', 'swift', 'summon:wolf:3 charge rage fortify',
        [['嗷呜——山口是狼的地盘！', 'Awoo! The pass belongs to the wolves!'], ['闻到血的味道了。', 'I smell blood.']]],
      ['galewing', '狂风鹏', 'Galewing Roc', 'wyvern', 2, '#d6e6f0', 'flyer', 'disable haste drop:grunt:3',
        [['风往哪吹，我就往哪飞！', 'I go where the gale goes!'], ['你们的塔在风里发抖。', 'Your towers tremble in the wind.']]],
      ['avalancheOgre', '雪崩巨魔', 'Avalanche Ogre', 'ogre', 1.35, '#dfe9f5', 'tank', 'stomp rubble rage hurl:pikeling',
        [['听见山在响吗？那是我！', 'Hear the mountain rumble? That is me!'], ['整座山都会压在你们头上。', 'The whole mountain will come down on you.']]],
    ],
  },
  // 4 · Redsand Shoals: desert raiders and tomb things.
  {
    minis: [
      ['duneBeetle', '沙丘甲虫王', 'Dune Beetle King', 'scarab', 4, '#c8a050', 'tank', 'shield:physical', [['我的壳比城墙还硬。', 'My shell is harder than your walls.']]],
      ['mirageWitch', '蜃影巫', 'Mirage Witch', 'warlock', 1.7, '#f0d090', 'caster', 'blink', [['你看到的，只是幻影。', 'What you see is only a mirage.']]],
    ],
    bigs: [
      ['redsandColossus', '赤砂魔像', 'Redsand Colossus', 'golem', 2.5, '#d7a870', 'tank', 'stomp rubble fortify', [['沙子会埋掉一切。', 'The sand buries everything.']]],
      ['tombWyrm', '墓穴飞龙', 'Tomb Wyrm', 'wyvern', 2.5, '#e8d0a0', 'flyer', 'summon:scarab:3 disable', [['从墓里出来透透气。', 'Out of the tomb for some air.']]],
    ],
    finals: [
      ['banditChief', '沙匪头子', 'Sand Bandit Chief', 'raider', 2.3, '#d8a060', 'swift', 'charge haste drop:grunt:4',
        [['驼铃响了三声，就该我们动手了。', 'Three camel bells, then we strike.'], ['驿站里的金子，全装上骆驼！', 'Load every coin in the inn onto the camels!']]],
      ['oasisStinger', '绿洲毒蝎', 'Oasis Stinger', 'scorpion', .8, '#ecd66a', 'beast', 'burrow mend',
        [['水是我的，命也是我的。', 'The water is mine, and so are your lives.'], ['我在沙子下面等你们。', 'I wait for you under the sand.']]],
      ['sandmaw', '流沙巨口', 'Sandmaw', 'slimeking', .9, '#f0d090', 'tank', 'burrow split:slime:3 disable',
        [['脚下的沙子在动？那是我在吞你们的路。', 'Sand moving under you? That is me, swallowing your road.']]],
      ['redsandPharaoh', '赤砂法老', 'Redsand Pharaoh', 'lich', 1.25, '#ffd98a', 'caster', 'summon:skeleton:3 seal revive fortify',
        [['我在峡谷里睡了千年，你们吵醒了我。', 'I slept a thousand years in this gorge, and you woke me.'], ['起来吧，我的卫兵。', 'Rise, my guards.']]],
    ],
  },
  // 5 · Royal City: rebels storming the capital.
  {
    minis: [
      ['rebelSergeant', '叛军军士', 'Rebel Sergeant', 'crossbow', 2.1, '#c04a3a', 'swift', 'ranged', [['瞄准那个英雄！', 'Aim for the hero!']]],
      ['shieldCaptain', '盾卫队长', 'Shield Captain', 'aegis', 1.8, '#a0b0d0', 'tank', 'guard', [['盾牌举起来！', 'Shields up!']]],
    ],
    bigs: [
      ['siegeBreaker', '攻城锤巨人', 'Siege Breaker', 'ogre', 1.3, '#a08060', 'tank', 'stomp rubble hurl:pikeling', [['城门？一锤就开。', 'A gate? One swing and it opens.']]],
      ['mercWyrm', '佣兵飞龙', 'Mercenary Wyrm', 'wyvern', 2.4, '#c06040', 'flyer', 'disable drop:legionary:4', [['谁给钱，我替谁烧。', 'Whoever pays, I burn for.']]],
    ],
    finals: [
      ['scytheGeneral', '镰刀将军', 'Scythe General', 'knight', 2, '#d0b070', 'brute', 'charge guard drop:legionary:4',
        [['麦子熟了，该收割了。', 'The wheat is ripe. Harvest time.'], ['十字路口，就是你们的坟场。', 'This crossroads is your graveyard.']]],
      ['marketMaster', '黑市会长', 'Black-Market Master', 'summoner', 2, '#9a7ad0', 'caster', 'summon:rat:4 shield:magic mend disable',
        [['这条街上的每样东西都有价——包括你们的城。', 'Everything on this street has a price, your castle included.']]],
      ['fallenBishop', '堕落主教', 'Fallen Bishop', 'lich', 1.15, '#e0d8ff', 'caster', 'heal disable fortify',
        [['钟声停了，祈祷也没用了。', 'The bells have stopped. Prayers will not help.'], ['我来为你们的塔做最后的祷告。', 'I am here to read your towers their last rites.']]],
      ['rebelWarlord', '叛军督帅', 'Rebel Warlord', 'warlord', 1.1, '#e06a4a', 'brute', 'haste summon:knight:2 rage fortify drop:legionary:5',
        [['王冠会戴在我头上！', 'The crown will be mine!'], ['内城的门，今天一定要开！', 'The inner gate opens today!']]],
    ],
  },
  // 6 · Turtle Lake: swamp folk around the island turtle.
  {
    minis: [
      ['bogWitch', '沼泽女巫', 'Bog Witch', 'shaman', 2, '#7ab07a', 'caster', 'heal', [['泥巴会治好一切。', 'Mud heals everything.']]],
      ['leechLord', '水蛭之主', 'Leech Lord', 'mudling', 3, '#5a7a4a', 'beast', 'regen', [['吸一口，再吸一口。', 'One sip, then another.']]],
    ],
    bigs: [
      ['bogHydra', '沼泽双头蛇', 'Bog Hydra', 'hydra', .85, '#5f7f4f', 'beast', 'regen rubble mend', [['两张嘴，一张吃塔，一张吃人。', 'Two mouths: one for towers, one for you.']]],
      ['fogwing', '毒雾飞龙', 'Fogwing', 'wyvern', 2.5, '#8ab07a', 'flyer', 'haste summon:bat:2 disable', [['雾里看不见我。', 'You cannot see me in the fog.']]],
    ],
    finals: [
      ['reedCrab', '芦苇巨蟹', 'Reed Crab', 'crab', 1, '#8fd6a6', 'tank', 'shield:physical mend fortify',
        [['咔嚓！你们的塔像芦苇一样脆。', 'Snap! Your towers are as brittle as reeds.']]],
      ['gatorFiend', '渡口鳄魔', 'Gator Fiend', 'troll', 2.2, '#5a8a5a', 'beast', 'charge regen hurl:rat',
        [['渡口只进不出。', 'At this ford, nobody crosses back.'], ['水下有我的牙。', 'My teeth wait under the water.']]],
      ['rotMire', '腐泥之王', 'Rot Mire King', 'slimeking', 1, '#8aa060', 'beast', 'split:mudling:3 regen disable',
        [['腐烂的木板，正适合我。', 'Rotten planks suit me fine.'], ['把我打碎？那就有更多的我。', 'Smash me? Then there will be more of me.']]],
      ['cragshell', '岩甲巨龟', 'Cragshell Tortoise', 'tortoise', 1.1, '#b6c9a4', 'tank', 'shield:physical stomp revive fortify',
        [['我在湖底睡了一百年，背上长满了你们的城。', 'I slept a century under the lake. Your towns grew on my back.'], ['慢一点，才能走得远。', 'Slow and steady goes far.']]],
    ],
  },
  // 7 · Frostfields: the frost host on the white plains.
  {
    minis: [
      ['icefang', '冰牙狼', 'Icefang', 'wolf', 2.6, '#dff2ff', 'swift', 'charge', [['冰面上我跑得最快。', 'On the ice, nobody is faster.']]],
      ['frostShaman', '霜巫', 'Frost Shaman', 'shaman', 2, '#9ad0f0', 'caster', 'haste heal', [['寒风，护佑我们！', 'Cold wind, guard us!']]],
    ],
    bigs: [
      ['tundraYeti', '冰原雪怪', 'Tundra Yeti', 'yeti', 1.15, '#f0f8ff', 'tank', 'stomp rubble mend', [['吼！把雪球扔给我！', 'Roar! Throw me a snowball!']]],
      ['blizzardRoc', '暴雪鹏', 'Blizzard Roc', 'gargoyle', 2.6, '#cfe6ff', 'flyer', 'disable drop:pikeling:4', [['暴风雪来了。', 'The blizzard is here.']]],
    ],
    finals: [
      ['cedarTroll', '雪松巨魔', 'Cedar Troll', 'troll', 2.2, '#c8d8e8', 'tank', 'stomp regen fortify',
        [['营火灭了，你们就冻僵吧。', 'Fire is out. Now freeze.']]],
      ['frostWyrm', '霜翼巨龙', 'Frost Wyrm', 'wyvern', 2.6, '#bfeaff', 'flyer', 'ice mend drop:legionary:4',
        [['整个湖都结冰了，你们的塔也一样。', 'The lake froze. So will your towers.']]],
      ['auroraWitch', '极光巫师', 'Aurora Witch', 'warlock', 2, '#9af0d0', 'caster', 'blink disable shield:magic fortify',
        [['极光会带走你们的灵魂。', 'The aurora will carry off your souls.'], ['抓得住光吗？', 'Can you catch the light?']]],
      ['glacierColossus', '冰川巨像', 'Glacier Colossus', 'golem', 3, '#cfefff', 'tank', 'stomp ice rage mend',
        [['矿坑里的冰，比钢还硬。', 'The ice in these mines is harder than steel.'], ['冻住，碎掉！', 'Freeze, then shatter!']]],
    ],
  },
  // 8 · Sunset Isles: temple keepers and reef dwellers.
  {
    minis: [
      ['reefShaman', '珊瑚巫医', 'Reef Shaman', 'shaman', 2, '#f0a0a0', 'caster', 'heal', [['潮水会治好伤口。', 'The tide heals all wounds.']]],
      ['gullKing', '海鸥王', 'Gull King', 'gargoyle', 2, '#f0f0f0', 'flyer', 'summon:crow:3', [['嘎！抢光他们的鱼！', 'Kaw! Steal all their fish!']]],
    ],
    bigs: [
      ['templeBull', '神殿牛卫', 'Temple Bull Guard', 'minotaur', .9, '#e0c070', 'brute', 'charge seal fortify', [['神殿不容玷污！', 'The temple will not be defiled!']]],
      ['sunfireWyrm', '日焰飞龙', 'Sunfire Wyrm', 'wyvern', 2.6, '#ffb050', 'flyer', 'haste drop:pikeling:4', [['夕阳是我的翅膀。', 'The sunset is my wings.']]],
    ],
    finals: [
      ['sunsetPriest', '落日祭司', 'Sunset Priest', 'lich', 1.1, '#ffb070', 'caster', 'heal shield:magic disable summon:skeleton:3',
        [['太阳落下时，就是你们的末日。', 'When the sun sets, so do you.']]],
      ['scorpionKing', '沙蝎王', 'Sand Scorpion King', 'scorpion', 1, '#ffcf5a', 'beast', 'burrow rage summon:scarab:4',
        [['集市今天关门，因为我来了。', 'The market is closed today. I am here.'], ['尾巴上的毒，够你们喝一壶。', 'The venom in my tail is plenty for you all.']]],
      ['stackshell', '石林巨蟹', 'Stackshell Crab', 'crab', 1.25, '#f09464', 'tank', 'shield:physical stomp mend',
        [['浪拍不碎我的壳，你们更不行。', 'The waves cannot crack my shell. Neither can you.']]],
      ['obeliskWarden', '方尖碑守卫', 'Obelisk Warden', 'golem', 2.8, '#e0c890', 'tank', 'seal disable revive fortify',
        [['碑文写着：入侵者必败。', 'The glyphs say: the invader falls.'], ['我会再站起来，像这块碑一样。', 'Like this obelisk, I stand back up.']]],
    ],
  },
  // 9 · Skull Cove: the pirate fleet.
  {
    minis: [
      ['firstMate', '大副', 'First Mate', 'orc', 2, '#a07050', 'brute', 'haste', [['兄弟们，加把劲！', 'Put your backs into it, lads!']]],
      ['stormParrot', '雷鸣鹦鹉', 'Storm Parrot', 'gargoyle', 2, '#40c060', 'flyer', 'disable', [['嘎！投降！投降！', 'Squawk! Surrender! Surrender!']]],
    ],
    bigs: [
      ['coralTortoise', '珊瑚海龟', 'Coral Tortoise', 'tortoise', .8, '#ffab9c', 'tank', 'stomp shield:physical mend', [['背上的珊瑚，比你们的炮弹还硬。', 'The coral on my back is harder than your cannonballs.']]],
      ['stormWyrm', '风暴飞龙', 'Storm Wyrm', 'wyvern', 2.6, '#80a0d0', 'flyer', 'disable haste drop:grunt:4', [['跟着风暴走！', 'Follow the storm!']]],
    ],
    finals: [
      ['tuskCorsair', '獠牙海寇', 'Tusk Corsair', 'ogre', 1.1, '#8090a0', 'brute', 'stomp hurl:rat fortify',
        [['企鹅们，给我滚开！', 'Out of my way, penguins!']]],
      ['bonecoat', '骷髅船长', 'Bonecoat Captain', 'piratecaptain', 1, null, 'brute', 'summon:skeleton:3 ranged disable fortify',
        [['码头上的酒桶，一桶一桶点着！', 'Light the barrels on the dock, one by one!'], ['船员们，上岸抢！', 'Crew, ashore and plunder!']]],
      ['drownedAdmiral', '沉船幽灵', 'Drowned Admiral', 'wraith', 2.2, '#80c0d0', 'caster', 'blink summon:skeleton:2 revive mend disable',
        [['我的船沉了，你们的城也会沉。', 'My ship sank. Your castle will too.']]],
      ['cannonQueen', '炮台女王', 'Cannon Queen', 'hurler', 1.4, '#c06050', 'brute', 'hurl:imp rubble rage drop:grunt:4',
        [['开炮！把要塞轰下悬崖！', 'Fire! Blow the fort off the cliff!'], ['火药还多得是！', 'There is plenty more powder!']]],
    ],
  },
  // 10 · Crystal Deeps: things from under the mountain.
  {
    minis: [
      ['tunnelKing', '掘地虫王', 'Tunnel King', 'scarab', 4, '#a0a0c0', 'tank', 'burrow', [['地下全是我的路。', 'Every road underground is mine.']]],
      ['gemGremlin', '宝石小鬼头', 'Gem Gremlin Boss', 'gremlin', 3, '#ff80c0', 'swift', 'blink', [['亮晶晶的都是我的！', 'Everything shiny is mine!']]],
    ],
    bigs: [
      ['crystalWyrm', '晶翼龙', 'Crystal Wyrm', 'wyvern', 2.6, '#c9a8ff', 'flyer', 'ice disable', [['晶光会冻住一切。', 'Crystal light freezes all.']]],
      ['deeprock', '深岩巨像', 'Deeprock Colossus', 'golem', 2.8, '#707890', 'tank', 'rubble stomp fortify', [['矿道会塌在你们头上。', 'The tunnels will cave in on you.']]],
    ],
    finals: [
      ['glowcave', '萤光洞蛛', 'Glowcave Spider', 'spider', 2.8, '#70e0c0', 'beast', 'summon:spiderling:4 burrow mend disable',
        [['洞口的光，是我织网用的。', 'The cave mouth glows because I spin there.']]],
      ['amethystGolem', '紫晶魔像', 'Amethyst Golem', 'golem', 2.6, '#c0a0ff', 'tank', 'shield:magic stomp burrow mend',
        [['紫晶会把你们的魔法弹回去。', 'Amethyst throws your magic right back.']]],
      ['goblinKing', '哥布林大王', 'Goblin King', 'hurler', 1.6, '#90c060', 'brute', 'hurl:gremlin summon:gremlin:3 haste fortify drop:gremlin:4',
        [['营地里有的是哥布林，杀不完的！', 'The camp is full of goblins. You will never finish us!'], ['扔！再扔！', 'Throw! Throw again!']]],
      ['abyssMinotaur', '深渊牛魔', 'Abyss Minotaur', 'minotaur', 1, '#a07070', 'brute', 'charge stomp rage fortify',
        [['升降梯只往下走——带你们下地狱！', 'This lift only goes down. All the way down!'], ['哞——！让开！', 'MOOO! Get out of my way!']]],
    ],
  },
  // 11 · Emberforge: the forge legion.
  {
    minis: [
      ['forgeImp', '锻炉小魔头', 'Forge Imp Boss', 'imp', 3, '#ff7030', 'swift', 'blink', [['嘻嘻，烫手吧？', 'Hee hee, too hot to touch?']]],
      ['slagTroll', '熔渣巨魔', 'Slag Troll', 'troll', 2, '#806050', 'tank', 'regen', [['熔渣是我的早饭。', 'Slag is my breakfast.']]],
    ],
    bigs: [
      ['lavaWyrm', '熔岩飞龙', 'Lava Wyrm', 'wyvern', 2.6, '#ff7040', 'flyer', 'disable drop:gremlin:4', [['火雨来了！', 'Here comes the fire rain!']]],
      ['anvilHurler', '铁砧投手', 'Anvil Hurler', 'hurler', 1.5, '#606870', 'brute', 'hurl:emberling rubble fortify', [['当！当！接住这块铁！', 'CLANG! CLANG! Catch this iron!']]],
    ],
    finals: [
      ['cinderBrute', '炭烬蛮兵', 'Cinder Brute', 'magmabrute', 1.6, '#ff8040', 'brute', 'charge split:emberling:3 mend disable',
        [['烧吧，烧吧，烧成灰！', 'Burn, burn, burn to ash!']]],
      ['bridgeFiend', '熔桥魔', 'Lava Bridge Fiend', 'demon', .9, '#ff6030', 'brute', 'shield:physical rubble hurl:imp disable',
        [['桥塌了，你们就掉进熔岩里！', 'When the bridge falls, you fall into the lava!']]],
      ['obsidianColossus', '黑曜巨像', 'Obsidian Colossus', 'golem', 3, '#403040', 'tank', 'stomp shield:magic rage mend',
        [['黑曜石磨得锋利，切开你们的塔。', 'Obsidian, honed sharp, cuts through towers.']]],
      ['magmaTyrant', '熔岩暴君', 'Magma Tyrant', 'demon', 1.05, '#ff5020', 'brute', 'disable summon:emberling:3 shield:physical revive fortify',
        [['矮人的锻炉，现在归我了！', 'The dwarves\' forge is mine now!'], ['熔岩永不冷却！', 'Lava never cools!']]],
    ],
  },
  // 12 · Phoenix Peak: the phoenix and its fire court.
  {
    minis: [
      ['cinderBat', '火蝠王', 'Cinder Bat', 'bat', 3.5, '#ff6020', 'flyer', 'summon:bat:2', [['火星溅到你们身上了！', 'Sparks, all over you!']]],
      ['ashShaman', '灰烬巫医', 'Ash Shaman', 'shaman', 2, '#a0a0a0', 'caster', 'heal', [['灰烬之下，还有余温。', 'Under the ash, embers still glow.']]],
    ],
    bigs: [
      ['magmaGiant', '熔岩巨人', 'Magma Giant', 'magmabrute', 2.6, '#ff5010', 'tank', 'stomp rubble mend', [['大地在燃烧！', 'The ground is burning!']]],
      ['pyreWyrm', '焚天飞龙', 'Pyre Wyrm', 'wyvern', 2.6, '#ff9030', 'flyer', 'disable drop:legionary:4', [['天空也会着火。', 'Even the sky will burn.']]],
    ],
    finals: [
      ['sulfurSpirit', '硫磺火灵', 'Sulfur Spirit', 'emberling', 4, '#ffe060', 'swift', 'blink split:emberling:4 disable',
        [['泉水沸腾了，你们也会沸腾！', 'The springs boil, and so will you!']]],
      ['ashKnight', '灰烬骑士', 'Ash Knight', 'knight', 2.2, '#606060', 'brute', 'charge rage revive fortify drop:legionary:5',
        [['这座城已经烧过一次，再烧一次也无妨。', 'This town burned once. Twice is no trouble.']]],
      ['goldDrake', '熔金龙', 'Molten-Gold Drake', 'dragon', .9, '#ffd040', 'flyer', 'haste summon:emberling:2 disable mend',
        [['河里的金子都是我的宝藏！', 'All the gold in this river is my hoard!']]],
      ['blazePhoenix', '炎凤', 'Blaze Phoenix', 'phoenix', 1.3, '#ffa040', 'flyer', 'revive disable haste mend',
        [['我从火里来，也会从火里重生！', 'I came from fire, and from fire I rise again!'], ['看我的火雨！', 'Behold my rain of fire!']]],
    ],
  },
  // 13 · Glimmerwood: fey tricksters and witches.
  {
    minis: [
      ['pranksprite', '恶作剧精灵', 'Prankster Sprite', 'gremlin', 3, '#80ffd0', 'swift', 'blink', [['猜猜我在哪儿？', 'Guess where I am!']]],
      ['mossWitch', '苔藓巫', 'Moss Witch', 'shaman', 2, '#60a060', 'caster', 'heal', [['蘑菇汤，喝一口吧。', 'Have a sip of mushroom soup.']]],
    ],
    bigs: [
      ['grovewarden', '森林巨魔', 'Grovewarden Troll', 'troll', 2.6, '#60a080', 'tank', 'regen stomp fortify', [['这片林子归我管。', 'This wood is in my keeping.']]],
      ['faeWyrm', '仙翼龙', 'Fae Wyrm', 'wyvern', 2.6, '#c0a0ff', 'flyer', 'blink drop:gremlin:4', [['眨眼间，我就到了。', 'In a blink, I am there.']]],
    ],
    finals: [
      ['fireflyQueen', '萤火女王', 'Firefly Queen', 'bat', 4, '#d0ff80', 'flyer', 'blink heal disable summon:gremlin:3',
        [['萤火虫会带你们迷路。', 'The fireflies will lead you astray.']]],
      ['sporeLord', '孢子之王', 'Spore Lord', 'mudling', 3.5, '#d07090', 'beast', 'split:slime:4 regen mend disable',
        [['吸一口孢子，你们就睡着了。', 'One breath of spores and you will sleep.']]],
      ['hedgeWitch', '林中女巫', 'Hedge Witch', 'summoner', 2, '#80d060', 'caster', 'summon:crow:3 seal disable fortify',
        [['我的锅里正缺你们的塔。', 'My cauldron is missing a tower or two.'], ['乌鸦们，啄瞎他们！', 'Crows, peck out their eyes!']]],
      ['thornshard', '晶刺魔像', 'Thornshard Golem', 'golem', 2.8, '#a0e0c0', 'tank', 'shield:magic regen stomp disable',
        [['晶刺长得比你们修塔还快。', 'My thorns grow faster than you can build.']]],
    ],
  },
  // 14 · Wizard's Spire: the rogue mages of the tower.
  {
    minis: [
      ['grimoireImp', '魔典小鬼', 'Grimoire Imp', 'imp', 3, '#a080ff', 'swift', 'blink', [['翻到下一页！', 'Turn the page!']]],
      ['runawayApprentice', '叛逃学徒', 'Runaway Apprentice', 'summoner', 1.8, '#6060c0', 'caster', 'summon:imp:2', [['老师不会知道的。', 'The master will never know.']]],
    ],
    bigs: [
      ['archLich', '亡灵大法师', 'Arch Lich', 'lich', 1, '#9090d0', 'caster', 'summon:skeleton:4 shield:magic seal mend', [['死亡只是另一门课。', 'Death is just another lesson.']]],
      ['runeGolem', '符文魔像', 'Rune Golem', 'golem', 2.6, '#7070ff', 'tank', 'shield:magic stomp fortify disable', [['符文已经刻好。', 'The runes are carved.']]],
    ],
    finals: [
      ['echoMage', '回音法师', 'Echo Mage', 'warlock', 2, '#a0c0ff', 'caster', 'blink summon:imp:2 mend disable',
        [['回音会重复你们的惨叫。', 'The echoes will repeat your screams.']]],
      ['mirrorWraith', '镜中魅影', 'Mirror Wraith', 'wraith', 2.4, '#e0f0ff', 'caster', 'blink shield:magic disable mend',
        [['镜子里的我，比你们的塔多一个。', 'In the mirror there is always one more of me.']]],
      ['prismColossus', '棱光巨像', 'Prism Colossus', 'golem', 3.1, '#c9a8ff', 'tank', 'stomp ice shield:magic fortify',
        [['光被我折断，你们也一样。', 'I bend the light, and I will bend you.']]],
      ['rogueArchmage', '叛逆大法师', 'Rogue Archmage', 'lich', 1.3, '#8080ff', 'caster', 'blink disable seal summon:imp:3 revive drop:gremlin:5',
        [['整座法师塔的魔力都在我手里！', 'The power of the whole spire is in my hands!'], ['你们的法术，我早就学会了。', 'I learned your spells long ago.']]],
    ],
  },
  // 15 · Foxfire Maples: the fox court under the moon.
  {
    minis: [
      ['lanternGhost', '灯笼鬼', 'Lantern Ghost', 'wraith', 2, '#ffa040', 'caster', 'blink', [['跟着灯笼走吧……', 'Follow the lantern...']]],
      ['crowTengu', '鸦天狗', 'Crow Tengu', 'gargoyle', 2, '#303040', 'flyer', 'disable', [['羽扇一挥，塔就停了。', 'One wave of my fan, and your towers stop.']]],
    ],
    bigs: [
      ['redOni', '赤鬼', 'Red Oni', 'ogre', 1.3, '#e04040', 'brute', 'stomp charge hurl:gremlin mend', [['铁棒来了！', 'Here comes the iron club!']]],
      ['shadewing', '影翼龙', 'Shadewing', 'wyvern', 2.6, '#504070', 'flyer', 'haste disable drop:gremlin:4', [['影子比光跑得快。', 'Shadows outrun the light.']]],
    ],
    finals: [
      ['mapleMaiden', '红枫狐仙', 'Maple Fox Maiden', 'foxspirit', .9, '#ff7a4a', 'swift', 'blink heal fortify disable',
        [['枫叶落下的时候，你们的塔也会倒。', 'When the maple leaves fall, so will your towers.']]],
      ['moonshadow', '月影狐', 'Moonshadow Fox', 'foxspirit', 1, '#c0c8ff', 'swift', 'blink disable shield:magic mend',
        [['月亮是我的灯，你们看不清我。', 'The moon is my lantern. You cannot see me.']]],
      ['foxfireLord', '狐火灯主', 'Foxfire Lantern Lord', 'foxspirit', 1.05, '#60d0ff', 'swift', 'summon:wraith:2 haste seal fortify',
        [['一盏狐火，一条魂。', 'One foxfire, one soul.']]],
      ['ninetail', '九尾妖狐', 'Ninetail Fox Spirit', 'foxspirit', 1.25, '#ffb040', 'swift', 'blink disable summon:wraith:3 revive rage mend',
        [['九条尾巴，九条命，你们打得完吗？', 'Nine tails, nine lives. Can you take them all?'], ['狐冢里埋着的，都是不信我的人。', 'The barrow is full of those who doubted me.']]],
    ],
  },
  // 16 · Kraken Strait: the deep sea rises.
  {
    minis: [
      ['tidecaller', '唤潮者', 'Tidecaller', 'shaman', 2, '#60a0c0', 'caster', 'haste heal', [['潮水，涨起来！', 'Tide, rise!']]],
      ['corsairVanguard', '海寇先锋', 'Corsair Vanguard', 'raider', 2.2, '#507080', 'swift', 'charge', [['第一个冲上岸的有赏！', 'A reward for the first one ashore!']]],
    ],
    bigs: [
      ['krakenWhelp', '小海妖', 'Kraken Whelp', 'krakenspawn', .8, '#6ad0c8', 'beast', 'summon:slime:2 mend', [['妈妈就在后面。', 'Mother is right behind me.']]],
      ['thunderRoc', '雷鹏', 'Thunder Roc', 'gargoyle', 2.8, '#a0c0ff', 'flyer', 'disable drop:legionary:4', [['雷声就是我的叫声。', 'The thunder is my cry.']]],
    ],
    finals: [
      ['surfbreaker', '怒潮巨蟹', 'Surfbreaker Crab', 'crab', 1.3, '#58a8e8', 'tank', 'stomp shield:physical charge fortify',
        [['浪来了，我也来了！', 'Here comes the surf, and here come I!']]],
      ['stormDrake', '雷霆龙王', 'Storm Drake King', 'dragon', 1.1, '#8fd0ff', 'flyer', 'haste seal summon:gargoyle:2 mend',
        [['避雷针？我就是雷！', 'Lightning rods? I AM the lightning!']]],
      ['drownedGiant', '溺亡巨人', 'Drowned Giant', 'ogre', 1.4, '#608080', 'tank', 'stomp regen rubble hurl:rat disable',
        [['风车会再转起来——用你们的骨头。', 'The mills will turn again, on your bones.']]],
      ['abyssSpawn', '深渊海妖', 'Abyss Spawn', 'krakenspawn', 1.2, '#4fa8d0', 'tank', 'summon:slime:3 disable regen revive fortify',
        [['大海的深处，有比我更大的东西在看着你们。', 'In the deep, something bigger than me is watching you.'], ['浪会把你们卷走。', 'The waves will drag you under.']]],
    ],
  },
  // 17 · World Tree: beasts that rot the great tree.
  {
    minis: [
      ['thornRider', '荆棘骑手', 'Thorn Rider', 'boarrider', 2, '#5a7a3a', 'beast', 'charge', [['冲进荆棘丛！', 'Into the thorns!']]],
      ['barkShaman', '树皮巫医', 'Bark Shaman', 'shaman', 2, '#8a6a3a', 'caster', 'heal regen', [['树汁会治好我。', 'The sap will heal me.']]],
    ],
    bigs: [
      ['rootbound', '古根魔像', 'Rootbound Colossus', 'golem', 2.6, '#6a5a40', 'tank', 'stomp regen fortify', [['根扎得越深，我越强。', 'The deeper my roots, the stronger I grow.']]],
      ['canopyBrood', '林冠蛛母', 'Canopy Broodmother', 'spider', 3.2, '#405030', 'beast', 'summon:spiderling:4 mend disable', [['树冠上全是我的孩子。', 'The canopy is full of my children.']]],
    ],
    finals: [
      ['rootdigger', '掘根巨魔', 'Rootdigger Troll', 'troll', 2.4, '#806040', 'beast', 'burrow regen hurl:rat fortify',
        [['树根下面，全是我的地道。', 'Under the roots, every tunnel is mine.']]],
      ['canopyWyrm', '树冠飞龙', 'Canopy Wyrm', 'wyvern', 2.8, '#70c070', 'flyer', 'haste summon:bat:3 disable drop:pikeling:5',
        [['瀑布声盖住了我的翅膀声。', 'The falls drown out my wingbeats.']]],
      ['nineHydra', '九头蛇', 'Nine-Headed Hydra', 'hydra', 1.15, '#7aa06a', 'beast', 'regen summon:spider:2 rage mend disable',
        [['砍掉一个头，长出两个！', 'Cut one head off, two grow back!']]],
      ['rotheart', '腐心树王', 'Rotheart Treant King', 'treantking', 1.1, '#6a5a3a', 'tank', 'regen stomp summon:spider:2 revive fortify',
        [['世界之树的心已经被我腐蚀。', 'The World Tree\'s heart is rotting in my grip.'], ['砍不断的，是我的根。', 'My roots cannot be cut.']]],
    ],
  },
  // 18 · Dragon Ridge: the dragons and their riders.
  {
    minis: [
      ['drakeling', '幼龙', 'Drakeling', 'wyvern', 1.8, '#ff9050', 'flyer', 'haste', [['我也会喷火了！', 'I can breathe fire too!']]],
      ['dragonPriest', '龙祭司', 'Dragon Priest', 'warlock', 2, '#d06030', 'caster', 'shield:magic heal', [['龙神保佑！', 'The dragon god protects!']]],
    ],
    bigs: [
      ['wyrmLord', '飞龙领主', 'Wyrm Lord', 'wyvern', 3, '#c05030', 'flyer', 'disable haste drop:legionary:5', [['飞龙听我号令。', 'The wyrms obey me.']]],
      ['dragonblood', '龙血巨魔', 'Dragonblood Troll', 'troll', 2.6, '#a04030', 'tank', 'regen stomp shield:magic fortify', [['喝过龙血，刀枪不入。', 'I drank dragon blood. No blade can touch me.']]],
    ],
    finals: [
      ['boneDragon', '骸骨龙', 'Bone Dragon', 'dragon', 1, '#e8e0d0', 'flyer', 'summon:skeleton:3 revive disable mend',
        [['我死过一次，还会再爬起来。', 'I died once. I will rise again.']]],
      ['dragonKing', '龙王', 'Dragon King', 'dragon', 1.25, '#ffcf50', 'flyer', 'haste disable shield:magic fortify',
        [['跪下，凡人！龙王驾到！', 'Kneel, mortals! The Dragon King is here!']]],
      ['blackMatriarch', '黑龙母', 'Black Dragon Matriarch', 'dragon', 1.15, '#303030', 'flyer', 'summon:bat:3 ice rage mend',
        [['碰我的蛋？你们找死！', 'Touch my eggs? You want to die!']]],
      ['dragonfireWarlord', '龙焰督军', 'Dragonfire Warlord', 'warlord', 1.2, '#ff6030', 'brute', 'charge rubble rage revive fortify drop:legionary:5',
        [['熔炉里的龙焰，从没熄灭过。', 'The dragonfire in this furnace has never gone out.'], ['龙骑兵，冲锋！', 'Dragon riders, charge!']]],
    ],
  },
  // 19 · Shadow Realm: the demon host's vanguard.
  {
    minis: [
      ['shadeImp', '影魔', 'Shade Imp', 'imp', 3, '#6040a0', 'swift', 'blink', [['影子里都是我。', 'I am in every shadow.']]],
      ['doomDrummer', '末日鼓手', 'Doom Drummer', 'drummer', 2, '#603050', 'brute', 'haste guard', [['咚！咚！末日来了！', 'Boom! Boom! Doom is here!']]],
    ],
    bigs: [
      ['voidOgre', '虚空食人魔', 'Void Ogre', 'ogre', 1.3, '#3a2a50', 'tank', 'stomp seal mend hurl:gremlin', [['虚空会吞掉你们的塔基。', 'The void devours your pads.']]],
      ['nightwing', '夜翼龙', 'Nightwing', 'wyvern', 2.8, '#302050', 'flyer', 'disable ice drop:gremlin:4', [['夜晚永远不会结束。', 'The night will never end.']]],
    ],
    finals: [
      ['gatebreaker', '破门魔', 'Gatebreaker Fiend', 'demon', .95, '#603080', 'brute', 'charge rubble haste fortify hurl:imp',
        [['城门已经碎了，下一个是你们！', 'The gate is broken. You are next!']]],
      ['voidLibrarian', '虚空书灵', 'Void Librarian', 'lich', 1.2, '#6040a0', 'caster', 'seal disable blink summon:imp:2 mend',
        [['每一本书都记着你们失败的样子。', 'Every book here records how you fail.']]],
      ['gargoyleLord', '石像鬼领主', 'Gargoyle Lord', 'gargoyle', 3, '#504060', 'flyer', 'summon:gargoyle:2 shield:physical revive fortify',
        [['石头不会怕痛。', 'Stone feels no pain.']]],
      ['evernightQueen', '永夜女王', 'Evernight Queen', 'wraith', 2.8, '#402060', 'caster', 'blink disable heal summon:wraith:2 rage fortify',
        [['永夜大厅里，没有黎明。', 'In the Evernight Hall, dawn never comes.'], ['跪在黑暗里吧。', 'Kneel in the dark.']]],
    ],
  },
  // 20 · Demon's Lair: the Demon King's own court.
  {
    minis: [
      ['hellhound', '地狱犬', 'Hellhound', 'wolf', 2.8, '#ff4020', 'swift', 'charge', [['嗷——闻到你们的恐惧了！', 'Arooo! I smell your fear!']]],
      ['lairWarlock', '魔巢术士', 'Lair Warlock', 'warlock', 2, '#a020a0', 'caster', 'disable', [['魔王在看着呢。', 'The Demon King is watching.']]],
    ],
    bigs: [
      ['pitLord', '深渊领主', 'Pit Lord', 'demon', 1, '#a02030', 'brute', 'stomp summon:imp:3 fortify mend', [['深渊在召唤你们。', 'The pit is calling you.']]],
      ['doomWyrm', '末日飞龙', 'Doom Wyrm', 'dragon', .9, '#501030', 'flyer', 'disable haste drop:terracotta:4', [['末日已经起飞。', 'Doom has taken wing.']]],
    ],
    finals: [
      ['ravenLord', '鸦王', 'Raven Lord', 'gargoyle', 2.6, '#202030', 'flyer', 'summon:crow:4 disable blink mend fortify',
        [['乌鸦已经替你们唱好了挽歌。', 'The crows have sung your dirge already.']]],
      ['hellsmith', '魔焰铁匠', 'Hellforge Smith', 'magmabrute', 2.2, '#ff3010', 'tank', 'stomp shield:physical summon:emberling:3 rage fortify disable',
        [['我铸的每一把剑，都刻着你们的名字。', 'Every blade I forge bears your names.']]],
      ['broodQueen', '魔卵女王', 'Brood Queen', 'spider', 3.4, '#ff40c0', 'beast', 'summon:spiderling:5 regen ice revive disable',
        [['金字塔里每一颗卵，都是我的孩子。', 'Every egg in this pyramid is my child.']]],
      ['demonKing', '魔王', 'The Demon King', 'demonking', 1.15, null, 'brute', 'stomp disable seal summon:imp:3 haste rage revive mend fortify drop:terracotta:5',
        [['最后一战？不，这是你们的最后一天！', 'The final battle? No. Your final day!'], ['我亲自来拿你们的城堡。', 'I have come for your castle myself.'],
          ['你们的英雄，就到此为止了。', 'This is where your hero ends.']]],
    ],
  },
]

const TRAIT_OF: Record<string, EnemyTrait> = {
  stomp: 'stomp', summon: 'summoner', haste: 'haste', shield: 'shield', disable: 'disabler', rubble: 'rubble', seal: 'seal', ice: 'freeze', regen: 'regen',
  heal: 'healer', guard: 'guardian', charge: 'charge', rage: 'rage', revive: 'revive', burrow: 'burrow', blink: 'blink', hurl: 'thrower',
  split: 'splitter', ranged: 'ranged', mend: 'mending', fortify: 'fortify', drop: 'paratroops',
}
function build(spec: Spec, tier: 1 | 2 | 3, chapter: number): EnemyDef {
  const [id, zh, en, model, scale, tint, body, kit, taunts] = spec
  const b = BODY[body], t = TIER[tier]
  const flying = body === 'flyer'
  const dmg = (k: number) => Math.round(t.dmg[k] * b.dmg * (1 + chapter * .03))
  const def: EnemyDef = {
    id, name: tx(zh, en), model, scale,
    // A boss that gets back up starts with less, so both lives together weigh about as much as one.
    hp: Math.round(t.hp * (1 + t.grow * chapter) * b.hp * (/\brevive\b/.test(kit) ? .8 : 1) / 10) * 10,
    speed: b.speed, armor: b.armor, mr: b.mr,
    bounty: Math.round(t.bounty * (1 + chapter * .035)), lives: t.lives,
    dmg: [dmg(0), dmg(1)], interval: b.interval,
    boss: tier, traits: ['boss'],
    height: Math.round(((MODEL_HEIGHT[model] ?? 1.2) * scale + (flying ? 1.2 : 0)) * 100) / 100,
    taunts: taunts.map(([z, e]) => tx(z, e)),
  }
  if (tint) def.tint = tint
  if (flying) { def.flying = true; def.traits.push('air') }
  if (b.armor >= .5) def.traits.push('armored')
  if (b.mr >= .6) def.traits.push('magicResist')
  if (body === 'tank') def.slowResist = .4
  for (const piece of kit.split(' ')) {
    const [name, a, c] = piece.split(':')
    switch (name) {
      case 'stomp': def.stomp = { r: 2.5 + .3 * tier, stun: 1.1 + .3 * tier, dmg: 15 + 15 * tier, cd: 8.5 - tier * .5 }; break
      case 'summon': def.summon = { kind: a, count: Number(c), cd: 5 + 1.5 * tier }; break
      case 'haste': def.haste = { r: 5, mul: 1.3 + .05 * tier, dur: 4, cd: 12 }; break
      case 'shield': def.shield = { type: a as DamageType, dur: 2.6 + .3 * tier, cd: 11 }; break
      case 'disable': def.disable = { r: 4 + .5 * tier, dur: 2.2 + .1 * tier, cd: 12 }; break
      case 'rubble': case 'seal': case 'ice': def.jam = { mode: name as JamMode, cd: 17 - tier, count: tier >= 2 ? 2 : 1 }; break
      case 'regen': def.regen = Math.round(def.hp * .005); break
      case 'heal': def.heal = { amount: 25 + 20 * tier, r: 4, cd: 6 }; break
      case 'guard': def.guard = { r: 3.2, reduce: .25 + .05 * tier }; break
      case 'charge': def.charge = { cd: 11 - tier, dur: 1.2 + .2 * tier, mul: 2.2 }; break
      case 'rage': def.rage = { at: .35, mul: 1.25 + .05 * tier }; break
      case 'revive': def.revive = { hp: tier === 3 ? .3 : .25 }; break
      case 'burrow': case 'blink': def.dash = { cd: 18 - tier, dist: 2 + .4 * tier, style: name }; break
      case 'hurl': def.hurl = { kind: a, count: 2, cd: 9 - tier, ahead: 3.5 }; break
      // The three tricks of bigger bosses: a healing trance that a stun breaks, a cheer that hardens the host, and reinforcements from the sky.
      case 'mend': def.selfHeal = { pct: .08 + .02 * tier, dur: 3, cd: 24 - tier * 2 }; break
      case 'fortify': def.fortify = { r: 4 + .4 * tier, reduce: .2 + .05 * tier, dur: 5, cd: 15 }; break
      case 'drop': def.drop = { kind: a, count: Number(c), cd: 19 - tier, spread: 11 }; break
      case 'split': def.spawnOnDeath = { kind: a, count: Number(c) }; break
      case 'ranged': def.ranged = { range: 4.5, dmg: [18 * tier, 26 * tier], cd: 2 }; break
      default: throw new Error(`boss ${id}: unknown ability ${name}`)
    }
    const trait = TRAIT_OF[name]
    if (trait && !def.traits.includes(trait)) def.traits.push(trait)
  }
  return def
}

/** Every boss, by id. */
export const BOSSES: Record<string, EnemyDef> = {}
const MINIS: string[][] = [], BIGS: string[][] = []
/** The final boss of each level, in level order. */
export const FINAL_BOSSES: string[] = []
ROSTER.forEach((ch, c) => {
  const add = (spec: Spec, tier: 1 | 2 | 3) => {
    if (BOSSES[spec[0]]) throw new Error(`boss ${spec[0]} is listed twice`)
    BOSSES[spec[0]] = build(spec, tier, c)
    return spec[0]
  }
  MINIS.push(ch.minis.map(s => add(s, 1)))
  BIGS.push(ch.bigs ? ch.bigs.map(s => add(s, 2)) : [])
  for (const s of ch.finals) FINAL_BOSSES.push(add(s, 3))
  const rig = 'lord' + String(c + 1).padStart(2, '0')
  BOSSES[ch.finals[CHAPTER_SIZE - 1][0]].chapterModels = [rig + 'a', rig + 'b']
})

export interface BossPlan { minis: string[]; bigs: string[]; final: string }
/** Who leads each boss wave of a level: the chapter's own minis and bigs, taking turns level by level, then the previous chapter's
 * minis for crowded elite waves; and the level's own final boss. Levels with ten waves or fewer end before any big boss. */
export function bossPlanFor(n: number): BossPlan {
  const c = chapterIndex(n), i = (n - 1) % CHAPTER_SIZE
  const turn = <T>(list: T[]) => (i % 2 ? [...list].reverse() : list)
  // The first three chapters end by wave 10, so they never need a big boss; a level that did would borrow the next chapter's.
  const bigs = BIGS.slice(c).find(list => list.length)!
  return {
    minis: [...turn(MINIS[c]), ...(c > 0 ? MINIS[c - 1] : [])],
    bigs: turn(bigs),
    final: FINAL_BOSSES[n - 1],
  }
}

/** A boss's own lines, if it has any. */
export function bossTaunts(kind: string): Text[] | undefined {
  return BOSSES[kind]?.taunts
}
