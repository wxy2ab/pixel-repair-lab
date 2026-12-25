// The places between the two bases that belong to nobody: what they give, who guards them and what they shoot with.
import { t, type SiteDef, type SiteKind, type Squad, type Text, type Weapon } from './types'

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
export const HIRED = { every: 15, squads: [troop(6, 2), troop(8, 2), troop(9, 3), troop(11, 4)] } as const
export const RISE = [30, 27, 24, 21] as const
/** The shell takes a moment to come down, so the gun aims where the crowd is going. */
export const SKYGUN = { area: 7, damage: [230, 270, 310, 360], every: [40, 34, 29, 25], fall: 1.3, push: 15 } as const
export const FLOCK = { every: 14, heads: [9, 11, 13, 16] } as const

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
export const TURRET: Weapon = { kind: 'bolt', look: 'relic', range: 15, every: .8, damage: 40, prey: 'both', speed: 46, spread: .02, push: 2.2 }
export const TURRET_POWER = [1, 1.12, 1.25, 1.4] as const
/** Guards of a place nobody holds, by how dear it is. */
export const GUARDS: readonly (readonly Squad[])[] = [
  [{ unit: 'sentry', count: 4 }, { unit: 'warder', count: 1 }],
  [{ unit: 'sentry', count: 6 }, { unit: 'warder', count: 2 }],
  [{ unit: 'sentry', count: 9 }, { unit: 'warder', count: 4 }],
]
export const familyOf = (kind: SiteKind) => siteById.get(kind)!.family
