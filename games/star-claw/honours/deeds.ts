// The list of achievements: what each of them asks for and how far along it is. Nothing here is counted by hand, everything
// comes out of reports of battles, the stars of the campaign, the logbook of the expeditions and the codex.
import type { Report, SideReport } from '../chronicle'
import { column } from '../chronicle'
import { BANDS } from '../../../src/web/minigames/star-claw/bands'
import { DOCTRINES } from '../../../src/web/minigames/star-claw/commander'
import { buildById, MAX_CORE, RACES, tacticById, unitById } from '../../../src/web/minigames/star-claw/content'
import type { GlyphName } from '../../../src/web/minigames/star-claw/glyphs'
import { CAMPAIGN, getLevel, LESSONS, LEVEL_COUNT, type LevelSpec } from '../../../src/web/minigames/star-claw/levels'
import { MAPS } from '../../../src/web/minigames/star-claw/maps'
import type { Saved } from '../../../src/web/minigames/star-claw/save'
import { SITES } from '../../../src/web/minigames/star-claw/sites'
import { SKIES } from '../../../src/web/minigames/star-claw/sky'
import { STEPS } from '../expedition/foes'
import { standard } from '../war'
import { t, type RaceId, type Text } from '../../../src/web/minigames/star-claw/types'

// ---- what is remembered -------------------------------------------------------------------------
export const SUMS = ['battles', 'wins', 'made', 'kills', 'razed', 'taken', 'tactics', 'giants', 'crates', 'records'] as const
export const SETS = ['raised', 'cast', 'fielded', 'sites', 'maps', 'skies', 'styles', 'pairs'] as const
export type SumId = typeof SUMS[number]
export type SetId = typeof SETS[number]
export interface Ledger {
  /** Added up over all battles, won or lost. */
  sum: Record<SumId, number>
  /** Everything of a kind that has been seen, by id. */
  seen: Record<SetId, string[]>
  /** The best a single battle ever did for an achievement. */
  best: Record<string, number>
  /** Wins with each race in which the player gave the orders. */
  led: Record<string, number>
  /** When each medal was won, by `deed:tier`. */
  won: Record<string, number>
  /** Rewards that have been fetched, by id of the item. */
  got: string[]
  /** The last battles that have been counted, so none counts twice. */
  counted: string[]
}
export interface Book { runs?: number; wins?: number; bestNode?: number; races?: Partial<Record<RaceId, number>>; hardest?: number }
export interface World { ledger: Ledger; levels: Saved['levels']; book: Book; /** Share of the codex that is unlocked, from 0 to 100. */ codex: number }

/** One battle as the achievements look at it. */
export interface Case { report: Report; own: SideReport; foe: SideReport; spec: LevelSpec | null; /** The player gave the orders for at least half of it. */ led: boolean; /** The opponent knew what it was doing. */ tough: boolean }
export const ledBy = ({ handed, time }: Pick<Report, 'handed' | 'time'>) => handed <= time * .5
const TOUGH = { band: 'captain', wit: .6 }
export function caseOf(report: Report): Case {
  const { order, sides: [own, foe] } = report, spec = order.kind === 'level' ? getLevel(order.n) : null
  const tough = order.kind === 'level' ? !['lesson', 'easy'].includes(spec!.grade) : order.kind === 'free' ? BANDS.findIndex(b => b.id === order.rules.band) >= BANDS.findIndex(b => b.id === TOUGH.band) : order.wit >= TOUGH.wit
  return { report, own, foe, spec, led: ledBy(report), tough }
}

// ---- the list -----------------------------------------------------------------------------------
export type GroupId = 'recruit' | 'campaign' | 'stars' | 'legion' | 'places' | 'base' | 'tactics' | 'brink' | 'voyage' | 'mastery' | 'codex' | 'secret'
export const GROUPS: readonly { id: GroupId; name: Text; glyph: GlyphName }[] = [
  { id: 'recruit', name: t('新兵成长', 'First steps'), glyph: 'flag' }, { id: 'campaign', name: t('五族战役', 'Five campaigns'), glyph: 'map' }, { id: 'stars', name: t('三星挑战', 'Three stars'), glyph: 'star' },
  { id: 'legion', name: t('军团规模', 'The legion'), glyph: 'march' }, { id: 'places', name: t('资源争夺', 'Contested places'), glyph: 'ore' }, { id: 'base', name: t('建筑发展', 'The base'), glyph: 'camp' },
  { id: 'tactics', name: t('战术大师', 'Tactics'), glyph: 'aim' }, { id: 'brink', name: t('绝境翻盘', 'Back from the brink'), glyph: 'shield' }, { id: 'voyage', name: t('星际远征', 'Expeditions'), glyph: 'route' },
  { id: 'mastery', name: t('五族精通', 'Mastery'), glyph: 'human' }, { id: 'codex', name: t('图鉴收集', 'Codex'), glyph: 'book' }, { id: 'secret', name: t('隐藏成就', 'Hidden'), glyph: 'lock' },
]
export interface Deed {
  id: string; group: GroupId; name: Text; glyph: GlyphName
  /** One medal for each. The last one is the best. */
  goals: readonly number[]
  ask: (goal: Text, n: number) => Text
  /** How far along it is, in the unit of the goals. */
  value: (world: World) => number
  /** What one battle is worth to it. Only asked for battles that were won, unless `anyway` is set. */
  feat?: (c: Case) => number | boolean
  anyway?: true
  /** Counts only if the player gave the orders, or only against a capable opponent. */
  led?: true; tough?: true
  /** All that is said about it before it is found. */
  hint?: Text
  /** How a number of it is written. */
  show?: (n: number) => Text
}
const plain = (n: number): Text => t(n >= 1e4 ? (n / 1e4).toLocaleString('en', { maximumFractionDigits: n < 1e5 ? 1 : 0 }) + ' 万' : String(n), n.toLocaleString('en')), percent = (n: number) => t(n + '%', n + '%')
export const numberOf = (deed: Deed, n: number) => (deed.show ?? plain)(n)
export const askOf = (deed: Deed, tier: number) => deed.ask(numberOf(deed, deed.goals[tier - 1]), deed.goals[tier - 1])

type Extra = Partial<Pick<Deed, 'led' | 'tough' | 'anyway' | 'hint' | 'show'>>
// "1 battles" becomes "1 battle", "1 expert levels" becomes "1 expert level".
const words = (zh: string, en: string) => (n: Text) => t(zh.replaceAll('#', n.zh), en.replaceAll('#', n.en).replace(/(?<![\d,.])1 ((?:[a-z]+ )??)([a-z]+?)s\b/, '1 $1$2'))
let group: GroupId = 'recruit'
const list: Deed[] = []
/** Something that adds up. `#` in the words stands for the goal. */
const grow = (id: string, zh: string, en: string, glyph: GlyphName, goals: readonly number[], askZh: string, askEn: string, value: Deed['value'], extra: Extra = {}) => { list.push({ id, group, name: t(zh, en), glyph, goals, ask: words(askZh, askEn), value, ...extra }) }
/** Something that has to be done within one battle. */
const feat = (id: string, zh: string, en: string, glyph: GlyphName, goals: readonly number[], askZh: string, askEn: string, judge: NonNullable<Deed['feat']>, extra: Extra = {}) => { list.push({ id, group, name: t(zh, en), glyph, goals, ask: words(askZh, askEn), value: w => w.ledger.best[id] ?? 0, feat: judge, ...extra }) }
const LED: Extra = { led: true }, HARD: Extra = { led: true, tough: true }, sum = (id: SumId) => (w: World) => w.ledger.sum[id], seen = (id: SetId) => (w: World) => w.ledger.seen[id].length

const sent = (side: SideReport, pick: (id: string) => boolean) => side.units.reduce((all, u) => all + (pick(u.id) ? u.made : 0), 0), harm = (list: SideReport['units']) => list.reduce((all, u) => all + u.harm + u.siege, 0)
const flies = (id: string) => unitById.get(id)?.armor === 'air', giant = (id: string) => !!unitById.get(id)?.giant
/** Kinds of buildings the player had in this battle, by their role. */
const roles = ({ report }: Case) => new Set(report.raised.filter(key => key.startsWith('0:')).map(key => buildById.get(key.slice(2))?.role))
const TOWERS = ['rapid', 'missile', 'beam', 'siege', 'doom'] as const, SMALL = ['infantry', 'veterans'], CAMPS = ['infantry', 'veterans', 'vehicles', 'giants', 'wings', 'fleet']
const mine = ({ report }: Case, k: Report['moments'][number]['k']) => report.moments.filter(m => m.k === k && m.side === 0)
const starred = (w: World, race?: RaceId) => Object.entries(w.levels).filter(([n, { stars }]) => stars >= 3 && +n <= LEVEL_COUNT && (!race || +n > LESSONS && getLevel(+n).race === race)).length
const cleared = (w: World, pick: (spec: LevelSpec) => boolean) => Object.keys(w.levels).filter(n => +n >= 1 && +n <= LEVEL_COUNT && pick(getLevel(+n))).length
/** Neutral troops that take a side: hired guns, the flock of a hive, and what gets up in the graveyard. Sentries and warders only ever guard. */
const HELPERS = ['merc', 'raider', 'drone', 'ancient']
const HARDEST = Array.from({ length: LEVEL_COUNT }, (_, k) => getLevel(k + 1)).filter(o => o.grade === 'expert').length

group = 'recruit'
grow('lessons', '新兵结业', 'Out of training', 'book', [LESSONS], '打赢全部 # 场新兵训练', 'Win all # training battles', w => cleared(w, o => o.grade === 'lesson'))
grow('wins', '百战之身', 'Seasoned', 'swords', [1, 15, 50], '赢下 # 场战斗，战役、自由对战、远征都算', 'Win # battles of any kind', w => Math.max(w.ledger.sum.wins, Object.keys(w.levels).length))
grow('ground', '插旗', 'First flag', 'flag', [1], '第一次占下资源点', 'Take a place for the first time', sum('taken'))
grow('called', '呼叫支援', 'Calling it in', 'beam', [1], '第一次施放战术', 'Cast a tactic for the first time', sum('tactics'))
grow('titan', '巨影', 'A long shadow', 'robot', [1], '第一次派出巨型单位', 'Field a giant for the first time', sum('giants'))
feat('study', '先动脑子', 'Think first', 'flask', [3], '一局里完成 # 项研发并获胜', 'Win a battle with # projects researched', c => c.own.learned)
feat('step', '出师', 'On your own', 'march', [1], '在自由对战里赢下老兵或更强的对手', 'Beat a Soldier or better in a free battle', ({ report: { order } }) => order.kind === 'free' && order.rules.band !== 'cadet', LED)

group = 'campaign'
for (const [race, zh, en] of [['human', '归航者', 'Homeward bound'], ['swarm', '迁徙者', 'The great migration'], ['radiant', '点灯人', 'Lamplighter'], ['dark', '回收令', 'Order fulfilled'], ['meteor', '再成彗星', 'Comet once more']] as const) {
  const name = RACES.find(r => r.id === race)!.name
  grow('tale-' + race, zh, en, race, [5, CAMPAIGN], `打赢${name.zh}战役的 # 关`, `Win # battles of the ${name.en} campaign`, w => cleared(w, o => o.grade !== 'lesson' && o.race === race))
}
grow('tales', '五族史诗', 'Five stories', 'map', [20, LEVEL_COUNT], '打赢 # 个关卡', 'Win # levels', w => cleared(w, () => true))
grow('summit', '登顶', 'The summit', 'up', [1, HARDEST], '打赢 # 个超难关卡', 'Win # expert levels', w => cleared(w, o => o.grade === 'expert'))

group = 'stars'
grow('stars', '摘星', 'Stargazer', 'star', [30, 90, LEVEL_COUNT * 3], '战役累计拿到 # 颗星', 'Earn # stars in the campaign', w => Object.values(w.levels).reduce((all, o) => all + Math.min(3, o.stars), 0))
grow('perfect', '无可挑剔', 'Flawless', 'stars', [5, 20, 40], '让 # 个关卡达到三星', 'Reach three stars in # levels', w => starred(w))
grow('allround', '满星军团', 'Full marks', 'wand', [1, 3, 5], '让 # 个种族的十关全部三星', 'Three stars in all ten battles of # races', w => RACES.filter(r => starred(w, r.id) >= CAMPAIGN).length)
grow('steep', '迎难而上', 'The steep way', 'aim', [3, 10], '让 # 个困难或超难关卡达到三星', 'Reach three stars in # hard or expert levels', w => Object.entries(w.levels).filter(([n, o]) => o.stars >= 3 && +n <= LEVEL_COUNT && ['hard', 'expert'].includes(getLevel(+n).grade)).length)
feat('swift', '速战速决', 'Ahead of time', 'clock', [1], '用不到三分之二的限定时间打赢中等以上关卡', 'Win a medium or harder level in under two thirds of its par', c => !!c.spec && c.report.time < c.spec.par * 2 / 3, HARD)
feat('whole', '毫发无伤', 'Not a scratch', 'shield', [1], '打赢困难或超难关卡，核心一点没掉', 'Win a hard or expert level without a scratch on your core', c => !!c.spec && ['hard', 'expert'].includes(c.spec.grade) && c.own.core > .995, LED)
grow('records', '超越自己', 'Beat yourself', 'auto', [1, 8], '刷新 # 次自己的最快纪录', 'Beat your own best time # times', sum('records'))

group = 'legion'
grow('made', '千军万马', 'Hosts', 'march', [3e4, 3e5, 1.2e6], '累计派出 # 兵力', 'Send out # troops in all', sum('made'))
grow('kills', '横扫', 'Swept away', 'swords', [2e4, 2.5e5, 1e6], '累计击败 # 敌军', 'Defeat # enemies in all', sum('kills'))
feat('host', '遮天蔽日', 'A sea of troops', 'front', [1000, 1600, 2000], '获胜的一局里，同时有 # 兵力在场', 'Win a battle after having # troops on the field at once', c => c.own.peak)
grow('giants', '巨兽军团', 'Walking mountains', 'robot', [20, 300], '累计派出 # 台巨型单位', 'Send out # giants in all', sum('giants'))
feat('wings', '制空权', 'Air superiority', 'drone', [1], '获胜时，过半伤害由飞行单位打出', 'Win with more than half of all damage done by fliers', c => harm(c.own.units.filter(u => flies(u.id))) > .5 * (harm(c.own.units) + harm(c.own.towers)), HARD)
feat('infantry', '步兵之心', 'Boots on the ground', 'human', [1], '打赢强敌，兵营只造两种步兵营', 'Win with nothing but the two kinds of infantry camps', c => { const all = roles(c); return SMALL.some(r => all.has(r as never)) && !CAMPS.slice(2).some(r => all.has(r as never)) }, HARD)
feat('mixed', '诸兵种协同', 'Combined arms', 'chief', [8, 11], '一局派出本族 # 种单位并获胜', 'Win with # kinds of units of your race', c => c.own.units.filter(u => u.made && unitById.get(u.id)?.race === c.own.race).length, LED)
feat('few', '以少胜多', 'Outnumbered', 'eye', [1], '派出的兵力不到对手七成，仍然获胜', 'Win with less than 70% of the troops the enemy sent', c => c.own.made < c.foe.made * .7 && c.foe.made > 1500, HARD)

group = 'places'
grow('taken', '寸土必争', 'Every inch', 'flag', [15, 150, 500], '累计占下 # 处资源点', 'Take # places in all', sum('taken'))
feat('most', '星图染色', 'Painting the map', 'map', [5, 7, 9], '获胜的一局里，同时占住 # 处资源点', 'Win a battle after holding # places at once', c => c.own.mostPlaces)
grow('sites', '什么都要', 'One of each', 'ore', [6, SITES.length], '占过 # 种不同的资源点', 'Take # different kinds of places', seen('sites'))
feat('firm', '到手不放', 'Never let go', 'lock', [5], '占下 # 处资源点，一处没丢，然后获胜', 'Win after taking # places and losing none', c => c.own.lostSites ? 0 : c.own.taken, HARD)
feat('retake', '物归原主', 'Mine again', 'auto', [3], '一局里夺回 # 处丢掉的资源点并获胜', 'Win after taking back # places you had lost', ({ report: { moments } }) => { const gone = new Set<number>(); let taken = 0; for (const { k, side, n } of moments) if (side === 0) { if (k === 'lost') gone.add(n); else if (k === 'capture' && gone.delete(n)) taken++ } return taken }, LED)
grow('crates', '接货', 'Special delivery', 'cargo', [3, 20], '累计抢到 # 个补给舱', 'Take # supply capsules in all', sum('crates'))
feat('early', '先下手', 'Early bird', 'clock', [1], '开战一分钟内占下资源点，最后获胜', 'Take a place within the first minute and win', c => mine(c, 'capture').some(m => m.t <= 60), HARD)
feat('poor', '穷打富', 'On a shoestring', 'lean', [1], '挣的晶矿比强敌少，仍然获胜', 'Win although the enemy earned more crystals', c => c.own.earned < c.foe.earned, HARD)

group = 'base'
grow('raised', '总工程师', 'Chief engineer', 'hammer', [14, 35, 70], '造过 # 种不同的建筑', 'Put up # different kinds of buildings', w => w.ledger.seen.raised.length)
feat('core', '核心满级', 'Fully powered', 'up', [MAX_CORE], '核心升到 # 级并获胜', 'Win with a level # core', c => c.own.coreLevel, LED)
feat('sprint', '快速发育', 'Growth spurt', 'bolt', [1], '四分钟内把核心升到 5 级并获胜', 'Raise your core to level 5 within four minutes and win', c => mine(c, 'coreup').some(m => m.n >= 5 && m.t <= 240), HARD)
feat('science', '全科研究', 'All the answers', 'flask', [8, 12], '一局里完成 # 项研发并获胜', 'Win a battle with # projects researched', c => c.own.learned, LED)
feat('refined', '精益求精', 'Better, not more', 'crystal', [1], '打赢强敌，升级次数至少是建筑数的三倍', 'Win with at least three upgrades for every building', c => c.own.built >= 4 && c.own.upgrades >= c.own.built * 3, HARD)
feat('lean', '小而精', 'Small and sharp', 'camp', [1], '新建不超过 10 座建筑，打赢强敌', 'Win with no more than 10 new buildings', c => c.own.built <= 10, HARD)
feat('towerless', '全军压上', 'All forward', 'horn', [1], '一座炮塔不造，打赢强敌', 'Win without a single tower', c => { const all = roles(c); return !TOWERS.some(r => all.has(r)) }, HARD)
feat('guns', '火炮阵地', 'Gun line', 'turret', [1], '获胜时，过半伤害由炮塔打出', 'Win with more than half of all damage done by towers', c => harm(c.own.towers.filter(u => buildById.has(u.id))) > .5 * (harm(c.own.units) + harm(c.own.towers)), HARD)
grow('doom', '终极武器', 'Last word', 'nova', [1, 5], '造过 # 个种族的末日炮塔', 'Put up the doomsday tower of # races', w => w.ledger.seen.raised.filter(id => buildById.get(id)?.role === 'doom').length)
grow('razed', '拆迁队', 'Wrecking crew', 'wreck', [20, 250, 800], '累计摧毁 # 座敌方建筑', 'Raze # enemy buildings in all', sum('razed'))

group = 'tactics'
grow('tactics', '指挥若定', 'Steady hand', 'wand', [25, 250, 800], '累计施放 # 次战术', 'Cast # tactics in all', sum('tactics'))
grow('cast', '战术全书', 'The whole book', 'book', [8, RACES.length * 4], '施放过 # 种不同的战术', 'Cast # different tactics', seen('cast'))
feat('four', '四手连弹', 'Four of a kind', 'pulsar', [1], '一局里四种战术都用过并获胜', 'Win a battle in which you cast all four tactics', c => new Set(mine(c, 'cast').map(m => tacticById.get(m.id)?.effect).filter(Boolean)).size >= 4, LED)
feat('silent', '不动声色', 'Without a word', 'pause', [1], '不用战术和绝境技能，打赢强敌', 'Win without a single tactic or last resort', c => c.own.tactics === 0, HARD)
feat('band', '棋逢对手', 'Worthy rivals', 'swords', [1, 2, 3], '在标准规则的自由对战里赢下#', 'Beat a standard free battle against: #', ({ report: { order } }) => order.kind === 'free' && standard(order.rules) ? BANDS.findIndex(b => b.id === order.rules.band) - 1 : 0, { led: true, show: n => BANDS[n + 1]?.name ?? t('—', '—') })
feat('blitz', '闪电战', 'Blitz', 'bolt', [1], '三分半钟内打赢强敌', 'Win within three and a half minutes', c => c.report.time <= 210, HARD)
grow('styles', '见招拆招', 'An answer to everything', 'aim', [3, DOCTRINES.length], '赢过 # 种不同打法的对手', 'Beat opponents of # different styles', seen('styles'))
grow('skies', '风雨无阻', 'Any weather', 'ion', [3, SKIES.length], '在 # 种天象下获胜', 'Win under # different skies', seen('skies'))
grow('maps', '踏遍星野', 'Know the ground', 'map', [MAPS.length], '在全部 # 张地图上获胜', 'Win on all # maps', seen('maps'))

group = 'brink'
feat('brink', '绝地反击', 'From the brink', 'rage', [80, 90, 96], '兵力占比或核心一度跌到 #，最后获胜', 'Win after your strength or your core was down to #', c => Math.round((1 - c.report.brink) * 100), { led: true, show: n => percent(100 - n) })
feat('ember', '残火', 'Embers', 'heart', [1], '核心剩下不到两成，仍然获胜', 'Win with less than a fifth of your core left', c => c.own.core < .2, LED)
feat('resort', '最后一招', 'The last card', 'zerohour', [1], '用过绝境技能后获胜', 'Win after using your last resort', c => mine(c, 'resort').length > 0, LED)
feat('gate', '兵临城下', 'At the gates', 'front', [1], '战线被压到自家核心门口，最后推回去获胜', 'Win after the front line was pushed to your doorstep', c => Math.min(...column(c.report.rows, 'front').slice(4)) <= .15, LED)
feat('double', '一比三', 'One to three', 'eye', [1], '开战一分钟后，敌军一度达到你的三倍，最后获胜', 'Win after the enemy had three times your troops at some point past the first minute', c => { const at = column(c.report.rows, 'time'), a = column(c.report.rows, 'heads0'), b = column(c.report.rows, 'heads1'); return at.some((time, i) => time > 60 && b[i] > 150 && b[i] >= a[i] * 3) }, LED)
feat('landless', '一无所有', 'From nothing', 'ore', [1], '一处资源点都没有、敌方占着四处时，翻盘获胜', 'Win after holding nothing while the enemy held four places', c => { const a = column(c.report.rows, 'places0'), b = column(c.report.rows, 'places1'); return a.some((n, i) => !n && b[i] >= 4) }, LED)
feat('storm', '风暴之中', 'Eye of the storm', 'flare', [1], '恒星风暴到来以后获胜', 'Win after the star storm has set in', c => c.report.moments.some(m => m.k === 'storm'), LED)
feat('rubble', '废墟之上', 'Out of the rubble', 'wreck', [1], '被拆掉 10 座建筑，最后获胜', 'Win after losing 10 buildings', c => c.own.ruined >= 10, LED)

group = 'voyage'
grow('runs', '启航', 'Setting out', 'route', [1, 10], '出发远征 # 次', 'Set out on # expeditions', w => w.book.runs ?? 0)
feat('fights', '途中一战', 'A fight on the way', 'swords', [1], '在远征途中打赢一场战斗', 'Win a battle on an expedition', c => c.report.order.kind === 'expedition')
grow('voyages', '远征归来', 'Safe return', 'star', [1, 3, 10], '完成 # 次远征', 'Complete # expeditions', w => w.book.wins ?? 0)
grow('flags', '五色航迹', 'Five wakes', 'stars', [2, RACES.length], '用 # 个种族完成远征', 'Complete an expedition with # races', w => Object.values(w.book.races ?? {}).filter(n => n > 0).length)
grow('depths', '越走越深', 'Deeper still', 'nova', [1, 3, 5], '完成一次「#」难度的远征', 'Complete an expedition at “#”', w => w.book.hardest ?? 0, { show: n => STEPS[n - 1]?.name ?? t('—', '—') })
feat('jam', '炮口之下', 'Under the gun', 'skygun', [1], '挨过敌方歼星炮，仍然获胜', 'Win after the enemy’s world-breaker has fired', c => c.report.moments.some(m => m.k === 'colossus' && m.side === 1), LED)

group = 'mastery'
for (const { id, name } of RACES) grow('master-' + id, name.zh + '统领', 'Leader of the ' + name.en, id, [3, 10, 25], `亲自指挥${name.zh}获胜 # 场`, `Win # battles as the ${name.en}, giving the orders yourself`, w => w.ledger.led[id] ?? 0)
grow('pairs', '各有胜负', 'All comers', 'dice', [5, 15, RACES.length ** 2], '赢过 # 种不同的种族对阵', 'Win # different match-ups of races', seen('pairs'))
grow('mirrors', '镜中人', 'In the mirror', 'follow', [1, RACES.length], '用 # 个种族赢下同族对战', 'Win a battle against your own race with # races', w => w.ledger.seen.pairs.filter(id => { const [a, b] = id.split(':'); return a === b }).length)

group = 'codex'
grow('codex', '军团学者', 'Scholar', 'book', [30, 70, 100], '图鉴收集到 #', 'Complete # of the codex', w => w.codex, { show: percent })
grow('fielded', '点兵', 'Roll call', 'chief', [12, 36, 60], '派出过 # 种不同的单位', 'Field # different kinds of units', w => w.ledger.seen.fielded.filter(id => unitById.get(id)?.race !== 'neutral').length)
grow('hired', '外援', 'Hired help', 'mercs', [3, HELPERS.length], '让 # 种中立单位为你作战', 'Have # kinds of neutral units fight for you', w => HELPERS.filter(id => w.ledger.seen.fielded.includes(id)).length)
grow('zoo', '巨兽图谱', 'Book of giants', 'dragon', [5, 10], '派出过五族的 # 种巨型单位', 'Field # kinds of giants of the five races', w => w.ledger.seen.fielded.filter(id => giant(id) && unitById.get(id)?.race !== 'neutral').length)

group = 'secret'
feat('chest', '不速之财', 'Finders, keepers', 'cargo', [1], '打开战场上的隐藏宝箱', 'Open the hidden chest on the battlefield', c => c.report.chest, { anyway: true, hint: t('战场上藏着一样不属于任何人的东西', 'Something on the battlefield belongs to nobody') })
feat('asleep', '甩手掌柜', 'Hands off', 'robot', [1], '从头到尾交给 AI 托管，也赢了', 'Win with the AI steward in charge from start to finish', c => c.report.handed >= c.report.time * .95, { hint: t('有时候，最好的命令是不下命令', 'Sometimes the best order is none at all') })
feat('hair', '一线生机', 'By a hair', 'heart', [1], '核心只剩不到百分之三，仍然获胜', 'Win with less than three percent of your core left', c => c.own.core < .03, { hint: t('只差一发炮弹就输了', 'One more shell and it would have been over') })
feat('near', '就差一点', 'So close', 'halt', [1], '输掉的时候，敌方核心也只剩不到一成', 'Lose with less than a tenth of the enemy core left', c => !c.report.won && c.foe.core < .1, { anyway: true, hint: t('有的败仗，对面也吓得不轻', 'Some defeats scare the winner too') })
feat('colossus', '老兵不死', 'Old soldiers', 'wrecks', [1], '让远古巨械为你作战并获胜', 'Win with an Ancient colossus on your side', c => sent(c.own, id => id === 'ancient') > 0, { hint: t('坟场里有谁还没睡着', 'Somebody in the graveyard is still awake') })
feat('humble', '安居小屋', 'Humble home', 'camp', [1], '核心一级都不升，打赢强敌', 'Beat a capable enemy without ever upgrading the core', c => c.own.coreLevel === 1 && c.own.upgrades > 0, { led: true, tough: true, hint: t('家里小一点，也能打胜仗', 'A small home can win a war as well') })
feat('duet', '同归于尽？', 'Both cards on the table', 'secondsun', [1], '双方都用了绝境技能，最后你赢了', 'Win a battle in which both sides used their last resort', c => new Set(c.report.moments.filter(m => m.k === 'resort').map(m => m.side)).size > 1, { hint: t('两边都以为自己快输了', 'Both sides thought they were losing') })
feat('clean', '清场', 'Swept clean', 'sweep', [1], '攻下核心时，敌军一个不剩', 'Take the core with not one enemy left on the field', c => c.report.cause === 'core' && column(c.report.rows, 'heads1').at(-1) === 0 && c.foe.made > 500, { tough: true, hint: t('最后安静得能听见星星', 'So quiet in the end that one could hear the stars') })

export const DEEDS: readonly Deed[] = list
export const deedById = new Map(DEEDS.map(deed => [deed.id, deed]))
export const MEDALS = DEEDS.reduce((all, deed) => all + deed.goals.length, 0)
/** What a medal is made of: iron, silver or gold. A deed with one medal is worth more the harder it is. */
export type Metal = 1 | 2 | 3
export const metalOf = (deed: Deed, tier: number): Metal => deed.goals.length === 1 ? deed.group === 'recruit' ? 1 : deed.tough ? 3 : 2 : deed.goals.length === 2 ? tier === 1 ? 1 : 3 : tier as Metal
/** What a medal counts for the rank. */
export const MERIT: Record<Metal, number> = { 1: 1, 2: 2, 3: 4 }
export const reached = (deed: Deed, world: World) => { const v = deed.value(world); return deed.goals.filter(goal => v >= goal).length }
export const medalId = (deed: Deed, tier: number) => `${deed.id}:${tier}`
export function medalOf(id: string): { deed: Deed; tier: number } | null { const [name, tier] = id.split(':'), deed = deedById.get(name); return deed && +tier >= 1 && +tier <= deed.goals.length ? { deed, tier: +tier } : null }
