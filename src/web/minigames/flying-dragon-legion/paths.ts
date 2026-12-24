// Level 5: every camp and every attack building takes one of two or three directions, and each direction teaches skills
// of its own. A direction and its skills only change the building that chose them, its troops or its shots.
//
// All effects are shares or amounts in one flat record, so ranks simply add up. The words the player reads are made from
// the same numbers, see `tell`.
import { buildById, unitById } from './content'
import type { ArtDef, BuildDef, PathDef, Perk, School, Text, Weapon } from './types'

export const noPerk = (): Perk => ({ hp: 0, damage: 0, speed: 0, reach: 0, squad: 0, pace: 0, siege: 0, pierce: 0, flak: 0, leech: 0, guard: 0, thorns: 0, regen: 0, rage: 0, finish: 0, slow: 0, burn: 0,
  sweep: 0, slam: 0, again: 0, area: 0, blast: 0, rise: 0, heal: 0, aura: 0, drive: 0, shelter: 0, snag: 0, escort: 0,
  raze: 0, twin: 0, chain: 0, mark: 0, push: 0, jam: 0, spread: 0, core: 0, raise: 0, screen: 0, mend: 0 })

/** Fixed parts of the effects above: what a rank does not change. */
export const PERK = {
  /** Seconds a soldier burns or drags its feet after a hit. */
  burn: 3, slow: 1.5,
  /** Below this share of health an enemy counts as nearly beaten. */
  weak: .4,
  /** A soldier with `again` 1 charges anew after this long, with 2 after half of it. */
  again: 12,
  /** Radius of blows that sweep and of the blast a fallen soldier leaves. */
  sweep: 1.5, blast: 1.8,
  /** How far a soldier shelters others; drummers and priests reach as far as their gift. */
  shelter: 3,
  /** Damage and width of an extra shot, damage of a leap of lightning, how far it leaps and how wide each leap strikes. */
  twin: .5, small: .65, chain: .45, leap: 6, spark: 1.4,
  /** Seconds that marks, chills and burning ground of attack buildings last. */
  mark: 5, chill: 4, ground: 4,
  /** How far a building shoots down what comes in, and the share of its own recharge each interception costs. */
  screen: 18, toll: .3,
  /** How far around an impact own troops recover. */
  mend: 7,
} as const

const pct = (v: number) => Math.round(v * 100) + '%'
type Say = (v: number, def: BuildDef, path?: PathDef) => Text
const t = (zh: string, en: string): Text => ({ zh, en })
const camp = (def: BuildDef) => def.kind === 'camp'
const bursts = (def: BuildDef) => !!def.unit && !!unitById.get(def.unit)!.blast
const WORDS: Record<keyof Perk, Say> = {
  hp: v => t(`体力 +${pct(v)}`, `+${pct(v)} health`),
  damage: v => t(`伤害 +${pct(v)}`, `+${pct(v)} damage`),
  speed: v => t(`移动 +${pct(v)}`, `Moves ${pct(v)} faster`),
  reach: v => t(`射程 +${pct(v)}`, `+${pct(v)} reach`),
  squad: v => t(`每波人数 +${pct(v)}`, `Squads +${pct(v)}`),
  pace: (v, def) => camp(def) ? t(`出兵加快 ${pct(v)}`, `Trains ${pct(v)} faster`) : t(`攻击加快 ${pct(v)}`, `Attacks ${pct(v)} faster`),
  siege: v => t(`对建筑伤害 +${pct(v)}`, `+${pct(v)} damage to buildings`),
  pierce: v => t(`对重甲伤害 +${pct(v)}`, `+${pct(v)} damage to heavy troops`),
  flak: v => t(`对飞行伤害 +${pct(v)}`, `+${pct(v)} damage to fliers`),
  leech: v => t(`造成伤害的 ${pct(v)} 化为自己的体力`, `Heals by ${pct(v)} of the damage dealt`),
  guard: v => t(`受到的伤害 −${pct(v)}`, `Takes ${pct(v)} less damage`),
  thorns: v => t(`近身攻击者承受自己 ${pct(v)} 的伤害`, `Melee attackers suffer ${pct(v)} of their own damage`),
  regen: v => t(`每秒回复 ${+(v * 100).toFixed(1)}% 体力`, `Regains ${+(v * 100).toFixed(1)}% health a second`),
  rage: v => t(`伤得越重打得越狠，最多 +${pct(v)}`, `The worse the wounds the harder the blows, up to +${pct(v)}`),
  finish: v => t(`对体力低于 ${pct(PERK.weak)} 的敌人伤害 +${pct(v)}`, `+${pct(v)} damage to enemies below ${pct(PERK.weak)} health`),
  slow: (v, def) => def.weapon?.slow ? t(`减速再加 ${pct(v)}`, `Slows by another ${pct(v)}`) : camp(def) && !bursts(def) ? t(`命中的敌人慢 ${pct(v)}`, `Hits slow enemies by ${pct(v)}`) : t(`命中的敌人慢 ${pct(v)}，持续 ${PERK.chill} 秒`, `Hits slow enemies by ${pct(v)} for ${PERK.chill} s`),
  burn: (v, def) => def.weapon?.burn ? t(`地上的火每秒多烧 ${v} 点伤害`, `The burning ground deals ${v} more damage a second`) : !camp(def) || bursts(def) ? t(`落点燃烧 ${PERK.ground} 秒，每秒 ${v} 点伤害`, `The ground burns for ${PERK.ground} s, ${v} damage a second`) : t(`点燃命中的敌人 ${PERK.burn} 秒，每秒 ${v} 点伤害`, `Sets enemies alight for ${PERK.burn} s, ${v} damage a second`),
  sweep: v => t(`${pct(v)} 的伤害波及目标周围`, `${pct(v)} of the damage hits everyone around the target`),
  slam: v => t(`撞击伤害 +${pct(v)}`, `Charges hit ${pct(v)} harder`),
  again: v => t(`每 ${+(PERK.again / v).toFixed(1)} 秒可以再撞一次`, `Charges again every ${+(PERK.again / v).toFixed(1)} s`),
  area: v => t(`杀伤范围 +${pct(v)}`, `Hits a ${pct(v)} wider area`),
  blast: v => t(`倒下时爆炸，造成 ${v} 点伤害`, `Explodes when falling for ${v} damage`),
  rise: v => t(`倒下后站起来一次，带着 ${pct(v)} 体力`, `Gets up once after falling, with ${pct(v)} health`),
  heal: v => t(`治疗 +${pct(v)}`, `Heals ${pct(v)} more`),
  aura: v => t(`鼓舞的伤害再 +${pct(v)}`, `Drums add another ${pct(v)} damage`),
  drive: v => t(`鼓声让战友移动 +${pct(v)}`, `Drums make troops move ${pct(v)} faster`),
  shelter: v => t(`身边战友受到的伤害 −${pct(v)}`, `Troops around take ${pct(v)} less damage`),
  snag: v => t(`被它攻击的建筑工作慢 ${pct(v)}`, `Buildings under attack work ${pct(v)} slower`),
  escort: (v, _, path) => { const unit = unitById.get(path!.escort!)!.name; return v >= 1 ? t(`每波多带 ${v} 名${unit.zh}`, `Every squad brings ${v} × ${unit.en}`) : t(`每 ${Math.round(1 / v)} 波多带 1 名${unit.zh}`, `Every ${Math.round(1 / v)}th squad brings a ${unit.en}`) },
  raze: v => t(`对建筑伤害 +${pct(v)}`, `+${pct(v)} damage to buildings`),
  twin: v => t(`每次多打 ${v} 处，伤害 ${pct(PERK.twin)}，范围 ${pct(PERK.small)}`, `Strikes ${v} more ${v > 1 ? 'targets' : 'target'} for ${pct(PERK.twin)} damage over ${pct(PERK.small)} of the width`),
  chain: v => t(`命中后闪电再跳 ${v} 次，每次炸开一小片，造成 ${pct(PERK.chain)} 伤害`, `Lightning leaps on ${v} times, each leap a small burst for ${pct(PERK.chain)} damage`),
  mark: v => t(`命中的敌人 ${PERK.mark} 秒内多受 ${pct(v)} 伤害`, `Enemies hit take ${pct(v)} more damage for ${PERK.mark} s`),
  push: v => t(`把敌人震开 ${+v.toFixed(1)} 米`, `Throws enemies back ${+v.toFixed(1)} m`),
  jam: (v, def) => def.weapon!.jam ? t(`兵营停工再久 ${v} 秒`, `Keeps camps shut ${v} s longer`) : t(`被命中的建筑停工 ${v} 秒`, `Shuts the building it hits down for ${v} s`),
  spread: (v, def) => def.weapon!.spread ? t(`波及旁边建筑的伤害再 +${pct(v)}`, `Another ${pct(v)} of the damage reaches buildings nearby`) : t(`${pct(v)} 的伤害波及旁边的建筑`, `${pct(v)} of the damage reaches buildings nearby`),
  core: v => t(`对敌方核心伤害 +${pct(v)}`, `+${pct(v)} damage to the enemy core`),
  raise: (v, _, path) => { const unit = unitById.get(path!.escort!)!.name; return t(`落点爬出 ${v} 名${unit.zh}`, `${v} × ${unit.en} rise where it strikes`) },
  screen: v => t(`有 ${pct(v)} 机会击落打向附近的龙息和炮弹`, `${pct(v)} chance to shoot down dragon breath and shells aimed nearby`),
  mend: v => t(`落点附近的我军回复 ${v} 点体力`, `Own troops near the impact regain ${v} health`),
}
/** An effect in words, in the order it was written down. */
export function tell(perk: Partial<Perk>, def: BuildDef, path?: PathDef): Text {
  const parts = (Object.entries(perk) as [keyof Perk, number][]).filter(([, v]) => v).map(([key, v]) => WORDS[key](v, def, path))
  return t(parts.map(p => p.zh).join('，'), parts.map(p => p.en).join('. '))
}

type ArtRow = readonly [id: string, zh: string, en: string, perk: Partial<Perk>, ranks: number]
const path = (build: string, id: string, school: School, zh: string, en: string, tipZh: string, tipEn: string, perk: Partial<Perk>, arts: readonly ArtRow[], escort?: string): PathDef =>
  ({ id, build, school, name: t(zh, en), tip: t(tipZh, tipEn), perk, escort, arts: arts.map(([art, aZh, aEn, aPerk, ranks]): ArtDef => ({ id: `${build}.${id}.${art}`, name: t(aZh, aEn), perk: aPerk, ranks })) })

export const PATHS: readonly PathDef[] = [
  // ---- blue camps
  path('talons', 'blood', 'blood', '血爪', 'Bloodclaws', '越打越凶，靠敌人的血活下去', 'Wounds only make them worse', { leech: .14, damage: .15 },
    [['thirst', '饮血', 'Drink deep', { leech: .1 }, 3], ['frenzy', '伤狂', 'Pain frenzy', { rage: .35 }, 3], ['reap', '收割', 'Reaping', { finish: .35 }, 2]]),
  path('talons', 'phalanx', 'guard', '龙鳞盾阵', 'Scale phalanx', '站得住的前排，倒下还能再站起来', 'A front row that stands, falls and stands again', { hp: .2 },
    [['scales', '叠鳞', 'Layered scales', { guard: .07 }, 3], ['spikes', '倒刺', 'Barbed scales', { thorns: .1 }, 3], ['unbroken', '不倒', 'Unbroken', { rise: .35 }, 1]]),
  path('talons', 'swarm', 'wind', '千爪洪流', 'Thousand claws', '人多、腿快，一路涌到城门口', 'More of them, faster, straight to the gate', { squad: .18 },
    [['levy', '急募', 'Quick levy', { pace: .09 }, 3], ['dash', '奔袭', 'Headlong rush', { speed: .1 }, 2], ['ladders', '攀城索', 'Scaling hooks', { siege: .25 }, 3], ['pack', '狼骑带队', 'Wolf leaders', { escort: .25 }, 3]], 'wolf'),
  path('galers', 'thunder', 'storm', '雷羽', 'Thunder quills', '箭上带雷，炸进人堆', 'Charged arrows that burst in a crowd', { sweep: .08 },
    [['burst', '裂雷箭', 'Bursting arrows', { sweep: .04 }, 3], ['bore', '透甲', 'Armour bore', { pierce: .2 }, 3], ['volt', '高压弦', 'Charged strings', { damage: .08 }, 2]]),
  path('galers', 'far', 'wind', '长风', 'Far wind', '站得更远，专打天上飞的', 'Shoots from further away and rules the sky', { reach: .16 },
    [['draw', '满弓', 'Full draw', { reach: .07 }, 3], ['skyward', '逐日', 'Sun chaser', { flak: .3 }, 3], ['light', '轻装', 'Light kit', { speed: .1, squad: .1 }, 2]]),
  path('galers', 'rime', 'frost', '霜矢', 'Rime arrows', '让敌人走不动，再慢慢收拾', 'Slows them first, finishes them later', { slow: .22, damage: .08 },
    [['chill', '透骨寒', 'Bone chill', { slow: .1 }, 3], ['shatter', '碎冰', 'Shatter', { finish: .28 }, 3], ['frostmail', '冰甲', 'Ice mail', { guard: .08 }, 2]]),
  path('wolves', 'fang', 'blood', '血牙', 'Red fangs', '专咬受伤的敌人，越咬越精神', 'Hunts the wounded and feeds on them', { finish: .3 },
    [['gorge', '啖血', 'Gorge', { leech: .1 }, 3], ['hunt', '追猎', 'The hunt', { finish: .22, speed: .07 }, 3], ['frenzy', '兽性', 'Feral', { rage: .35 }, 2]]),
  path('wolves', 'gallop', 'storm', '雷蹄', 'Thunder gallop', '一次又一次撞进人群', 'Crashes into the crowd again and again', { slam: .35 },
    [['return', '回马', 'Wheel about', { again: 1 }, 3], ['weight', '重蹄', 'Heavy hooves', { slam: .25 }, 3], ['shock', '震荡', 'Shockwave', { area: .15 }, 2]]),
  path('wolves', 'pack', 'wind', '狼群', 'The pack', '狼多势众，伤口好得快', 'Many wolves whose wounds close fast', { squad: .16 },
    [['litter', '增群', 'Bigger litters', { squad: .08 }, 3], ['lick', '舔伤', 'Licking wounds', { regen: .012 }, 3], ['hide', '厚皮', 'Thick hide', { hp: .1 }, 2]]),
  path('rams', 'breaker', 'siege', '裂城槌', 'City breaker', '一门心思拆房子', 'Lives to pull buildings down', { siege: .3 },
    [['head', '玄铁槌头', 'Iron head', { siege: .18 }, 3], ['stagger', '震慑', 'Rattle the yard', { snag: .15 }, 3], ['oil', '抹油轮', 'Greased wheels', { speed: .1, pace: .06 }, 2]]),
  path('rams', 'fort', 'guard', '移动堡垒', 'Rolling fort', '打不烂的车，还带着一队爪兵', 'A cart that will not break, with troopers aboard', { hp: .25 },
    [['plates', '铁皮', 'Iron plates', { guard: .08 }, 3], ['crew', '随车爪兵', 'Claws aboard', { escort: 1 }, 3], ['mend', '随车工匠', 'Carpenter aboard', { regen: .01 }, 2]], 'talon'),
  path('tides', 'spring', 'life', '灵泉', 'Living spring', '把治疗做到极致', 'Healing, and then more healing', { heal: .3 },
    [['well', '涌泉', 'Welling up', { heal: .2 }, 3], ['choir', '同修', 'Choir', { squad: .2 }, 2], ['calm', '静水', 'Still water', { regen: .02, hp: .1 }, 2]]),
  path('tides', 'shield', 'guard', '潮盾', 'Tidal shield', '给身边的战友披上水幕', 'Wraps the troops around in water', { shelter: .12 },
    [['veil', '厚幕', 'Deeper veil', { shelter: .05 }, 3], ['robe', '鳞袍', 'Scaled robes', { hp: .2 }, 2], ['undertow', '暗流', 'Undertow', { slow: .15 }, 2]]),
  path('falcons', 'render', 'wind', '裂空', 'Sky renders', '抢下天空，再扑地面', 'Takes the sky first, the ground next', { flak: .35, damage: .08 },
    [['beak', '利喙', 'Keen beaks', { damage: .09 }, 3], ['brood', '繁巢', 'Busy nests', { pace: .09 }, 3], ['dodge', '侧翻', 'Barrel roll', { guard: .08 }, 2]]),
  path('falcons', 'bombers', 'storm', '投雷隼', 'Thunder droppers', '带着雷珠，专炸后方建筑', 'Carries thunder to the buildings behind the line', { siege: .3 },
    [['pearls', '雷珠', 'Thunder pearls', { siege: .2 }, 3], ['harass', '扰营', 'Harassment', { snag: .14 }, 3], ['crash', '坠雷', 'Falling thunder', { blast: 26 }, 2]]),
  path('titans', 'quake', 'siege', '震地巨像', 'Earthshaker', '每一脚都是一场地震', 'Every step is an earthquake', { slam: .35 },
    [['tremor', '余震', 'Aftershock', { again: 1 }, 3], ['fissure', '裂地', 'Fissures', { area: .1 }, 3], ['fists', '开山拳', 'Mountain fists', { damage: .09 }, 3]]),
  path('titans', 'jade', 'guard', '玉甲巨像', 'Jade guardian', '走在最前面，替别人挡刀', 'Walks in front and takes the blows', { hp: .18 },
    [['jade', '玉甲', 'Jade plate', { guard: .07 }, 3], ['spring', '石髓', 'Living stone', { regen: .012 }, 3], ['shade', '庇荫', 'In its shadow', { shelter: .07 }, 3]]),
  // ---- blue dragons and engines
  path('wyverns', 'storm', 'storm', '雷暴飞龙', 'Storm wyverns', '一道雷在人群里跳来跳去', 'Lightning that hops through the crowd', { chain: 3 },
    [['leap', '连锁', 'Longer chain', { chain: 2 }, 3], ['volt', '高压', 'High voltage', { damage: .12 }, 3]]),
  path('wyverns', 'flight', 'wind', '龙群', 'Wyvern flight', '一群飞龙同时俯冲', 'A whole flight dives at once', { twin: 1 },
    [['wing', '编队', 'Wing formation', { twin: 1 }, 1], ['swift', '急袭', 'Quick strikes', { pace: .06 }, 3], ['wide', '展翼', 'Spread wings', { area: .08 }, 2]]),
  path('wyverns', 'gust', 'fury', '下击暴流', 'Downburst', '把冲上来的敌人拍回去', 'Slams the assault back where it came from', { push: 2.5, damage: .15 },
    [['squall', '狂飙', 'Squall', { push: 1 }, 3], ['open', '破绽', 'Open guard', { mark: .1 }, 3], ['front', '气浪', 'Pressure front', { area: .14 }, 2]]),
  path('frosts', 'winter', 'frost', '永冬', 'Endless winter', '冻住更大一片，地上全是冰刺', 'A wider freeze that keeps biting', { slow: .15, area: .08 },
    [['breath', '寒潮', 'Cold front', { area: .08 }, 3], ['bite', '冻伤', 'Frostbite', { burn: 5 }, 3], ['still', '凝滞', 'Standstill', { slow: .08 }, 2]]),
  path('frosts', 'shatter', 'storm', '碎冰', 'Shatterfrost', '冻脆了再敲碎', 'Freezes them brittle, then breaks them', { damage: .35 },
    [['brittle', '酥脆', 'Brittle', { mark: .08 }, 3], ['shards', '冰棱', 'Ice shards', { damage: .18 }, 3], ['quick', '急冻', 'Flash freeze', { pace: .08 }, 2]]),
  path('blacks', 'night', 'dark', '永夜', 'Endless night', '让敌人的营房一片漆黑', 'Turns the enemy camps dark', { jam: 2.5 },
    [['dread', '噩梦', 'Nightmare', { jam: .8 }, 3], ['shroud', '夜幕', 'Shroud', { spread: .14 }, 3]]),
  path('blacks', 'ravage', 'fury', '屠城', 'Ravager', '拆完兵营，再去啃核心', 'Razes the camps, then gnaws at the core', { raze: .24 },
    [['claws', '裂墙爪', 'Wall-rending claws', { raze: .14 }, 3], ['heart', '噬心', 'Heart eater', { core: .3 }, 3], ['hunger', '饥饿', 'Hunger', { pace: .07 }, 2]]),
  path('storms', 'pierce', 'storm', '贯星弩', 'Star piercer', '一箭打哑一座龙巢', 'One bolt silences a nest', { raze: .18 },
    [['bolt', '重箭', 'Heavy bolts', { raze: .1 }, 3], ['stun', '震哑', 'Silence', { jam: .8 }, 3], ['split', '穿巢', 'Through and through', { spread: .16 }, 2]]),
  path('storms', 'shield', 'guard', '护天弩', 'Sky shield', '把飞来的龙息和炮弹射下来', 'Shoots breath and shells out of the sky', { screen: .22 },
    [['watch', '守望', 'Watchful', { screen: .09 }, 3], ['hands', '快手', 'Quick hands', { pace: .09 }, 3], ['twin', '双弦', 'Twin strings', { twin: 1 }, 1]]),
  path('loongs', 'judge', 'storm', '雷罚', 'Judgement', '天雷追着人跑', 'Thunder that runs after them', { chain: 5 },
    [['verdict', '天谴', 'Verdict', { chain: 3 }, 3], ['wrath', '龙威', 'Loong might', { damage: .09, raze: .06 }, 3], ['fear', '龙惧', 'Loong fear', { mark: .08 }, 2]]),
  path('loongs', 'rain', 'life', '瑞雨', 'Blessed rain', '神龙过处，我军伤口愈合', 'Where the loong passes, wounds close', { mend: 60 },
    [['dew', '甘霖', 'Sweet dew', { mend: 30 }, 3], ['cloud', '祥云', 'Kind clouds', { area: .08 }, 2], ['tour', '巡天', 'Sky patrol', { pace: .08 }, 3]]),

  // ---- red camps
  path('wardens', 'wall', 'guard', '铁壁', 'Iron wall', '盾牌连成一堵墙', 'Shields that close into a wall', { guard: .09 },
    [['lock', '锁盾', 'Locked shields', { guard: .06 }, 3], ['plate', '重铠', 'Heavy plate', { hp: .11 }, 3], ['cover', '援护', 'Cover', { shelter: .04 }, 3]]),
  path('wardens', 'thorn', 'fury', '荆棘卫', 'Thorn guard', '谁砍他谁先倒', 'Whoever strikes them falls first', { thorns: .24 },
    [['barbs', '毒刺', 'Barbs', { thorns: .13 }, 3], ['grit', '硬骨头', 'Grit', { regen: .025 }, 3], ['wrath', '反击', 'Riposte', { rage: .3 }, 2]]),
  path('wardens', 'oath', 'soul', '亡誓', 'Death oath', '倒下也要带走几个', 'Takes a few along when it falls', { blast: 6 },
    [['pyre', '殉爆', 'Funeral pyre', { blast: 3 }, 3], ['return', '不瞑', 'Not yet', { rise: .3 }, 1], ['sworn', '同誓', 'Sworn brothers', { squad: .06 }, 3]]),
  path('gunners', 'fire', 'fire', '火雨', 'Fire rain', '射中就烧起来', 'Whatever they hit catches fire', { burn: 3 },
    [['pitch', '沥青', 'Pitch', { burn: 1 }, 3], ['spill', '溅火', 'Spilling flames', { sweep: .05 }, 3], ['heat', '炽热', 'White heat', { damage: .08 }, 2]]),
  path('gunners', 'snipe', 'siege', '神射', 'Marksmen', '远远一箭，专破重甲', 'One bolt from afar, right through the plate', { reach: .14, pierce: .18 },
    [['scope', '望山', 'Long sights', { reach: .08 }, 3], ['bodkin', '破甲锥', 'Bodkin heads', { pierce: .28 }, 3], ['mark', '补射', 'Finishing shot', { finish: .3 }, 2]]),
  path('gunners', 'volley', 'fury', '连弩队', 'Repeater company', '人手翻倍，箭下如雨', 'More hands, more bolts', { squad: .18 },
    [['ranks', '添丁', 'Fuller ranks', { squad: .08 }, 3], ['drill', '轮射', 'Rolling volleys', { pace: .08 }, 3], ['sky', '仰射', 'High angle', { flak: .28 }, 2]]),
  path('bombers', 'mega', 'fire', '巨爆', 'Megabombs', '一声巨响，倒下一大片', 'One bang and a whole crowd is gone', { area: .15 },
    [['powder', '精炼火药', 'Fine powder', { damage: .1 }, 3], ['cask', '大桶', 'Bigger casks', { area: .08 }, 3], ['breach', '破墙弹', 'Breaching charge', { siege: .3 }, 2]]),
  path('bombers', 'tar', 'fury', '火油', 'Burning tar', '炸过的地方粘脚又烧人', 'Leaves the ground sticky and burning', { burn: 9 },
    [['oil', '浓油', 'Thick oil', { burn: 5 }, 3], ['sticky', '粘脚', 'Sticky', { slow: .15 }, 2], ['sprint', '撒腿跑', 'Sprint', { speed: .12 }, 2]]),
  path('bombers', 'tide', 'soul', '鬼潮', 'Imp tide', '小鬼多得数不过来', 'More imps than anyone can count', { squad: .22 },
    [['spawn', '分身', 'Spawnlings', { squad: .1 }, 3], ['fuse', '短引线', 'Short fuses', { pace: .09 }, 3]]),
  path('boars', 'breach', 'siege', '裂阵', 'Line breaker', '撞开缺口，再撞一次', 'Opens a gap, turns and opens another', { slam: .35 },
    [['return', '回冲', 'Turn and charge', { again: 1 }, 3], ['tusks', '铁獠', 'Iron tusks', { slam: .25 }, 3], ['gate', '撞门', 'Gate crasher', { siege: .2 }, 2]]),
  path('boars', 'blood', 'blood', '血獠', 'Blood tusks', '杀红了眼，停不下来', 'Sees red and cannot stop', { leech: .08 },
    [['gore', '嗜血', 'Bloodlust', { leech: .05 }, 3], ['madness', '狂暴', 'Madness', { rage: .18 }, 3], ['bulk', '壮膘', 'Bulk', { hp: .1 }, 2]]),
  path('boars', 'plated', 'guard', '重装獠骑', 'Cataphracts', '披着铁甲慢慢碾过去', 'Clad in iron, grinding forward', { hp: .15 },
    [['barding', '马铠', 'Barding', { guard: .06 }, 3], ['studs', '铆刺', 'Studs', { thorns: .1 }, 2], ['wheel', '并骑', 'Riding abreast', { squad: .12 }, 2]]),
  path('drums', 'war', 'fury', '战意', 'War chant', '鼓点越急，刀越快', 'The faster the beat, the faster the blades', { aura: .1 },
    [['beat', '急鼓', 'Rising beat', { aura: .08 }, 3], ['march', '行军鼓', 'Marching drums', { drive: .07 }, 3], ['band', '鼓队', 'Drum corps', { squad: .2 }, 2]]),
  path('drums', 'ward', 'guard', '护阵鼓', 'Warding drums', '鼓声像盾牌一样罩下来', 'A beat that covers like a shield', { shelter: .1 },
    [['skin', '厚皮鼓', 'Thicker skins', { shelter: .05 }, 3], ['stout', '壮硕', 'Stout drummers', { hp: .2 }, 2], ['balm', '安魂调', 'Soothing tune', { regen: .02, speed: .06 }, 2]]),
  path('bats', 'plague', 'soul', '疫蝠', 'Plague bats', '吸血传病，让后方停摆', 'Drains blood and sickens the yard behind the line', { leech: .2 },
    [['fangs', '细牙', 'Needle fangs', { leech: .08 }, 3], ['sick', '疫病', 'Sickness', { snag: .18 }, 3], ['swarm', '遮天', 'Darkened sky', { squad: .1 }, 2]]),
  path('bats', 'cinder', 'fire', '炎蝠', 'Cinder bats', '翅膀带火，掉下来还炸一下', 'Burning wings that explode on the way down', { burn: 5 },
    [['wings', '焰翼', 'Flaming wings', { burn: 3 }, 3], ['arson', '纵火', 'Arson', { siege: .22 }, 3], ['drop', '坠火', 'Falling fire', { blast: 14 }, 2]]),
  path('magmas', 'volcano', 'fire', '活火山', 'Living volcano', '拳头和临终一爆都更大更烫', 'Bigger, hotter fists and a bigger, hotter end', { area: .1, burn: 6 },
    [['crater', '火口', 'Crater', { area: .07 }, 3], ['lava', '岩浆', 'Lava', { burn: 5 }, 3], ['core', '熔心', 'Molten heart', { damage: .09 }, 3]]),
  path('magmas', 'obsidian', 'dark', '黑曜巨人', 'Obsidian giant', '冷却成一身黑曜石，倒下还能再起', 'Cooled to black glass, and it gets up again', { hp: .16 },
    [['glass', '黑曜甲', 'Glass plate', { guard: .06 }, 3], ['edges', '锋棱', 'Razor edges', { thorns: .12 }, 2], ['reignite', '复燃', 'Rekindled', { rise: .25 }, 1]]),
  // ---- red dragons and engines
  path('flames', 'long', 'wind', '远喉', 'Long throat', '火舌够得到更远的敌人', 'Flames that reach much further', { reach: .2 },
    [['nozzle', '长喷口', 'Long nozzle', { reach: .12 }, 3], ['focus', '聚焰', 'Focused flame', { damage: .1 }, 3]]),
  path('flames', 'pitch', 'fire', '火油喉', 'Pitch throat', '城门口变成一片火海', 'Turns the gateway into a sea of fire', { burn: 7 },
    [['pitch', '稠油', 'Thick pitch', { burn: 5 }, 3], ['fan', '扇面', 'Fan of fire', { area: .1 }, 3], ['tar', '焦油', 'Tar', { slow: .14 }, 2]]),
  path('flames', 'roar', 'fury', '怒吼', 'Roaring furnace', '一口一口把人喷回去', 'Blows them back, breath after breath', { push: 1.2, damage: .15 },
    [['bellow', '大风箱', 'Great bellows', { push: .5 }, 3], ['rapid', '连喷', 'Rapid bursts', { pace: .08 }, 3], ['scald', '灼穿', 'Burned through', { mark: .1 }, 3]]),
  path('drakes', 'inferno', 'fire', '炼狱', 'Inferno', '烧过的地方谁也别想站', 'Nobody stands where it burned', { burn: 11 },
    [['coals', '余烬', 'Hot coals', { burn: 8 }, 3], ['sea', '火海', 'Sea of fire', { area: .08 }, 3]]),
  path('drakes', 'pack', 'fury', '赤龙群', 'Red pack', '几条火龙轮番喷吐', 'Several drakes take turns', { twin: 1 },
    [['wing', '结队', 'Hunting party', { twin: 1 }, 1], ['fierce', '急喷', 'Fierce breath', { pace: .09 }, 3], ['hot', '炽焰', 'Hotter flames', { damage: .1 }, 2]]),
  path('drakes', 'terror', 'dark', '恐惧之翼', 'Wings of terror', '被影子罩住的人浑身发软', 'Whoever its shadow touches goes weak', { mark: .16, damage: .1 },
    [['doom', '厄运', 'Doom', { mark: .1 }, 3], ['tremble', '战栗', 'Trembling', { slow: .15 }, 2], ['shadow', '巨影', 'Vast shadow', { area: .12 }, 3]]),
  path('bones', 'curse', 'dark', '骨咒', 'Bone curse', '诅咒让兵营久久开不了工', 'A curse that keeps camps shut', { jam: 1.5 },
    [['hex', '缠咒', 'Lingering hex', { jam: .8 }, 3], ['spill', '蔓延', 'Creeping curse', { spread: .14 }, 3]]),
  path('bones', 'risen', 'soul', '亡者归来', 'The risen', '骨龙砸在哪，哪里就爬出赤盾卫', 'Wardens climb out wherever it strikes', { raise: 2 },
    [['graves', '乱葬岗', 'Mass graves', { raise: 1 }, 3], ['spurs', '骨刺', 'Bone spurs', { raze: .1 }, 3], ['restless', '不眠', 'Restless', { pace: .07 }, 2]], 'warden'),
  path('meteors', 'shower', 'fire', '流星雨', 'Meteor shower', '一炮变成好几颗', 'One shot becomes several', { twin: 1 },
    [['swarm', '群星', 'Swarm of stars', { twin: 1 }, 1], ['shards', '碎星', 'Star splinters', { spread: .06 }, 3], ['load', '快装', 'Fast loading', { pace: .05 }, 2]]),
  path('meteors', 'heart', 'siege', '陨心', 'Starheart', '更重的一颗，直接砸哑', 'A heavier stone that silences what it hits', { raze: .2 },
    [['iron', '陨铁', 'Star iron', { raze: .11 }, 3], ['daze', '震晕', 'Daze', { jam: 1.2 }, 3], ['aim', '瞄准核心', 'Eyes on the core', { core: .3 }, 2]]),
  path('meteors', 'curtain', 'guard', '流火幕', 'Fire curtain', '在空中拦下飞来的箭和龙息', 'Meets bolts and breath in the air', { screen: .22 },
    [['net', '火网', 'Net of fire', { screen: .09 }, 3], ['crew', '老炮手', 'Veteran crew', { pace: .09 }, 3]]),
  path('emperors', 'pyre', 'fire', '焚世', 'World fire', '龙过之处，久久不灭', 'The fire stays long after the loong is gone', { burn: 18 },
    [['sun', '烈日', 'Burning sun', { burn: 12 }, 3], ['sky', '燎原', 'Prairie fire', { area: .08 }, 3], ['crown', '帝焰', 'Imperial flame', { damage: .09 }, 2]]),
  path('emperors', 'dread', 'dark', '帝威', 'Imperial dread', '所有人都忘了怎么还手', 'Everyone forgets how to fight back', { mark: .18, area: .1 },
    [['gaze', '凝视', 'The gaze', { mark: .09 }, 3], ['silence', '噤声', 'Silence', { jam: 1.5 }, 3], ['throne', '逼宫', 'To the throne', { core: .25 }, 3]]),
]
const byBuild = new Map<string, PathDef[]>()
for (const p of PATHS) byBuild.set(p.build, [...byBuild.get(p.build) ?? [], p])
export const pathsOf = (build: string): readonly PathDef[] => byBuild.get(build) ?? []
export const artById = new Map(PATHS.flatMap(p => p.arts.map((art): [string, { art: ArtDef; path: PathDef }] => [art.id, { art, path: p }])))

/** Price of the next rank as a share of the building's own price, and how long it takes. A skill with a single rank costs more. */
const ART_COST = [.6, .9, 1.3] as const, ART_SECONDS = [12, 17, 24] as const, SINGLE = 1.2
export const artCost = (path: PathDef, art: ArtDef, rank: number) => Math.round(buildById.get(path.build)!.cost * (art.ranks > 1 ? ART_COST[rank] : SINGLE) / 5) * 5
export const artSeconds = (art: ArtDef, rank: number) => art.ranks > 1 ? ART_SECONDS[rank] : 20
export const times = (perk: Partial<Perk>, n: number) => Object.fromEntries(Object.entries(perk).map(([key, v]) => [key, +(v * n).toFixed(4)])) as Partial<Perk>
/** Everything a building has from its direction and the ranks it has learned. */
export function perkOf(path: PathDef, ranks: Readonly<Record<string, number>>): Perk {
  const sum = noPerk()
  const add = (perk: Partial<Perk>, n: number) => { for (const [key, v] of Object.entries(perk) as [keyof Perk, number][]) sum[key] += v * n }
  add(path.perk, 1)
  for (const art of path.arts) if (ranks[art.id]) add(art.perk, ranks[art.id])
  return sum
}
/** The weapon a building shoots with once its direction and skills count. */
export function forge(weapon: Weapon, perk: Perk, path: PathDef): Weapon {
  const { slow, burn } = weapon
  return { ...weapon, damage: weapon.damage * (1 + perk.damage), raze: weapon.raze && weapon.raze * (1 + perk.raze + perk.damage), radius: weapon.radius * (1 + perk.area),
    cooldown: weapon.cooldown / (1 + perk.pace), range: weapon.range * (1 + perk.reach), jam: (weapon.jam ?? 0) + perk.jam, spread: (weapon.spread ?? 0) + perk.spread,
    slow: slow || perk.slow ? [Math.min(.85, (slow?.[0] ?? 0) + perk.slow), slow?.[1] ?? PERK.chill] : undefined,
    burn: burn || perk.burn ? [(burn?.[0] ?? 0) + perk.burn, burn?.[1] ?? PERK.ground] : undefined,
    forged: true, hush: !weapon.jam && perk.jam > 0, twin: perk.twin, chain: perk.chain, mark: perk.mark, push: perk.push, core: perk.core, screen: perk.screen, mend: perk.mend, raise: perk.raise ? [path.escort!, perk.raise] : undefined }
}
