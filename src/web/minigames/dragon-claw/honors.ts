// The journal travels with the battle save. The trophy book survives every campaign and expedition.
// All predicates use the same public events and completed orders as the player's field reports.
import { aidById, buildById, BUILDS, UNITS } from './content'
import type { Battle, Fx } from './engine'
import { GENERALS } from './generals'
import { TWISTS } from './levels'
import type { Side, Text } from './types'
import { TROPHY_KEY, wearForSession, type Award, type Regalia, type Slot } from './wardrobe'

const t = (zh: string, en: string): Text => ({ zh, en })
type Count = Record<string, number>
export type Mode = 'lesson' | 'story' | 'side' | 'challenge' | 'free' | 'endless'
export interface BattleRecord {
  side: Side; n: number; stars: number; won: boolean; mode: Mode; general: string; round: number; assisted: boolean
}
export interface Journal {
  id: string
  seen: Count
  actions: Count
  trained: Count
  flights: Count
  peak: number
  low: number
  maxHit: number
  maxQueue: number
  maxCamp: number
  maxDragon: number
  lastScan: number
  archived?: number
}
export function createJournal(): Journal {
  return { id: Date.now().toString(36) + '-' + Math.random().toString(36).slice(2), seen: {}, actions: {}, trained: {}, flights: {},
    peak: 0, low: 1, maxHit: 0, maxQueue: 0, maxCamp: 0, maxDragon: 0, lastScan: -100 }
}
export interface Book {
  seen: Count
  progress: Count
  unlocked: Count
  claimed: Count
  generals: Record<string, { wins: number; losses: number }>
  regalia: Regalia
  missions: Count
  secrets: Count
  settled: string[]
}
const empty = (): Book => ({ seen: {}, progress: {}, unlocked: {}, claimed: {}, generals: {}, regalia: {}, missions: {}, secrets: {}, settled: [] })
let volatile: Book | null = null
export function readBook(): Book {
  if (volatile) return structuredClone(volatile)
  try {
    const raw = JSON.parse(localStorage.getItem(TROPHY_KEY) ?? 'null')
    const book = empty()
    for (const key of Object.keys(book) as (keyof Book)[]) {
      if (raw?.[key] && typeof raw[key] === 'object' && Array.isArray(raw[key]) === (key === 'settled')) Object.assign(book, { [key]: raw[key] })
    }
    return book
  } catch { return empty() }
}
function writeBook(book: Book) {
  wearForSession(book.regalia)
  try { localStorage.setItem(TROPHY_KEY, JSON.stringify(book)); volatile = null }
  catch { volatile = structuredClone(book) }
}
const dragons = new Set(['wyvern', 'frost', 'black', 'loong', 'drake', 'bone', 'emperor'])
const count = (items: object) => Object.keys(items).length
const inc = (items: Count, key: string, n = 1) => items[key] = (items[key] ?? 0) + n
/** Called before the renderer drains battle.fx, including commands issued while the clock is stopped. */
export function observe(j: Journal, b: Battle, side: Side, events: readonly Fx[], general?: string) {
  const own = b.sides[side], a = j.actions
  j.peak = Math.max(j.peak, own.count)
  j.low = Math.min(j.low, own.core.hp / own.core.max)
  if (own.perilUntil > b.time) a.peril = 1
  const scout = b.ticks >= j.lastScan + 15 || b.winner !== null
  if (scout) {
    if (general) j.seen['general:' + general] = 1
    for (const state of b.sides) {
      j.seen['build:core' + state.side] = 1
      for (const id of state.built) j.seen['build:' + id] = 1
      for (const id of state.done) j.seen['tech:' + id] = 1
    }
    j.lastScan = b.ticks
    for (let i = 0; i < b.top; i++) if (b.alive[i]) j.seen['unit:' + UNITS[b.type[i]].id] = 1
    let camps = 0, nests = 0
    for (const s of b.structs) {
      if (s.kind === 'bastion') j.seen['build:bastion' + s.side] = 1
      if (s.side !== side || !s.alive) continue
      if (s.kind === 'camp') camps++
      if (s.def?.weapon && dragons.has(s.def.weapon.look)) nests++
      if (s.auto && own.auto && s.mending) inc(a, 'mending')
      j.maxQueue = Math.max(j.maxQueue, s.queue.length)
    }
    j.maxCamp = Math.max(j.maxCamp, camps); j.maxDragon = Math.max(j.maxDragon, nests)
  }
  for (const e of events) {
    if (e.k === 'die') j.seen['unit:' + UNITS[e.a].id] = 1
    if (e.k === 'bastion') j.seen['build:bastion' + e.side] = 1
    if (e.k === 'build') j.seen['build:' + e.id] = 1
    if (e.k === 'research') j.seen['tech:' + e.id] = 1
    if (e.k === 'aid' || e.k === 'cast' || e.k === 'resort') {
      j.seen['order:' + e.id] = 1
      const unit = aidById.get(e.id)?.unit
      if (unit) j.seen['unit:' + unit] = 1
    }
    if (e.side !== side) {
      if (e.k === 'raze') inc(a, 'fell:' + (buildById.get(e.id)?.kind ?? e.id))
      continue
    }
    switch (e.k) {
      case 'gift': a.gift = 1; break
      case 'cast': a['cast:' + e.id] = 1; break
      case 'mend': inc(a, e.id); break
      case 'aid': inc(a, 'aid:' + aidById.get(e.id)?.effect); break
      case 'squad': {
        const unit = b.structById(e.n)?.def?.unit
        if (unit) { j.seen['unit:' + unit] = 1; inc(j.trained, unit, e.a) }
        break
      }
      case 'launch': case 'twin':
        if (dragons.has(e.id)) { inc(j.flights, e.id); inc(a, 'flight') }
        if (e.k === 'twin') inc(a, 'twin')
        break
      case 'blast': case 'slam':
        j.maxHit = Math.max(j.maxHit, e.b); inc(a, e.k); break
      case 'turret': if (e.n) inc(a, 'stand'); break
      case 'upgrade': if (e.a === 5 && e.id !== 'core') inc(a, 'master'); break
      case 'resort': case 'relief': case 'art': case 'arc': case 'screen': case 'raise':
      case 'rise': case 'gust': case 'rain': case 'heal': case 'tower': case 'build':
        inc(a, e.k); break
    }
  }
  if (scout || events.some(e => e.k === 'build' || e.k === 'cast' || e.k === 'aid' || e.k === 'research' || e.k === 'resort')) {
    const keys = Object.keys(j.seen)
    if (keys.length !== j.archived) {
      const book = readBook()
      if (keys.some(key => !book.seen[key])) { Object.assign(book.seen, j.seen); writeBook(book) }
      j.archived = keys.length
    }
  }
}

export const CATEGORIES = {
  colors: t('两军战史', 'Campaigns'), line: t('交锋', 'Front line'), craft: t('经营', 'Logistics'),
  wing: t('空地协同', 'Air & land'), command: t('军略', 'Orders'), journey: t('远征', 'Expedition'), world: t('山河', 'Lands'),
}
export type Category = keyof typeof CATEGORIES
export const SLOTS: Record<Slot, Text> = {
  armor: t('战甲', 'Armor'), dragon: t('龙冠', 'Dragon crown'), fort: t('城饰', 'Fortification'), banner: t('军旗', 'Standard'),
  title: t('称号', 'Title'), badge: t('徽章', 'Insignia'), strike: t('攻击特效', 'Attack effect'), kill: t('击溃特效', 'Defeat effect'),
}
export interface Honor {
  id: string; category: Category; name: Text; task: Text; target: number; award: Award
}
const palette = [
  ['#ffd580', .11, 'gold'], ['#7ddaff', .55, 'frost'], ['#eea8ff', .8, 'dark'],
  ['#ff9978', .041, 'fire'], ['#87efc1', .42, 'soul'], ['#a4bcff', .635, 'storm'],
] as const
const list: Honor[] = []
function series(category: Category) {
  return (id: string, zh: string, en: string, task: string, hint: string, target = 1, slot: Slot = 'title', cut = 0) => {
    const name = t(zh, en), [color, hue, element] = palette[(list.length * 5 + id.length) % palette.length]
    list.push({ id, category, name, task: t(task, hint), target, award: { id, name, slot, hue: [hue, .86], color, element, cut } })
  }
}
const war = series('colors'), line = series('line'), craft = series('craft'), wing = series('wing')
const order = series('command'), road = series('journey'), land = series('world')
war('win', '第一面旗', 'First colors', '赢下第一场战斗', 'Win a battle', 1, 'banner')
war('training', '初出军校', 'Graduate', '完成全部 5 场教学', 'Complete all five lessons', 5, 'badge')
war('blue', '风过城门', 'Gates of wind', '龙爪军团在教学外获胜', 'Win as the Legion outside training', 1, 'armor')
war('red', '赤甲出城', 'Red sortie', '赤城守军在教学外获胜', 'Win as the City outside training', 1, 'fort')
war('both', '共饮一河', 'One river', '教学外分别率两军获胜', 'Win with both armies outside training', 2)
war('stars', '满天星', 'Star chart', '主线取得 30 星', 'Collect 30 story stars', 30, 'dragon')
war('full', '众星归位', 'Celestial order', '主线取得全部 150 星', 'Collect all 150 story stars', 150, 'dragon', 1)
war('all', '两岸停战', 'Two shores at peace', '打通两条主线', 'Clear both campaigns', 50, 'armor', 1)
war('duel', '野战家', 'Field officer', '自由对战获胜', 'Win a free battle', 1, 'kill')
war('three', '捷报', 'Dispatch', '主线获得一次三星', 'Earn three stars in a story battle', 1, 'strike')
war('allfoes', '知己知彼', 'Know the foe', '在教学外战胜所有指挥官', 'Beat every commander outside training', GENERALS.length, 'fort', 1)
for (const side of [0, 1] as const) {
  const chapters = side ? [['守关人','Keeper'],['护城者','Warden'],['赤铜将','Bronze marshal'],['帝都柱石','Royal shield'],['灯火万户','A thousand lights']]
    : [['过河卒','Ford scout'],['逐风者','Windrunner'],['破关将','Siegebreaker'],['霜刃骑士','Frost knight'],['龙爪统帅','Lord of claws']]
  chapters.forEach(([zh,en], i) => war('chapter' + side + i, zh, en, '完成' + (side ? '赤城' : '龙爪') + '第 ' + (i + 1) + ' 章五战',
    'Clear all five battles in ' + (side ? 'City' : 'Legion') + ' chapter ' + (i + 1), 5, (['banner','badge','strike','dragon','armor'] as const)[i], +(i >= 2)))
}
line('rush', '渡河如风', 'Fleet crossing', '180 秒内取胜', 'Win in 180 s')
line('bolt', '雷霆万钧', 'Thunderhead', '120 秒内攻破核心', 'Break the enemy core within 120 s', 1, 'strike', 1)
line('survive', '守得云开', 'After the storm', '鏖战超过 300 秒后取胜', 'Win after 300 s', 1, 'fort')
line('pristine', '无痕', 'Untouched', '核心满血取胜', 'Win at full core health', 1, 'badge')
line('stubborn', '寸土不让', 'Stand firm', '三分钟以上的胜局中不损失建筑位上的建筑', 'Win after 3 min without losing a building on a site')
line('safe', '悉数带回', 'Safe passage', '出兵至少 150，损失不到三成并取胜', 'Win after mustering 150 troops and losing under 30%', 1, 'banner')
line('march', '千人斩', 'Thousand down', '一场胜局中敌军损失 1000 人', 'Win a battle in which the enemy loses 1,000 troops', 1000, 'kill')
line('storm', '破军', 'Rout', '一场胜局中敌军损失 3000 人', 'Win a battle in which the enemy loses 3,000 troops', 3000, 'kill', 1)
line('mass', '漫山遍野', 'Sea of shields', '己方同时在场 250 名士兵', 'Field 250 troops at once', 250, 'armor')
line('host', '万马奔腾', 'Stampede', '己方同时在场 600 名士兵', 'Field 600 troops at once', 600, 'armor', 1)
line('cohort', '铁骑先登', 'First charge', '一场内发动 20 次冲撞', 'Trigger 20 charges in one battle', 20, 'strike')
line('crush', '摧枯拉朽', 'Shatter', '一次爆炸或冲撞命中 12 名敌军', 'Hit 12 troops in one blast or charge', 12, 'kill')
line('campRaid', '拆营拔寨', 'Campbreaker', '一场中摧毁 3 座兵营', 'Raze 3 camps in one battle', 3, 'badge')
line('batteryRaid', '拆弦', 'Unstrung', '一场中摧毁两座攻击建筑', 'Raze 2 attack buildings in one battle', 2, 'strike')
line('gate', '推开天门', 'Gatecrasher', '一场战斗攻破两座城门', 'Break two gates in one battle', 2, 'fort')
line('steady', '金汤', 'Stone and mortar', '赤城获胜且至少一座城门存活', 'Win as the City with a gate standing', 1, 'fort')
line('revive', '伤兵归队', 'Recalled', '触发士兵复起', 'Have a soldier rise after falling', 1, 'kill', 1)
line('comeback', '绝处逢生', 'Against the odds', '陷入绝境后反胜', 'Win after the last resorts open', 1, 'armor', 1)
line('one', '风中残灯', 'Last glimmer', '核心一度低于两成后反胜', 'Win after core health falls below 20%', 1, 'banner', 1)
craft('treasury', '金库', 'The vault', '单场赚取 3000 龙晶', 'Earn 3,000 crystals in one battle', 3000, 'badge')
craft('trade', '日进斗金', 'Trade winds', '单场赚取 8000 龙晶', 'Earn 8,000 crystals in one battle', 8000, 'fort', 1)
craft('invest', '百废俱兴', 'Rising walls', '单场花费 5000 龙晶', 'Spend 5,000 crystals in one battle', 5000)
craft('idle', '后勤有道', 'Well supplied', '取胜时留存 1000 龙晶', 'Finish a win with 1,000 crystals in reserve', 1000, 'banner')
craft('hand', '小锤轻敲', 'Hammer and nails', '一战中亲手修复建筑 3 次', 'Issue 3 paid repairs in one battle', 3, 'badge')
craft('auto', '常备工班', 'Night crew', '胜局中观察到 20 次自动维修中的建筑，每秒每座计一次', 'Win with 20 building-seconds of active auto repair', 20, 'fort')
craft('refit', '拆旧立新', 'Make room', '一战中拆除两座建筑并取胜', 'Demolish two of your buildings and win', 2)
craft('rise', '新城', 'New city', '单场下令建造 10 次', 'Place 10 buildings in a battle', 10, 'fort')
craft('siege', '满营', 'Full muster', '同时拥有 6 座兵营', 'Maintain 6 camps at once', 6, 'banner')
craft('bastion', '六塔齐鸣', 'Six spires', '将核心升到 6 级', 'Reach core level 6', 6, 'fort', 1)
craft('thrift', '轻装上阵', 'Travel light', '核心维持 1 级取胜', 'Win with a level 1 core')
craft('work', '研习者', 'Apprentice', '单场完成 4 项科技', 'Finish 4 technologies in one battle', 4, 'badge')
craft('scholar', '博学', 'Polymath', '单场完成 12 项科技', 'Finish 12 technologies in one battle', 12)
craft('scholar2', '万卷楼', 'The library', '单场完成 24 项科技', 'Finish 24 technologies in one battle', 24, 'fort', 1)
craft('joint', '四院会盟', 'Alliance of guilds', '在一战中完成四种辅助建筑的研发', 'Finish a technology in each of the four halls in a battle', 4, 'armor', 1)
craft('shift', '流水线', 'Assembly line', '让一座建筑同时排队 3 项研究或技艺', 'Queue 3 projects in a single building', 3)
craft('master', '立派', 'Found a school', '升级一座建筑到第 5 级并选定方向', 'Choose an upgrade path at level 5', 1, 'banner')
craft('master2', '百家争鸣', 'Many schools', '一战中选定 3 次升级方向', 'Choose 3 building paths in one battle', 3, 'banner', 1)
craft('art', '艺成', 'Craftsman', '在一战中练成 3 个技艺等级', 'Finish 3 art ranks in one battle', 3, 'strike', 1)
craft('tower', '沿街烽火', 'Watchfires', '研究附属塔并让其出手 10 次', 'Have researched guard towers fire 10 times in one battle', 10, 'kill')
wing('sortie', '龙翼破空', 'First flight', '龙巢派出一条龙', 'Launch a dragon from a nest', 1, 'dragon')
wing('skies', '长空常在', 'Sky patrol', '一战中龙巢出击 50 架次', 'Launch 50 dragon sorties in one battle', 50, 'dragon', 1)
wing('flight', '千翼', 'A thousand wings', '让 3 类巨龙在同一战中出击', 'Launch three different kinds of dragon in one battle', 3, 'dragon', 1)
wing('nests', '云上城', 'City of clouds', '同时拥有四座龙巢或龙殿', 'Maintain four dragon nests or palaces at once', 4, 'fort')
wing('twins', '比翼', 'In formation', '触发一次多重出击', 'Trigger a simultaneous volley from a branching upgrade', 1, 'dragon')
wing('shield', '飞矢难入', 'Clear skies', '拦截敌方攻击建筑的一发攻击', 'Intercept a strike from an enemy battery', 1, 'strike', 1)
wing('arc', '连环雷', 'Chain of lightning', '在一战中触发 10 跳连锁闪电', 'Trigger 10 lightning jumps in a battle', 10, 'strike')
wing('drizzle', '甘霖', 'Welcome rain', '让神龙的瑞雨治疗战友', 'Trigger blessed rain with the sky loong', 1, 'dragon', 1)
wing('bones', '骨中有火', 'A spark in bone', '让骨龙唤起援军', 'Have a bone dragon raise reinforcements', 1, 'kill', 1)
wing('gust', '下击风', 'Downwind', '触发攻击建筑的击退效果', 'Trigger knockback from a battery', 1, 'banner')
wing('noair', '脚踏实地', 'Grounded', '不用飞龙或飞行兵营赢下战斗', 'Win with neither dragon sorties nor flying camps')
wing('mixed', '海陆空', 'Combined arms', '一战中派出步兵、飞行士兵和巨龙并取胜', 'Win with infantry, flying troops and dragon sorties', 1, 'armor', 1)
wing('deflect', '擒龙', 'Dragon snare', '面对敌方龙巢，不派巨龙并取胜', 'Defeat a foe with a dragon nest without launching dragons', 1, 'kill')
wing('beast', '四面合围', 'Encircle', '同场出动骑兵、巨人与飞行士兵', 'Train cavalry, giants and fliers in the same battle', 1, 'armor')
wing('bringers', '天降援兵', 'Death from above', '一战中召唤神龙并让龙殿出击', 'Call in a loong and launch one from its palace in one battle', 1, 'dragon', 1)
wing('battering', '车轮滚滚', 'War wheels', '训练 20 辆破城车并取胜', 'Train 20 rams and win', 20, 'armor')
wing('heal', '妙手', 'Healing hands', '让潮汐祭司治疗战友', 'Have a tide priest heal a comrade', 1, 'badge')
wing('imps', '爆竹', 'Firecrackers', '训练 100 只爆弹小鬼并取胜', 'Train 100 bomb imps and win', 100, 'strike')
wing('drums', '鼓角争鸣', 'Drums and horns', '同场训练战鼓手、火弩手和赤盾卫', 'Train drummers, crossbows and wardens in the same battle', 1, 'banner')
order('orders', '连发三令', 'Three decrees', '一场发出三道战略命令', 'Spend strategy points three times in one battle', 3, 'badge')
order('quiet', '无声之战', 'Silent ranks', '不使用战略点或主动技能取胜', 'Win without spending strategy points or using active skills')
order('active', '法术连发', 'Spellweaver', '一战施放 5 次主动技能', 'Cast five active skills in a battle', 5, 'strike')
order('stormCall', '翻云覆雨', 'Weather maker', '同一战中使用全部四种研究技能', 'Cast all four researched skills in one battle', 4, 'kill', 1)
order('resort', '绝境反击', 'Last resort', '在绝境中发出反击指令', 'Use a last resort', 1, 'strike')
order('stand', '最后堡垒', 'Last fortress', '让切换到自守的核心开火', 'Let your core fire while making a stand', 1, 'fort')
order('relief', '旗帜未倒', 'Still flying', '核心派出援兵后赢下战斗', 'Win after receiving relief from the core', 1, 'banner', 1)
order('disrupt', '釜底抽薪', 'Empty wagons', '同一战中切断收入并封锁敌营', 'Cut enemy income and block camps in one battle')
order('mend', '春回', 'Spring again', '同场使用全体抢修和全军无敌', 'Use army-wide invulnerability and mass repairs in one battle', 1, 'fort')
order('backing', '有钱有兵', 'Well backed', '同场召唤部队并请求龙晶', 'Summon troops and crystals in one battle', 1, 'badge')
order('secret', '藏锋', 'Veiled blade', '上一场输给某位指挥官，随后战胜同一人', 'Win against a commander you lost to on your previous encounter', 1, 'armor', 1)
road('first', '启程', 'Trailhead', '无尽远征赢下第一战', 'Win the first expedition battle', 1, 'banner')
road('fifth', '精锐交锋', 'Elite clash', '远征赢下第 5 战', 'Win expedition battle 5', 1, 'strike')
road('tenth', '名将之敌', 'Rival of legends', '远征赢下第 10 战', 'Win expedition battle 10', 1, 'armor', 1)
road('quarter', '跨越群山', 'Across the mountains', '远征赢下第 25 战', 'Win expedition battle 25', 1, 'dragon', 1)
road('half', '战旗向海', 'Banner at sea', '远征赢下第 50 战', 'Win expedition battle 50', 1, 'fort', 1)
road('century', '百战龙骑', 'Century rider', '远征赢下第 100 战', 'Win expedition battle 100', 1, 'armor', 1)
road('relentless', '百战之后', 'Beyond a hundred', '远征越过百战后继续获胜', 'Win beyond expedition battle 100')
road('rest', '无伤整备', 'Pristine camp', '远征核心满血且建筑无损失获胜', 'Win an expedition battle at full core health without losing a site building', 1, 'badge')
road('beyond', '奇兵', 'Irregulars', '完成全部十场支线', 'Win all ten side missions', 10, 'banner', 1)
road('most', '壮志未酬', 'No task too great', '完成全部十场挑战', 'Win all ten challenges', 10, 'kill', 1)
land('north', '仰望北辰', 'Polestar', '在第一章地图找到北辰', 'Find the North Star on the chapter I map', 1, 'badge')
land('whale', '听见潮声', 'Whale song', '在第三章地图找到白鲸', 'Find the white whale on the chapter III map', 1, 'banner')
land('nest', '团聚', 'Coming home', '在第五章地图找到归巢', 'Find the nest on the chapter V map', 1, 'dragon')
land('secrets', '星图收藏家', 'Stargazer', '找到三处地图彩蛋', 'Find the three map secrets', 3, 'dragon', 1)
for (const [twist, { name }] of Object.entries(TWISTS)) {
  land('weather' + twist, name.zh + '之誓', 'Oath of ' + name.en, '在「' + name.zh + '」条件下获胜', 'Win under ' + name.en)
}
land('mirror', '镜中河', 'Mirror river', '在镜像地形获胜', 'Win on a mirrored field', 1, 'badge')
land('roads', '兵分三路', 'Three roads', '在三路地图获胜', 'Win on a map with three lanes', 1, 'armor')
const rewards = [
  ['渡船灯','Ferry lantern'], ['折翼箭','Wingbreaker'], ['星落盾','Star shield'], ['归途','Homebound'], ['砾金冠','River gold'],
  ['暖焰','Warmth'], ['熔钢','Crucible'], ['听风','Wind reader'], ['余晖','Afterglow'], ['朝霞','First light'],
  ['双刃戟','Twin glaive'], ['烛龙','Torch dragon'], ['重甲台','Iron keep'], ['流火','Falling fire'], ['裂冰','Icebreaker'],
  ['银骑','Silver rider'], ['幽冥翼','Wings of dusk'], ['城之眼','Watchful eye'], ['霜雷','Ice storm'], ['流萤','Fireflies'],
]
rewards.forEach(([zh, en], i) => {
  const challenge = i >= 10, n = i + 56
  road('mission' + n, zh, en, '完成' + (challenge ? '挑战' : '支线') + ' ' + (i % 10 + 1),
    'Win ' + (challenge ? 'challenge ' : 'side mission ') + (i % 10 + 1), 1, (['armor', 'dragon', 'fort', 'strike', 'kill'] as const)[i % 5], +challenge)
})
export const HONORS: readonly Honor[] = list
export const missionReward = (n: number) => HONORS.find(h => h.id === 'mission' + n)?.award

function unlock(book: Book) {
  const newly: Text[] = []
  for (const h of HONORS) if (!book.unlocked[h.id] && book.progress[h.id] >= h.target) {
    book.unlocked[h.id] = Date.now()
    newly.push(h.name)
  }
  writeBook(book)
  return newly
}
export function mapSecret(id: string): void {
  if (!['north','whale','nest'].includes(id)) return
  const book = readBook()
  if (book.secrets[id]) return
  book.secrets[id] = book.progress[id] = 1
  book.progress.secrets = count(book.secrets)
  unlock(book)
}
export function claim(id: string): Book {
  const book = readBook()
  if (book.unlocked[id] && !book.claimed[id] && HONORS.some(h => h.id === id)) {
    book.claimed[id] = Date.now()
    writeBook(book)
  }
  return book
}
export function equip(id: string): Book {
  const book = readBook(), award = HONORS.find(h => h.id === id)?.award
  if (award && book.claimed[id] && book.unlocked[id]) {
    if (book.regalia[award.slot]?.id === id) delete book.regalia[award.slot]
    else book.regalia[award.slot] = award
    writeBook(book)
  }
  return book
}

export function settleHonors(j: Journal, b: Battle, meta: BattleRecord): Text[] {
  const { side, general, n, mode, stars, won, round } = meta, book = readBook(), a = j.actions
  if (book.settled.includes(j.id)) return []
  const own = b.sides[side], foe = b.sides[1 - side], { stats, done } = own
  for (const state of b.sides) {
    j.seen['build:core' + state.side] = 1
    for (const id of state.built) j.seen['build:' + id] = 1
    for (const id of state.done) j.seen['tech:' + id] = 1
    for (const skill of state.skills) j.seen['order:' + skill.id] = 1
  }
  if (general && mode !== 'lesson') j.seen['general:' + general] = 1
  Object.assign(book.seen, j.seen)
  // Gift runs can document encounters but can never set a combat record.
  if (meta.assisted || a.gift) { writeBook(book); return [] }
  book.settled = [...book.settled.slice(-511), j.id]
  const score = (key: string, value: number | boolean | undefined) => {
    if (value) book.progress[key] = Math.max(book.progress[key] || 0, Math.floor(+value))
  }
  if (won) {
    score('win', 1)
    if (mode === 'lesson' || mode === 'story' || mode === 'challenge' || mode === 'side') {
      book.missions[n] = Math.max(book.missions[n] || 0, stars, 1)
      if (mode === 'challenge' || mode === 'side') score('mission' + n, 1)
      const completed = (start: number, size: number) => Array.from({ length: size }, (_, i) => book.missions[start + i] || 0).filter(Boolean)
      score('training', completed(1, 5).length)
      const story = completed(6, 50), total = story.reduce((a, b) => a + b, 0)
      score('stars', total); score('full', total); score('all', story.length)
      score('beyond', completed(56, 10).length); score('most', completed(66, 10).length)
      for (let i = 0; i < 10; i++) score('chapter' + Math.floor(i / 5) + (i % 5), completed(6 + i * 5, 5).length)
    }
    score('three', mode === 'story' && stars === 3); score('duel', mode === 'free')
  }
  if (mode === 'lesson') return unlock(book)
  if (general) {
    const result = book.generals[general] ??= { wins: 0, losses: 0 }
    score('secret', won && !!book.progress['lost:' + general])
    book.progress['lost:' + general] = +!won
    if (won) result.wins++
    else result.losses++
    score('allfoes', GENERALS.filter(g => book.generals[g.id]?.wins).length)
  }
  const u = j.trained, f = j.flights, air = u.falcon || u.bat, pristine = own.core.hp >= own.core.max
  score('mass', j.peak); score('host', j.peak); score('cohort', a.slam); score('crush', j.maxHit)
  score('campRaid', a['fell:camp']); score('batteryRaid', a['fell:battery']); score('gate', a['fell:gate']); score('revive', a.rise)
  score('treasury', stats.earned); score('trade', stats.earned); score('invest', stats.spent)
  score('hand', a.hand); score('rise', a.build); score('siege', j.maxCamp); score('bastion', own.core.level)
  score('work', done.size); score('scholar', done.size); score('scholar2', done.size)
  score('joint', BUILDS.filter(def => def.side === side && def.research?.some(id => done.has(id))).length)
  score('shift', j.maxQueue); score('master', a.master); score('master2', a.master); score('art', a.art); score('tower', a.tower)
  score('sortie', a.flight); score('skies', a.flight); score('flight', count(f)); score('nests', j.maxDragon)
  score('twins', a.twin); score('shield', a.screen); score('arc', a.arc); score('drizzle', a.rain); score('bones', a.raise); score('gust', a.gust)
  score('beast', !!((u.wolf || u.boar) && (u.colossus || u.magma) && air))
  score('bringers', !!(a['aid:strike'] && (f.loong || f.emperor)))
  score('heal', a.heal); score('drums', !!(u.drummer && u.gunner && u.warden))
  score('orders', stats.aids); score('active', stats.skills)
  score('stormCall', own.skills.filter(s => a['cast:' + s.id]).length)
  score('resort', a.resort); score('stand', a.stand)
  score('disrupt', !!(a['aid:starve'] && a['aid:jam'])); score('mend', !!(a['aid:mend'] && a['aid:shield']))
  score('backing', !!(a['aid:troops'] && a['aid:gold']))
  if (won) {
    score(side ? 'red' : 'blue', 1); score('both', +(!!book.progress.red) + +(!!book.progress.blue))
    score('rush', b.time <= 180); score('bolt', b.time <= 120 && foe.core.hp <= 0)
    score('survive', b.time > 300); score('pristine', pristine)
    score('stubborn', b.time >= 180 && !stats.ruined); score('safe', stats.made >= 150 && stats.lost < stats.made * .3)
    score('march', foe.stats.lost); score('storm', foe.stats.lost)
    score('steady', !!side && b.structs.some(s => s.kind === 'gate' && s.alive))
    score('comeback', a.peril); score('one', j.low < .2)
    score('idle', own.gold); score('auto', a.mending); score('refit', a.demolish); score('thrift', own.core.level === 1)
    score('noair', !a.flight && !own.built.has('falcons') && !own.built.has('bats'))
    score('mixed', !!((u.talon || u.warden) && air && a.flight))
    score('deflect', !a.flight && BUILDS.some(def => foe.built.has(def.id) && def.weapon && dragons.has(def.weapon.look)))
    score('battering', u.ram); score('imps', u.bomber); score('quiet', !stats.aids && !stats.skills); score('relief', a.relief)
    if (mode === 'endless') {
      const medals: Record<number, string> = { 1: 'first', 5: 'fifth', 10: 'tenth', 25: 'quarter', 50: 'half', 100: 'century' }
      if (medals[round]) score(medals[round], 1)
      score('relentless', round > 100); score('rest', pristine && !stats.ruined)
    }
    if (b.config.twist) score('weather' + b.config.twist, 1)
    score('mirror', b.config.mirror); score('roads', b.field.lanes.length === 3)
  }
  return unlock(book)
}
