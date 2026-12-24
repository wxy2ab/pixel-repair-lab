// The places between the two bases that belong to nobody: what they give, who guards them and what they shoot with.
import { t, type Gun, type SiteDef, type SiteKind, type Squad, type Text, type UnitDef } from './types'

export const NEUTRALS: readonly UnitDef[] = [
  { id: 'sentry', race: 'neutral', name: t('遗迹哨卫', 'Relic sentry'), tip: t('守着旧日前哨的机械兵', 'A machine that still guards its old outpost'),
    hp: 310, armor: 'light', speed: 4.2, r: .55, power: 3.2, guns: [{ look: 'relic', range: 12, every: 1.1, damage: 17, prey: 'both' }] },
  { id: 'warder', race: 'neutral', name: t('遗迹重卫', 'Relic warder'), tip: t('厚重的护卫，一炮打一片', 'A heavy guardian whose shot hits a whole group'),
    hp: 800, armor: 'heavy', speed: 3.2, r: .85, power: 7, guns: [{ look: 'relic', range: 13, every: 1.7, damage: 44, prey: 'both', splash: 1 }] },
  { id: 'merc', race: 'neutral', name: t('佣兵枪手', 'Hired gun'), tip: t('拿钱办事，枪法不错', 'Paid by the hour, shoots well'),
    hp: 140, armor: 'light', speed: 4.4, r: .36, power: 1.6, guns: [{ look: 'merc', range: 14, every: .55, damage: 4.6, prey: 'both', speed: 36, vs: { building: .8 } }] },
  { id: 'raider', race: 'neutral', name: t('佣兵重机枪', 'Hired heavy'), tip: t('扛着双联机枪的壮汉', 'A big one with a twin machine gun'),
    hp: 440, armor: 'heavy', speed: 3.6, r: .55, power: 4.4, guns: [{ look: 'merc', range: 13.5, every: .32, damage: 9.13, prey: 'both', speed: 36, vs: { building: .9 } }] },
  { id: 'ancient', race: 'neutral', name: t('远古巨械', 'Ancient colossus'), tip: t('坟场里重新站起来的战争机器', 'A war machine that stood up from its grave again'),
    hp: 3700, armor: 'heavy', speed: 2.5, r: 1.8, power: 42, giant: true, guns: [{ look: 'ancient', range: 16, every: 1.6, damage: 88, prey: 'both', splash: 2.2, vs: { building: 1.8 } }] },
  { id: 'drone', race: 'neutral', name: t('遗迹无人机', 'Relic drone'), tip: t('成群飞来的小家伙，专叮地面部队', 'Small fliers that come in flocks and pester ground troops'),
    hp: 128, armor: 'air', speed: 6.2, r: .45, power: 1.5, guns: [{ look: 'relic', range: 10, every: .8, damage: 5.6, prey: 'both', vs: { building: .8 } }] },
]

/** Yields at levels 1 to 4. The first level gives the most, so taking a place always pays, whatever it has lost on the way. */
export const ORE = [6, 8, 10, 12] as const
export const WELL = [.3, .4, .5, .6] as const
/** Added to the prize for every defeated enemy. */
export const SALVAGE = [.4, .55, .7, .85] as const
export const ARSENAL = [{ damage: .08, reach: .05 }, { damage: .1, reach: .06 }, { damage: .12, reach: .07 }, { damage: .14, reach: .08 }] as const
export const GATE = [.06, .08, .1, .12] as const
/** Share of all harm to the army that the shield takes. */
export const AEGIS = [.07, .09, .11, .13] as const
export const PULSE = { seconds: 10, haste: .5, every: [46, 40, 35, 30] } as const
export const NANO = { share: .5, every: [40, 35, 30, 26] } as const
const troop = (merc: number, raider: number): readonly Squad[] => [{ unit: 'merc', count: merc }, { unit: 'raider', count: raider }]
export const HIRED = { every: 15, squads: [troop(12, 3), troop(15, 4), troop(18, 5), troop(22, 6)] } as const
export const RISE = [30, 27, 24, 21] as const
/** The shell takes a moment to come down, so the gun aims where the crowd is going. */
export const SKYGUN = { area: 7, damage: [190, 220, 250, 290], every: [40, 34, 29, 25], fall: 1.3 } as const
export const FLOCK = { every: 14, heads: [12, 15, 18, 22] } as const

const four = (text: (level: number) => Text): [Text, Text, Text, Text] => [text(0), text(1), text(2), text(3)], heads = (level: number) => HIRED.squads[level].reduce((sum, { count }) => sum + count, 0), percent = (share: number) => Math.round(share * 100) + '%'
export const SITES: readonly SiteDef[] = [
  { id: 'ore', family: 'resource', name: t('晶矿脉', 'Crystal vein'), tip: t('矿机日夜开采，持续产出晶矿', 'Drills work it day and night for crystals'),
    gives: four(l => t(`每秒 +${ORE[l]} 晶矿`, `+${ORE[l]} crystals a second`)) },
  { id: 'well', family: 'resource', name: t('星能井', 'Star well'), tip: t('星能灌进战术中枢，战术充能更快', 'Star energy feeds the tactics, so they charge faster'),
    gives: four(l => t(`战术充能 +${percent(WELL[l])}`, `Tactics charge +${percent(WELL[l])}`)) },
  { id: 'salvage', family: 'resource', name: t('回收场', 'Salvage yard'), tip: t('战场残骸拉回来熔掉，打得越凶赚得越多', 'Wrecks from the field are melted down: the fiercer the fight, the more it earns'),
    gives: four(l => t(`击败敌人多赚 ${percent(SALVAGE[l])}`, `Defeated enemies pay ${percent(SALVAGE[l])} more`)) },
  { id: 'arsenal', family: 'trait', name: t('古代军械库', 'Ancient arsenal'), tip: t('旧日的火控阵列为全军校准', 'An old fire control array aims for the whole army'),
    gives: four(l => t(`伤害 +${percent(ARSENAL[l].damage)}，射程 +${percent(ARSENAL[l].reach)}`, `+${percent(ARSENAL[l].damage)} damage, +${percent(ARSENAL[l].reach)} range`)) },
  { id: 'gate', family: 'trait', name: t('前线传送门', 'Front gate'), tip: t('新兵直接从这里走上战场，少走半张地图', 'New troops step onto the field here, half a map closer'),
    gives: four(l => t(`新兵从这里出发，出兵 +${percent(GATE[l])}`, `Troops start here, squads +${percent(GATE[l])}`)) },
  { id: 'aegis', family: 'trait', name: t('护盾穹顶', 'Aegis dome'), tip: t('一层看不见的力场罩着全军', 'An unseen field covers the whole army'),
    gives: four(l => t(`全军受到的伤害 −${percent(AEGIS[l])}`, `The army takes ${percent(AEGIS[l])} less damage`)) },
  { id: 'pulsar', family: 'buff', name: t('脉冲星塔', 'Pulsar tower'), tip: t(`脉冲充满后，全军加速射击 ${PULSE.seconds} 秒`, `When its pulse is charged the whole army fires faster for ${PULSE.seconds} s`), every: PULSE.every,
    gives: four(l => t(`每 ${PULSE.every[l]} 秒全军射速 +${percent(PULSE.haste)}`, `+${percent(PULSE.haste)} rate of fire every ${PULSE.every[l]} s`)) },
  { id: 'nano', family: 'buff', name: t('纳米云', 'Nano cloud'), tip: t('云团攒够后飘过全军，治好伤员', 'Once it has gathered it drifts over the army and heals it'), every: NANO.every,
    gives: four(l => t(`每 ${NANO.every[l]} 秒全军恢复 ${percent(NANO.share)} 生命`, `${percent(NANO.share)} health for all every ${NANO.every[l]} s`)) },
  { id: 'skygun', family: 'buff', name: t('天穹巨炮', 'Sky gun'), tip: t('旧日的巨炮，装填好就自己轰向敌军最密的地方', 'A giant gun of old. Once loaded it shells the thickest crowd of enemies by itself'), every: SKYGUN.every,
    gives: four(l => t(`每 ${SKYGUN.every[l]} 秒轰一炮，伤害 ${SKYGUN.damage[l]}`, `A shell of ${SKYGUN.damage[l]} damage every ${SKYGUN.every[l]} s`)) },
  { id: 'mercs', family: 'troops', name: t('佣兵哨站', 'Mercenary post'), tip: t('佣兵一批批赶来，替你上前线', 'Mercenaries keep arriving and fight for you'), every: [HIRED.every, HIRED.every, HIRED.every, HIRED.every],
    gives: four(l => t(`每 ${HIRED.every} 秒来 ${heads(l)} 名佣兵`, `${heads(l)} mercenaries every ${HIRED.every} s`)) },
  { id: 'wrecks', family: 'troops', name: t('巨械坟场', 'Colossus graveyard'), tip: t('拼好一台，就站起来一台', 'Whenever one is pieced together it stands up'), every: RISE,
    gives: four(l => t(`每 ${RISE[l]} 秒复活一台远古巨械`, `An ancient colossus every ${RISE[l]} s`)) },
  { id: 'drones', family: 'troops', name: t('无人机蜂房', 'Drone hive'), tip: t('无人机成群起飞，从头顶支援前线', 'Drones take off in flocks and help the front from above'), every: [FLOCK.every, FLOCK.every, FLOCK.every, FLOCK.every],
    gives: four(l => t(`每 ${FLOCK.every} 秒来 ${FLOCK.heads[l]} 架无人机`, `${FLOCK.heads[l]} drones every ${FLOCK.every} s`)) },
]
export const siteById = new Map(SITES.map(site => [site.id, site]))

/** Whoever stands within this many metres of the middle holds the place or fights over it. */
export const RING = 6.5
/** The middle of a place, where its mine or tower stands. */
export const SOLID = 2.3
/** Defenders leave their post for attackers this close. */
export const WATCH = 22
export const CAPTURE_SECONDS = 8
/** What a place can take in at levels 1 to 4, in riflemen. */
export const GARRISON = [40, 80, 130, 200] as const
export const SITE_COST = [140, 260, 440] as const
export const TURRET_HP = [1150, 1450, 1850, 2300] as const
/** One turret per level. */
export const TURRET: Gun = { look: 'relic', range: 15, every: .8, damage: 38, prey: 'both' }
export const TURRET_POWER = [1, 1.12, 1.25, 1.4] as const
/** Guards of a place nobody holds, by how dear it is. */
export const GUARDS: readonly (readonly Squad[])[] = [
  [{ unit: 'sentry', count: 5 }, { unit: 'warder', count: 1 }],
  [{ unit: 'sentry', count: 8 }, { unit: 'warder', count: 3 }],
  [{ unit: 'sentry', count: 12 }, { unit: 'warder', count: 6 }],
]
export const familyOf = (kind: SiteKind) => siteById.get(kind)!.family
