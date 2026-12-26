// The boosts of an expedition: what each of them does, which of them belong together, and how three are drawn.
import type { GlyphName } from '../../../src/web/minigames/star-claw/glyphs'
import { seeded } from '../../../src/web/minigames/star-claw/dice'
import { t, type RaceId, type Text } from '../../../src/web/minigames/star-claw/types'
import { gather, type Gains } from './gains'

export type School = 'mine' | 'host' | 'fire' | 'wall' | 'wing' | 'iron' | 'ward' | 'land' | 'mind' | 'gift'
/** Two and four boosts of one school bring something on top. */
export const SCHOOLS: Record<School, { name: Text; glyph: GlyphName; two: Gains; four: Gains }> = {
  mine: { name: t('矿脉', 'Veins'), glyph: 'ore', two: { gold: 80 }, four: { eco: .12 } },
  host: { name: t('洪流', 'Tide'), glyph: 'march', two: { mods: { speed: .08 } }, four: { mods: { muster: .1 } } },
  fire: { name: t('火力', 'Fire'), glyph: 'swords', two: { mods: { reach: .05 } }, four: { mods: { damage: .1 } } },
  wall: { name: t('塔阵', 'Towers'), glyph: 'turret', two: { mods: { build: .25 } }, four: { mods: { tower: .25 } } },
  wing: { name: t('天穹', 'Wings'), glyph: 'drone', two: { mods: { speed: .06 } }, four: { arms: [0, 0, .15] } },
  iron: { name: t('钢铁', 'Steel'), glyph: 'robot', two: { mods: { hp: .05 } }, four: { arms: [0, .15, 0] } },
  ward: { name: t('护盾', 'Shields'), glyph: 'shield', two: { hull: .2 }, four: { ward: .08 } },
  land: { name: t('争夺', 'Places'), glyph: 'flag', two: { mods: { sites: .3 } }, four: { places: 1, mods: { damage: .04 } } },
  mind: { name: t('战术', 'Tactics'), glyph: 'beam', two: { charge: .15 }, four: { mods: { tactic: .3 } } },
  gift: { name: t('天赋', 'Gift'), glyph: 'star', two: { zeal: .25 }, four: { zeal: .5 } },
}
export interface Boost {
  id: string; school: School; name: Text; tip: Text; gains: Gains
  /** Strong ones, found with elites and now and then elsewhere. */
  rare?: true
  /** How often one may own it, once when left out. */
  stack?: number
  race?: RaceId
  /** Once more for every boost of this school one owns, itself included. */
  per?: { school: School; gains: Gains }
}
const b = (id: string, school: School, zh: string, en: string, tipZh: string, tipEn: string, gains: Gains, more: Partial<Boost> = {}): Boost => ({ id, school, name: t(zh, en), tip: t(tipZh, tipEn), gains, ...more })
const RARE = { rare: true } as const, TWICE = { stack: 2 } as const
export const BOOSTS: readonly Boost[] = [
  b('deepdrill', 'mine', '深层钻机', 'Deep drills', '钻头够得着第二层晶脉', 'The bits reach the second layer of crystal', { mods: { income: .16 } }, TWICE),
  b('scavengers', 'mine', '拾荒船队', 'Scavenger fleet', '跟在大军后面捡残骸，打得越凶赚得越多', 'They follow the army and melt down whatever falls', { mods: { bounty: .3 } }, TWICE),
  b('advance', 'mine', '预付货款', 'Paid in advance', '商会先付款，第一座兵营不用等', 'The guild pays up front: no waiting for the first camp', { gold: 150 }, TWICE),
  b('ownvein', 'mine', '早到的矿工', 'Early miners', '矿工比大军先落地，矿脉已经圈好', 'The miners landed before the army and staked out the vein', { vein: 2 }),
  b('goldrush', 'mine', '拆甲造矿机', 'Plates into drills', '核心外甲拆下来焊成了矿机', 'The outer plates of the core were welded into drills', { eco: .11, hull: -.25 }, RARE),
  b('freeport', 'mine', '自由港', 'Free port', '矿场越多，来做生意的船越多', 'The more mines, the more ships come to trade', { gold: 60 }, { ...RARE, per: { school: 'mine', gains: { eco: .05 } } }),
  b('draft', 'host', '扩编', 'Wider ranks', '每艘运兵船多塞一排人', 'One more row in every troop ship', { mods: { muster: .1 } }, TWICE),
  b('forward', 'host', '先遣营', 'Advance camp', '工兵先到一步，步兵营已经立好', 'The engineers were here first and the camp stands', { ready: [{ role: 'infantry', level: 2 }] }),
  b('fastmarch', 'host', '急行军', 'Forced march', '背包减半，脚程加快', 'Half the baggage, quicker feet', { mods: { speed: .14, muster: .05 } }),
  b('footdrill', 'host', '步兵操典', 'Infantry drill', '小兵也能撑住阵线', 'Even the small ones learn to hold the line', { arms: [.12, 0, 0] }, TWICE),
  b('greenhorns', 'host', '新兵潮', 'Flood of recruits', '人手翻了一番，护甲却不够分', 'Hands in plenty, but not enough armour to go round', { mods: { muster: .3, hp: -.12 } }, RARE),
  b('twincamps', 'host', '双营并立', 'Twin camps', '两座兵营同时开工', 'Two camps open their gates at once', { ready: [{ role: 'infantry' }, { role: 'veterans' }] }, RARE),
  b('hotbarrels', 'fire', '换装炮管', 'Fresh barrels', '新炮管散热快，扳机不用松', 'New barrels cool faster, so nobody lets go of the trigger', { mods: { haste: .09 } }, TWICE),
  b('heavyshot', 'fire', '重弹头', 'Heavy shot', '弹头加了一层晶矿芯', 'Every round has a crystal core', { mods: { damage: .09 } }, TWICE),
  b('scopes', 'fire', '远望镜组', 'Long scopes', '先看见，就先开火', 'Who sees first fires first', { mods: { reach: .08 } }),
  b('breachers', 'fire', '破城弹', 'Breaching rounds', '专门对付核心和炮塔的延时引信', 'Delayed fuses made for cores and towers', { mods: { siege: .35, damage: .03 } }),
  b('overheat', 'fire', '过热射击', 'Overheat', '拆掉护甲上的散热片，全装到枪上', 'The cooling fins went from the armour to the guns', { mods: { haste: .24, hp: -.1 } }, RARE),
  b('glasscannon', 'fire', '轻甲重炮', 'All guns, no plates', '省下装甲的重量，全换成弹药', 'All the weight of the armour now goes into ammunition', { mods: { damage: .26, hp: -.13 } }, RARE),
  b('gunsmith', 'wall', '炮匠', 'Gunsmith', '老炮匠随军，炮塔校得又准又狠', 'An old gunsmith travels along and tunes every tower', { mods: { tower: .28 } }, TWICE),
  b('firsttower', 'wall', '先立一塔', 'One tower first', '速射塔跟着第一船落地', 'A rapid tower comes down with the first ship', { ready: [{ role: 'rapid', level: 2 }] }),
  b('frames', 'wall', '加固骨架', 'Braced frames', '建筑多一层骨架，敌人拆起来费劲', 'One more frame in every building', { mods: { build: .4, sites: .15 } }),
  b('battery', 'wall', '纵深炮位', 'Gun line', '运兵舱腾出一半装炮塔', 'Half of the troop deck carries towers instead', { ready: [{ role: 'missile', level: 2 }, { role: 'beam' }], mods: { muster: -.06 } }, RARE),
  b('stepbystep', 'wall', '步步为营', 'Step by step', '大军跟着炮塔的火力慢慢推', 'The army walks slowly, under its own towers', { mods: { tower: .5, speed: -.12 } }, RARE),
  b('crossfire', 'wall', '塔楼呼应', 'Crossfire', '炮塔之间共享瞄准数据，越多越准', 'Towers share their aim: the more, the better', {}, { ...RARE, per: { school: 'wall', gains: { mods: { tower: .15 } } } }),
  b('tailwind', 'wing', '顺风航线', 'Tailwind', '航线贴着恒星风走，飞得稳打得准', 'Their lanes follow the solar wind', { arms: [0, 0, .12] }, TWICE),
  b('hangar', 'wing', '前置机库', 'Forward hangar', '机库随第一船落地', 'A hangar comes down with the first ship', { ready: [{ role: 'wings', level: 2 }] }),
  b('sharedeyes', 'wing', '空地协同', 'Shared eyes', '天上的给地上的报点', 'Those above call out targets for those below', { arms: [.06, 0, .08] }),
  b('skyfirst', 'wing', '制空优先', 'Sky first', '重甲部队的预算都给了飞行员', 'The budget of the heavy troops went to the pilots', { arms: [0, -.1, .32] }, RARE),
  b('flagship', 'wing', '旗舰随行', 'Flagship in tow', '船坞跟着舰队走，养它可不便宜', 'The dock travels along, and it is not cheap to feed', { ready: [{ role: 'fleet', level: 2 }], eco: -.06 }, RARE),
  b('plating', 'iron', '加厚装甲', 'Thicker plates', '重甲部队再焊一层', 'One more layer for the heavy troops', { arms: [0, .12, 0] }, TWICE),
  b('motorpool', 'iron', '前置车库', 'Motor pool', '车队先到，落地就能发车', 'The vehicles are here first and ready to roll', { ready: [{ role: 'vehicles', level: 2 }] }),
  b('vests', 'iron', '人手一甲', 'A vest for everyone', '从伙夫到炮手都穿上了护甲', 'From cook to gunner, everybody wears one', { mods: { hp: .1 } }, TWICE),
  b('walkers', 'iron', '巨型先锋', 'Giant vanguard', '工坊先建好，矿就少了些', 'The great works stand already, and some crystals went into them', { ready: [{ role: 'giants', level: 2 }], gold: -60 }, RARE),
  b('ironwall', 'iron', '铁壁推进', 'Iron advance', '重甲在前面顶着，谁也别想快', 'The heavy ones go in front, and nobody walks faster than they do', { arms: [0, .28, 0], mods: { speed: -.08 } }, RARE),
  b('webfield', 'ward', '力场织网', 'Woven field', '小型力场一个接一个连成网', 'Many small fields knit into one', { ward: .06 }, TWICE),
  b('outershell', 'ward', '核心外壳', 'Outer shell', '核心外面再套一层壳', 'One more shell around the core', { hull: .25 }, TWICE),
  b('fieldmedics', 'ward', '战地急救', 'Field medics', '受伤的当场包扎，接着打', 'Patched up on the spot and back into the line', { mods: { hp: .06 }, ward: .03 }),
  b('resonance', 'ward', '穹顶共振', 'Dome resonance', '力场罩得严实，枪口也被罩住一点', 'A tight dome, even for one’s own muzzles', { ward: .15, mods: { haste: -.06 } }, RARE),
  b('laststand', 'ward', '死守', 'No step back', '核心和建筑都按堡垒的规格造', 'Core and buildings are made like fortresses', { hull: .5, mods: { build: .3, hp: .06 } }, RARE),
  b('outpost', 'land', '前哨先行', 'Outpost', '侦察队先占下一处资源点', 'Scouts have already taken a place', { places: 1 }),
  b('garrison', 'land', '重兵把守', 'Strong garrisons', '占下来的地方谁也别想拿回去', 'What is taken stays taken', { mods: { sites: .45, build: .15 } }),
  b('runners', 'land', '抢点快队', 'Fast raiders', '跑得快的先摸到旗', 'Whoever runs faster gets there first', { mods: { speed: .1, sites: .2, damage: .03 } }),
  b('starmap', 'land', '旧日星图', 'Map of old', '照着图就能找到两处据点，买图花了钱', 'The map shows two places to take. It was not free', { places: 2, gold: -80 }, RARE),
  b('landlords', 'land', '寸土必争', 'Every inch', '守过的地方越多，兵越不肯退', 'The more they have held, the less they give way', { mods: { sites: .2 } }, { ...RARE, per: { school: 'land', gains: { mods: { damage: .045 } } } }),
  b('uplink', 'mind', '战术数据链', 'Tactical uplink', '指令少绕一圈，充能快一截', 'Orders take the short way, so everything charges faster', { mods: { tactic: .28 } }, TWICE),
  b('loaded', 'mind', '满仓出击', 'Fully loaded', '战术中枢在途中就开始充能', 'The tactics charge on the way', { charge: .45 }),
  b('drillbook', 'mind', '协同手册', 'Drill book', '号令一响，全军跟上', 'One signal, and everybody follows', { mods: { tactic: .14, haste: .05 } }),
  b('saturation', 'mind', '饱和轰炸', 'Saturation', '弹药先供战术，前线省着点打', 'Tactics get the ammunition first, the front line has to save', { mods: { tactic: .75, damage: -.05 } }, RARE),
  b('foresight', 'mind', '先手棋', 'First move', '开局第一分钟就有战术可用', 'Every tactic is ready within the first minute', { charge: .65, gold: 80, mods: { tactic: .15 } }, RARE),

  b('h-volley', 'gift', '齐射条令', 'Volley drill', '口令缩短成一个字', 'The command is down to one word', { zeal: .5 }, { race: 'human' }),
  b('h-silence', 'gift', '静默齐射', 'Silent volleys', '平时省着打，全攒到齐射里', 'Fire is saved up for the volleys', { zeal: 1.3, mods: { haste: -.08 } }, { race: 'human', ...RARE }),
  b('h-falcons', 'gift', '隼式护航', 'Falcon escort', '隼式战机从第一秒就在头顶', 'Falcons overhead from the first second', { ready: [{ role: 'wings' }], arms: [0, 0, .08] }, { race: 'human' }),
  b('h-titan', 'gift', '擎天先行', 'Skyholder first', '机甲工坊已经满负荷运转，电费惊人', 'The mech foundry runs at full power, and the bill is huge', { ready: [{ role: 'giants', level: 2 }], eco: -.05 }, { race: 'human', ...RARE }),
  b('h-orbit', 'gift', '轨道校射', 'Orbital spotting', '卫星早一步进入轨道，步枪兵跟着报点', 'The satellites are up early and the riflemen call the targets', { charge: .3, arms: [.06, 0, 0], mods: { tactic: .15 } }, { race: 'human' }),
  b('s-brood', 'gift', '多产', 'Fertile', '倒下一只，留下更多卵', 'Whoever falls leaves more eggs behind', { zeal: .5 }, { race: 'swarm' }),
  b('s-husks', 'gift', '薄壳快孵', 'Thin shells', '壳薄了，孵得快多了', 'Thinner shells hatch much sooner', { zeal: 1.3, mods: { hp: -.07 } }, { race: 'swarm', ...RARE }),
  b('s-molt', 'gift', '蜕壳', 'Molting', '迅爪虫蜕掉旧壳，冲得更快', 'Swiftclaws shed their old shells and run faster', { arms: [.08, 0, 0], mods: { speed: .12 } }, { race: 'swarm' }),
  b('s-behemoth', 'gift', '撼山幼崽', 'Young Mountainshaker', '巨虫窟里已经有一头快长成了，胃口很大', 'One of them is almost grown, and always hungry', { ready: [{ role: 'giants', level: 2 }], eco: -.05 }, { race: 'swarm', ...RARE }),
  b('s-scent', 'gift', '血腥味', 'Scent of blood', '战场上的残骸喂饱了母巢', 'The wrecks of the field feed the hive', { mods: { bounty: .25 }, zeal: .25 }, { race: 'swarm' }),
  b('r-lens', 'gift', '磨光透镜', 'Polished lenses', '光束汇得更紧', 'The beams meet in a finer point', { zeal: .8, mods: { damage: .03 } }, { race: 'radiant' }),
  b('r-single', 'gift', '众光一点', 'All on one', '人少了，每一束都落在同一处', 'Fewer hands, but every beam lands on the same spot', { zeal: 2.4, mods: { muster: -.06 } }, { race: 'radiant', ...RARE }),
  b('r-mirrors', 'gift', '镜盾轮值', 'Mirror watch', '镜盾卫轮流顶在前面', 'The mirror guards take turns in front', { arms: [0, .08, 0], ward: .04 }, { race: 'radiant' }),
  b('r-idol', 'gift', '日冕侍从', 'Attended by the Corona', '巨像殿里点着长明灯，光是灯油就不少', 'The hall of idols burns its lamps day and night', { ready: [{ role: 'giants', level: 2 }], eco: -.05 }, { race: 'radiant', ...RARE }),
  b('r-towers', 'gift', '灯塔同光', 'Lighthouses', '炮塔和前线盯着同一个目标', 'Towers and front line look at the same target', { mods: { tower: .16 }, zeal: .5 }, { race: 'radiant' }),
  b('d-coldshot', 'gift', '冷枪', 'Cold shot', '第一枪多瞄半秒', 'Half a second more for the first shot', { zeal: .4, mods: { damage: .03 } }, { race: 'dark' }),
  b('d-onehit', 'gift', '一击为先', 'First strike', '电容全压在第一枪上，后面慢一点', 'All the charge goes into the first shot', { zeal: 1.2, mods: { haste: -.05 } }, { race: 'dark', ...RARE }),
  b('d-nightwalk', 'gift', '夜行', 'Night walk', '还没被看见，已经走到跟前', 'Not seen until they are close', { mods: { speed: .14 }, zeal: .25 }, { race: 'dark' }),
  b('d-breaker', 'gift', '灭星前锋', 'Worldbreaker vanguard', '熔炉先开了火，别的先等等', 'The forge is lit first, the rest has to wait', { ready: [{ role: 'giants', level: 2 }], eco: -.05 }, { race: 'dark', ...RARE }),
  b('d-dismantle', 'gift', '拆解清单', 'Dismantling list', '拆下来的每个零件都登记入账', 'Every part taken off goes onto the books', { mods: { siege: .25, bounty: .2, damage: .03 } }, { race: 'dark' }),
  b('m-plunge', 'gift', '重坠', 'Heavy fall', '坠落时把核也带上', 'They take their cores down with them', { zeal: .7 }, { race: 'meteor' }),
  b('m-burnout', 'gift', '燃尽自己', 'Burn out', '烧得更亮，也更快', 'They burn brighter, and sooner', { zeal: 1.8, mods: { hp: -.05 } }, { race: 'meteor', ...RARE }),
  b('m-riders', 'gift', '彗尾先锋', 'Comet vanguard', '骑手踩着彗尾先到了', 'The riders came ahead on the tail of a comet', { ready: [{ role: 'vehicles' }], mods: { speed: .08 } }, { race: 'meteor' }),
  b('m-golem', 'gift', '巨灵先醒', 'The giant wakes', '巨灵醒得早，醒来就要吃晶矿', 'It woke early, and it eats crystals', { ready: [{ role: 'giants', level: 2 }], eco: -.05 }, { race: 'meteor', ...RARE }),
  b('m-dust', 'gift', '星尘归炉', 'Dust to the forge', '落下去的都收回来', 'Whatever has fallen is gathered again', { mods: { bounty: .25 }, zeal: .35 }, { race: 'meteor' }),
]
export const boostById = new Map(BOOSTS.map(o => [o.id, o]))
/** Two that were made for each other. */
export interface Pair { id: string; of: readonly [string, string]; name: Text; gains: Gains }
const pair = (one: string, two: string, zh: string, en: string, gains: Gains): Pair => ({ id: one + '+' + two, of: [one, two], name: t(zh, en), gains })
export const PAIRS: readonly Pair[] = [
  pair('greenhorns', 'vests', '有衣有人', 'Dressed at last', { mods: { hp: .08 } }), pair('draft', 'forward', '满员开营', 'Full from the start', { mods: { muster: .05 } }),
  pair('overheat', 'resonance', '冷却力场', 'Cooling field', { mods: { haste: .1 } }), pair('glasscannon', 'webfield', '力场代甲', 'Fields for plates', { ward: .06 }),
  pair('scopes', 'gunsmith', '观测校射', 'Spotted fire', { mods: { tower: .15 } }), pair('stepbystep', 'outpost', '前沿炮位', 'Guns up front', { mods: { sites: .4, speed: .08 } }),
  pair('skyfirst', 'hangar', '满天翼影', 'A sky full of wings', { arms: [0, 0, .1] }), pair('ironwall', 'motorpool', '钢铁洪流', 'River of steel', { mods: { speed: .1 } }),
  pair('saturation', 'loaded', '连环轰炸', 'One after the other', { mods: { tactic: .25 } }), pair('goldrush', 'outershell', '以矿养甲', 'Plates paid by drills', { eco: .06, hull: .1 }),
  pair('runners', 'garrison', '据点成网', 'A net of outposts', { places: 1 }), pair('scavengers', 'breachers', '拆完就卖', 'Break it, sell it', { mods: { bounty: .2 } }),
  pair('h-silence', 'heavyshot', '一轮定音', 'One round is enough', { mods: { damage: .06 } }), pair('s-husks', 'greenhorns', '生生不息', 'Never ending', { zeal: .5 }),
  pair('r-single', 'scopes', '一线天光', 'A single ray', { mods: { reach: .06 } }), pair('d-onehit', 'fastmarch', '来不及看清', 'Too fast to see', { zeal: .3 }), pair('m-burnout', 'draft', '漫天流火', 'Sky on fire', { zeal: .4 }),
]
const countOf = (owned: readonly string[], school: School) => owned.reduce((n, id) => n + Number(boostById.get(id)?.school === school), 0)
/** All that a set of boosts comes to, with what they add to each other. */
export function boostGains(owned: readonly string[]): Gains[] {
  const out: Gains[] = []
  for (const id of owned) { const boost = boostById.get(id); if (!boost) continue; out.push(boost.gains); if (boost.per) for (let n = countOf(owned, boost.per.school); n > 0; n--) out.push(boost.per.gains) }
  for (const school of Object.keys(SCHOOLS) as School[]) { const n = countOf(owned, school); if (n >= 2) out.push(SCHOOLS[school].two); if (n >= 4) out.push(SCHOOLS[school].four) }
  for (const { of, gains } of PAIRS) if (of.every(id => owned.includes(id))) out.push(gains)
  return out
}
export const total = (owned: readonly string[]) => gather(boostGains(owned))
export interface SchoolCount { school: School; n: number; next: 2 | 4 | null }
export const schoolsOf = (owned: readonly string[]): SchoolCount[] => (Object.keys(SCHOOLS) as School[]).map(school => { const n = countOf(owned, school); return { school, n, next: n < 2 ? 2 as const : n < 4 ? 4 as const : null } }).filter(o => o.n).sort((a, b) => b.n - a.n)
/** What a boost has to do with those one owns already. `ready` means it would work at once. */
export type Bond = { kind: 'pair'; with: string; name: Text; gains: Gains; ready: boolean } | { kind: 'school'; school: School; n: number; need: 2 | 4; gains: Gains; ready: boolean; with: string[] } | { kind: 'per'; school: School; n: number; gains: Gains; ready: true; with: string[] }
export function bondsOf(id: string, owned: readonly string[]): Bond[] {
  const boost = boostById.get(id)!, out: Bond[] = [], { school } = boost, peers = (of: School) => [...new Set(owned.filter(o => boostById.get(o)?.school === of))], n = countOf(owned, school) + 1
  for (const p of PAIRS) if (p.of.includes(id) && !(owned.includes(id))) { const other = p.of[0] === id ? p.of[1] : p.of[0]; if (owned.includes(other)) out.push({ kind: 'pair', with: other, name: p.name, gains: p.gains, ready: true }) }
  if (n <= 4 && n > 1) { const need = n <= 2 ? 2 : 4; out.push({ kind: 'school', school, n, need, gains: need === 2 ? SCHOOLS[school].two : SCHOOLS[school].four, ready: n === need, with: peers(school) }) }
  if (boost.per) out.push({ kind: 'per', school: boost.per.school, n: countOf([...owned, id], boost.per.school), gains: boost.per.gains, ready: true, with: peers(boost.per.school) })
  for (const other of new Set(owned)) { const o = boostById.get(other); if (o?.per?.school === school) out.push({ kind: 'per', school, n, gains: o.per.gains, ready: true, with: [other] }) }
  return out
}
/** Whether one may still take it. */
export const open = (boost: Boost, race: RaceId, owned: readonly string[]) => (!boost.race || boost.race === race) && owned.filter(id => id === boost.id).length < (boost.stack ?? 1)
/** Three different ones from three different schools. `luck` is the share of rare ones, 1 for elites. What one has begun to collect turns up more often. */
export function drawBoosts(seed: number, race: RaceId, owned: readonly string[], luck: number, only?: School, count = 3): string[] {
  const random = seeded(seed), out: string[] = [], pool = BOOSTS.filter(o => open(o, race, owned))
  for (let k = 0; k < count; k++) {
    const rare = random() < luck, used = new Set(out.map(id => boostById.get(id)!.school))
    const fits = (loose: number) => pool.filter(o => !out.includes(o.id) && (loose > 1 || !!o.rare === rare) && (loose > 0 || !used.has(o.school)) && (loose > 2 || !only || o.school === only))
    const list = [0, 1, 2, 3].map(fits).find(l => l.length) ?? []
    if (!list.length) break
    const weight = (o: Boost) => (o.race ? 1.8 : 1) * (1 + Math.min(2, countOf(owned, o.school)) * .45) * (PAIRS.some(p => p.of.includes(o.id) && p.of.some(id => id !== o.id && owned.includes(id))) ? 1.6 : 1)
    let at = random() * list.reduce((sum, o) => sum + weight(o), 0)
    out.push((list.find(o => (at -= weight(o)) < 0) ?? list[list.length - 1]).id)
  }
  return out
}
