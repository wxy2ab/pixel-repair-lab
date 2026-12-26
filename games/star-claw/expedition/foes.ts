// Who waits along the route: five steps of difficulty, special formations, what waits at the end, and the battle that comes of it.
import { DOCTRINES, type Doctrine } from '../../../src/web/minigames/star-claw/commander'
import type { GlyphName } from '../../../src/web/minigames/star-claw/glyphs'
import type { BuildDef } from '../../../src/web/minigames/star-claw/types'
import { t, type BattleConfig, type Colossus, type Mission, type RaceId, type SkyId, type Text } from '../../../src/web/minigames/star-claw/types'
import { boostGains } from './boosts'
import type { Brawl, Perk } from './events'
import { equip, gather, type Gains, type Ready } from './gains'
import type { Stop } from './route'

type Span = readonly [first: number, last: number]
export interface Step {
  id: string; name: Text; tip: Text
  columns: number
  /** Cores in reserve: a lost battle costs one, without any it ends the voyage. */
  spare: number
  /** Share of the core that every jump wears off. */
  jump: number
  /** The enemy from the first stop to the last: how sharp, how rich, how much better equipped, how many buildings stand already. */
  wit: Span; eco: Span; might: Span; ready: Span
  /** Towers that watch over their core from the start, so that nobody is overrun in two minutes. The one at the end has one more, a formation with towers of its own none. */
  guard: Span
  /** How much richer or poorer the one at the end is than the way there would have it, and how much tougher its core. */
  last: { eco: number; hull: number }
  /** Crystals in the hold at the start. */
  cargo: number
}
export const STEPS: readonly Step[] = [
  { id: 'coast', name: t('近航', 'Coasting'), tip: t('对手反应慢，家底薄。第一次远征选这个', 'Slow opponents with little behind them. Made for a first voyage'), columns: 8, spare: 2, jump: .04, wit: [.1, .32], eco: [.56, .77], might: [0, .04], ready: [0, 1.4], guard: [1, 1], last: { eco: .7, hull: .6 }, cargo: 160 },
  { id: 'open', name: t('远航', 'Open space'), tip: t('对手会升级，也会来抢资源点', 'Opponents upgrade and come for the places'), columns: 9, spare: 1, jump: .05, wit: [.3, .5], eco: [.58, .88], might: [0, .08], ready: [0, 2], guard: [1, 1], last: { eco: .82, hull: .6 }, cargo: 130 },
  { id: 'deep', name: t('深空', 'Deep space'), tip: t('对手会针对你的兵种，越往后越富', 'Opponents answer your army and grow richer along the way'), columns: 10, spare: 1, jump: .06, wit: [.5, .8], eco: [.86, 1.26], might: [0, .14], ready: [.5, 2.6], guard: [1, 1], last: { eco: .82, hull: .6 }, cargo: 110 },
  { id: 'storm', name: t('风暴', 'Storm'), tip: t('没有备用核心，每一仗都不能丢', 'No spare core: not one battle may be lost'), columns: 11, spare: 0, jump: .07, wit: [.8, 1], eco: [.84, 1.23], might: [0, .15], ready: [.6, 2.6], guard: [1, 1], last: { eco: .8, hull: .6 }, cargo: 100 },
  { id: 'noreturn', name: t('无归', 'No return'), tip: t('最长的航线，最强的对手，几乎没有失误的余地', 'The longest route, the strongest opponents, hardly any room for mistakes'), columns: 13, spare: 0, jump: .07, wit: [1, 1], eco: [.88, 1.26], might: [0, .16], ready: [.8, 3], guard: [0, 1], last: { eco: .84, hull: .7 }, cargo: 90 },
]
export interface Elite { id: string; name: Text; tip: Text; glyph: GlyphName; doctrine: string; foe: Gains; eco: number; sky?: SkyId; mission?: Mission }
const BEACONS = { count: 4, seconds: 120 }
/** How three of the formations build. An ordinary general is fond of something and still builds the rest; these leave the rest alone, so that the briefing can be taken at its word. */
const FORMATIONS: readonly Doctrine[] = [
  { id: 'column', name: t('铁甲', 'All armour'), tip: t('只认战车和巨型单位，步兵能省就省', 'Vehicles and giants, infantry only where nothing else will do'), taste: { infantry: .35, veterans: .45, vehicles: 1.9, giants: 2.1, armour: 1.3, wings: .3, fleet: .3 } },
  { id: 'overcast', name: t('倾巢升空', 'All wings'), tip: t('兵营几乎全造能飞的', 'Nearly every camp builds what flies'), taste: { infantry: .3, veterans: .3, vehicles: .3, giants: .3, armour: .6, wings: 2, fleet: 2.2 } },
  { id: 'thunderhead', name: t('贴地行军', 'Close to the ground'), tip: t('战车、巨兽和步兵，一架飞机都不造', 'Vehicles, giants and infantry, not a single flier'), taste: { infantry: .8, veterans: .8, vehicles: 1.6, giants: 1.7, armour: 1.3, wings: 0, fleet: 0 } },
]
/** The way of building with this name. */
export const doctrineById = (id: string): Doctrine => DOCTRINES.find(o => o.id === id) ?? FORMATIONS.find(o => o.id === id) ?? DOCTRINES[0]
export const ELITES: readonly Elite[] = [
  { id: 'column', name: t('铁甲纵队', 'Armoured Column'), tip: t('战车和巨兽唱主角，步兵只是陪衬。带上专打重甲的兵和光束塔', 'Vehicles and giants play the lead, and infantry is an afterthought. Bring what breaks armour'), glyph: 'robot', doctrine: 'column', eco: 1, foe: { ready: [{ role: 'vehicles', level: 2 }, { role: 'giants' }], arms: [0, .14, 0] } },
  { id: 'overcast', name: t('遮天机群', 'Overcast'), tip: t('他们八成兵力在天上，地面没几个人。防空炮塔和对空兵越早越好', 'Four fifths of them fly and few walk. The earlier your air defence, the better'), glyph: 'drone', doctrine: 'overcast', eco: .86, foe: { ready: [{ role: 'wings', level: 2 }, { role: 'wings' }], arms: [-.1, 0, .16] } },
  { id: 'bastion', name: t('炮台要塞', 'Bastion'), tip: t('一排炮塔已经架好，护盾穹顶罩着守军。兵不多，但推进要付代价', 'A row of towers stands ready. Few troops, but every step forward costs'), glyph: 'turret', doctrine: 'guns', eco: .82, foe: { ready: [{ role: 'rapid', level: 2 }, { role: 'beam' }, { role: 'missile' }], ward: .05, mods: { build: .3, tower: .1 } } },
  { id: 'league', name: t('据点联盟', 'League of Outposts'), tip: t('离他们最近的三处资源点已经插上旗，守军也更硬。先抢回来，不然越拖越亏', 'The three places closest to them already fly their flag, and are better guarded. Take them back before time runs against you'), glyph: 'flag', doctrine: 'reach', eco: .84, foe: { places: 3, mods: { sites: .4 } } },
  { id: 'spawnflood', name: t('蜂拥', 'The Swarming'), tip: t('三座步兵营同时开门，个头小，数量吓人。范围伤害最管用', 'Three infantry camps open at once: small troops, frightening numbers. Splash damage works best'), glyph: 'march', doctrine: 'flood', eco: .84, foe: { ready: [{ role: 'infantry', level: 2 }, { role: 'infantry' }, { role: 'infantry' }], mods: { muster: .15 }, arms: [.04, 0, 0] } },
  { id: 'allin', name: t('孤注一掷', 'All or Nothing'), tip: t('他们把家底全压在开局，后面没什么收入。顶住前三分钟，天平就倒向你', 'Everything they own goes into the opening. Hold for three minutes and the scales tip'), glyph: 'fire', doctrine: 'even', eco: .62, foe: { gold: 850 } },
  { id: 'rearguard', name: t('断后', 'Rear Guard'), tip: t('对手强得多，正面赢不了。守住核心 5 分 30 秒，舰队撤完就算赢', 'They are far stronger. Hold the core for 5:30 until the fleet has left, and you win'), glyph: 'shield', doctrine: 'even', eco: 1.12, foe: { ready: [{ role: 'infantry', level: 2 }] }, mission: { kind: 'last', seconds: 330 } },
  { id: 'beacons', name: t('点亮信标', 'Light the Beacons'), tip: t(`同时占住 ${BEACONS.count} 处资源点，攒满 ${BEACONS.seconds} 秒，信标就能引来援军。占不够时进度会慢慢倒退。攻下核心也行`, `Hold ${BEACONS.count} places at once until ${BEACONS.seconds} s have added up, and the beacons bring help. With fewer, the count slowly runs back. Taking the core works too`), glyph: 'gate', doctrine: 'reach', eco: .98, foe: { mods: { sites: .2 }, places: 1 }, mission: { kind: 'places', ...BEACONS } },
  { id: 'thunderhead', name: t('雷云伏击', 'Thunderhead'), tip: t('离子雷暴专劈天上飞的，对手早有准备，全走地面', 'The ion storm strikes whatever flies. They knew, and came on foot'), glyph: 'ion', doctrine: 'thunderhead', sky: 'ion', eco: .9, foe: { ready: [{ role: 'vehicles', level: 2 }, { role: 'infantry', level: 2 }], arms: [.05, .06, 0] } },
  { id: 'embers', name: t('余烬决斗', 'Duel in the Embers'), tip: t('恒星撑不过五分半。拖到最后，战线靠后的一方先烧光', 'The star has five and a half minutes. In the end, whoever stands further back burns first'), glyph: 'nova', doctrine: 'flood', sky: 'nova', eco: .9, foe: { ready: [{ role: 'infantry', level: 2 }, { role: 'rapid' }], mods: { speed: .1 } } },
]
export const eliteById = new Map(ELITES.map(o => [o.id, o]))
/** Under a special sky both sides start with something that makes the most of it. */
export const WONDERS: Partial<Record<SkyId, { gold: number; tip: Text }>> = {
  rich: { gold: 420, tip: t('双方开局各多 420 晶矿', 'Both sides start with 420 more crystals') }, lean: { gold: 260, tip: t('双方开局各多 260 晶矿，之后就难挣了', 'Both sides start with 260 more crystals; after that they are hard to come by') },
  nova: { gold: 300, tip: t('时间不多，双方开局各多 300 晶矿', 'Time is short: both sides start with 300 more crystals') }, relics: { gold: 160, tip: t('双方开局各多 160 晶矿', 'Both sides start with 160 more crystals') },
}
export interface Finale { name: Text; tale: Text; tip: Text; doctrine: string; eco: number; foe: Gains; sky?: SkyId; map: string; layout: number; beat: Pick<Colossus, 'every' | 'area' | 'damage'>; end: Text }
/** What waits at the end depends on who lives there. */
export const FINALES: Record<RaceId, Finale> = {
  human: { name: t('旗舰「不归」', 'Flagship No Return'), doctrine: 'reach', eco: .96, map: 'port', layout: 12, sky: 'cargo', beat: { every: 46, area: 8, damage: 175 },
    tale: t('失踪百年的旗舰横在航道尽头，歼星炮对着每一个想过去的人。舰长的录音还在循环：「谁也不许回头。」', 'A flagship lost for a century lies across the end of the lane, its world-breaker trained on anyone who wants to pass. The captain’s voice still plays: “Nobody turns back.”'),
    tip: t('他们爱抢资源点，而资源点正是你削弱主炮的办法。抢点就是一切', 'They love places, and places are how you starve the great gun. It is all about the map'), foe: { places: 2, ready: [{ role: 'infantry', level: 2 }, { role: 'missile' }] },
    end: t('录音停了。旗舰的灯一盏盏熄灭，航道第一次空了出来。', 'The voice falls silent. One by one the lights of the flagship go out, and the lane is clear.') },
  swarm: { name: t('万巢之母', 'Mother of All Nests'), doctrine: 'flood', eco: .84, map: 'grove', layout: 8, beat: { every: 40, area: 9, damage: 135 },
    tale: t('整颗星球就是一个巢。她呼吸一次，孢囊就从天上落下来一次。', 'The whole planet is one nest. Whenever she breathes out, spores rain from the sky.'),
    tip: t('虫海没有尽头，倒下的还会变成卵。范围伤害和炮塔比单挑强', 'The tide never ends, and the fallen turn into eggs. Splash and towers beat duels'), foe: { ready: [{ role: 'infantry' }, { role: 'veterans' }], zeal: .4 },
    end: t('巢的呼吸慢了下来，最后停住。菌丝从航道上一根根松开。', 'The breathing of the nest slows, then stops. Thread by thread, it lets go of the lane.') },
  radiant: { name: t('正午灯塔', 'The Noon Lighthouse'), doctrine: 'guns', eco: .9, map: 'ice', layout: 8, sky: 'flare', beat: { every: 50, area: 7.5, damage: 215 },
    tale: t('这座灯塔从不熄灯，也不许别人天黑。它把整颗恒星拧成一束光，一分钟扫过来一次。', 'This lighthouse never goes dark and lets nobody else have a night. It twists a whole sun into one beam and sweeps it across the field.'),
    tip: t('炮塔林立，光束越打越疼。分散几路，别让大军挤成一团', 'Towers everywhere, and beams that cut deeper with every hit. Do not let your army stand in one crowd'), foe: { ready: [{ role: 'rapid', level: 2 }, { role: 'beam', level: 2 }], mods: { build: .3 }, zeal: 1 },
    end: t('光束慢慢散开，天色暗了。远处有人小声说：原来星星这么多。', 'The beam unravels and dusk falls. Somebody whispers: so that is how many stars there are.') },
  dark: { name: t('零号机', 'Unit Zero'), doctrine: 'steel', eco: .9, map: 'dune', layout: 15, beat: { every: 44, area: 7, damage: 190 },
    tale: t('清单上的第一台机器，编号零。它的任务是关掉一切还在运转的东西，包括我们。', 'The first machine on the list, number zero. Its task is to switch off whatever still runs, and that includes us.'),
    tip: t('重甲隐身靠近，第一枪最狠。前排要厚，还要有专打重甲的火力', 'Heavy armour that comes unseen, and the first shot is the worst. Thick front ranks, and guns that break armour'), foe: { ready: [{ role: 'vehicles', level: 2 }, { role: 'giants', level: 2 }], arms: [0, .08, 0], zeal: .3 },
    end: t('零号机屏幕上跳出最后一行：「任务完成，编号零，关机。」', 'A last line appears on its screen: task complete, unit zero, shutting down.') },
  meteor: { name: t('彗星之王', 'King of Comets'), doctrine: 'sky', eco: .92, map: 'reef', layout: 14, sky: 'belt', beat: { every: 38, area: 7.5, damage: 145 },
    tale: t('他每一千年路过一次，这次不想走了。陨石带是他的披风，拖过哪里，哪里就塌。', 'He passes once in a thousand years, and this time he wants to stay. The meteor belt is his cloak, and whatever it brushes falls in.'),
    tip: t('天上飞的多，天上掉的也多。防空要早，战线别站着不动', 'Much of it flies, and much of it falls. Early air defence, and never stand still'), foe: { ready: [{ role: 'wings', level: 2 }, { role: 'infantry', level: 2 }, { role: 'missile' }], arms: [0, 0, .08], zeal: .5 },
    end: t('他笑了一声，转身继续赶路。披风扫过的地方，留下一条干净的航道。', 'He laughs, turns and travels on. Where the cloak has passed, the lane lies clear.') },
}
const HOUSE: Record<string, readonly BuildDef['role'][]> = { even: ['infantry', 'vehicles', 'rapid', 'veterans'], flood: ['infantry', 'veterans', 'infantry', 'infantry'], steel: ['vehicles', 'veterans', 'giants', 'vehicles'], sky: ['wings', 'infantry', 'wings', 'missile'], guns: ['rapid', 'infantry', 'beam', 'missile'], reach: ['infantry', 'vehicles', 'veterans', 'rapid'],
  column: ['vehicles', 'giants', 'vehicles', 'vehicles'], overcast: ['wings', 'missile', 'wings', 'wings'], thunderhead: ['vehicles', 'infantry', 'giants', 'veterans'] }
const between = ([a, b]: Span, at: number) => a + (b - a) * at

/** Everything about the own side that matters in a battle. */
export interface Bearing { race: RaceId; step: number; boosts: readonly string[]; perks: readonly Perk[]; cargo: number; hull: number; wear: number; tries: number }
export interface Battlefield { title: Text; config: BattleConfig; wit: number; doctrine: string; seed: number; foe: Gains; eco: number; tip?: Text; tale?: Text }
export const ownGains = ({ boosts, perks, cargo, hull }: Pick<Bearing, 'boosts' | 'perks' | 'cargo' | 'hull'>): Gains => gather([...boostGains(boosts), ...perks.map(o => o.own), { gold: cargo, hull }])
export function battleAt(own: Bearing, stop: Stop, brawl?: Brawl): Battlefield {
  const step = STEPS[own.step], at = Math.min(1, stop.col / (step.columns - 1)), finale = stop.kind === 'finale' ? FINALES[stop.foe] : undefined, elite = stop.kind === 'elite' ? eliteById.get(stop.what!) : undefined
  const race = brawl?.own ? own.race : stop.foe, map = finale?.map ?? stop.map, layout = finale?.layout ?? stop.layout, sky = brawl ? brawl.sky : finale ? finale.sky : elite ? elite.sky : stop.sky, doctrine = finale?.doctrine ?? elite?.doctrine ?? stop.doctrine
  const wonder = stop.kind === 'sky' && sky ? WONDERS[sky]?.gold ?? 0 : 0, might = between(step.might, at), stand = between(step.ready, at)
  // Special formations bring buildings of their own, so fewer of the usual ones stand there.
  const some = Math.max(0, Math.round(stand - (elite || finale || brawl?.foe?.ready ? 1.6 : 0))), ready: Ready[] = HOUSE[doctrine].slice(0, Math.min(4, some)).map((role, k) => ({ role, level: at > .55 && k === 0 ? 2 : 1 })), guards: Ready[] = Array.from({ length: elite?.foe.ready?.some(o => o.role === 'rapid') ? 0 : Math.round(between(step.guard, at)) + (finale ? 1 : 0) }, () => ({ role: 'rapid', level: at > .55 ? 2 : 1 }))
  const foe = gather([{ ready }, { ready: guards }, might ? { mods: { damage: might, hp: might } } : undefined, elite?.foe, finale?.foe, finale && { hull: step.last.hull }, brawl?.foe, ...own.perks.map(o => o.foe)]), eco = between(step.eco, at) * (elite?.eco ?? finale?.eco ?? brawl?.eco ?? 1) * (finale ? step.last.eco : 1)
  const field = { map, layout }, mine = gather([ownGains(own), brawl?.mine, { gold: wonder }]), theirs = gather([foe, { gold: wonder }]), hard = own.step / (STEPS.length - 1)
  const mission = elite?.mission ?? (brawl?.places ? { kind: 'places' as const, count: brawl.places, seconds: 75 } : undefined)
  const config: BattleConfig = { map, layout, ...sky && { sky }, sides: [equip(own.race, mine, { side: 0, ...field, wear: own.wear }), equip(race, theirs, { side: 1, ...field, gold: 240 + 80 * hard, eco })],
    ...mission && { mission }, ...finale && { colossus: { side: 1 as const, first: 70, every: Math.round(finale.beat.every * (1.35 - .35 * hard)), area: finale.beat.area, damage: Math.round(finale.beat.damage * (.7 + .4 * hard)), jam: .14 } } }
  const name = brawl?.title ?? finale?.name ?? elite?.name
  return { title: name ? t(`${stop.name.zh} · ${name.zh}`, `${stop.name.en} · ${name.en}`) : stop.name, config, wit: between(step.wit, at), doctrine, seed: stop.seed + own.tries * 7919, foe, eco: config.sides[1].eco, tip: brawl?.tip ?? finale?.tip ?? elite?.tip, tale: finale?.tale }
}
