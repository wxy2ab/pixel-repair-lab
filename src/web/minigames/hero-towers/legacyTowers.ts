import { tx, type TowerKind, type TowerStats, type SpecDef, type SkillDef, type Text, type TowerDef } from './types'

// Checkpoints store commands, so battles saved before rules 3 need their original
// numbers and procs until the round ends. No new game uses these callbacks.
export function restoreTowerBase(s: TowerStats, kind: TowerKind, level: number) {
  if (kind === 'mage') { s.targetsCount = 1; delete s.secondaryMul }
  if (kind === 'rocket') { s.airMul = 1; s.splash = [1.3, 1.4, 1.5, 1.6][Math.min(4, Math.max(1, level)) - 1] }
  if (kind === 'lightning') s.chainFalloff = .8
}

const at = (a: number[], rank: number) => a[Math.min(a.length, rank) - 1]
const soldier = (s: TowerStats) => s.soldiers!
const pct = (v: number) => Math.round(v * 100) + '%'
const plus = (v: number) => (Math.round(v * 10) / 10).toString()

type OldSkill = Pick<SkillDef, 'apply' | 'desc' | 'name'>
function original(zh: string, en: string, desc: (r: number) => [string, string], apply: SkillDef['apply']): OldSkill {
  return { name: tx(zh, en), desc: r => tx(...desc(r)), apply }
}

const previousSkills: Partial<Record<string, OldSkill>> = {
  piercing: original('穿甲箭', 'Piercing Arrows', r => [`无视 ${pct(at([.25, .4, .55], r))} 护甲，并削减目标护甲`, `Ignores ${pct(at([.25, .4, .55], r))} armor and shreds it`],
    (s, r) => { s.armorPen = at([.25, .4, .55], r); s.shred = { armor: at([.1, .15, .2], r), t: 4 } }),
  multishot: original('多重射击', 'Multishot', r => [`同时射击 ${1 + r} 个目标`, `Shoots ${1 + r} targets at once`],
    (s, r) => { s.targetsCount = 1 + r }),
  arrowstorm: original('箭雨', 'Arrow Storm', r => [`每 ${at([10, 9, 8], r)} 秒向敌群降下箭雨，造成 ${at([45, 80, 120], r)} 物理伤害`, `Every ${at([10, 9, 8], r)}s rains ${at([45, 80, 120], r)} physical damage on a crowd`],
    (s, r) => { s.actives.push({ kind: 'rain', cd: at([10, 9, 8], r), dmg: at([45, 80, 120], r), type: 'physical', r: 2.6, air: true, fx: 'arrows' }) }),
  plague: original('瘟疫云', 'Plague Cloud', r => [`每 ${at([12, 11, 10], r)} 秒在目标处留下毒云，每秒 ${at([16, 26, 38], r)} 真实伤害并减速`, `Every ${at([12, 11, 10], r)}s leaves a cloud dealing ${at([16, 26, 38], r)} true damage per second and slowing`],
    (s, r) => { s.actives.push({ kind: 'zone', cd: at([12, 11, 10], r), r: 2.2, dur: 3.5, dps: at([16, 26, 38], r), type: 'true', slow: .25, fx: 'poison' }) }),
  toxicburst: original('毒爆', 'Toxic Burst', r => [`敌人被击杀时爆出毒雾，周围敌人受到 ${at([30, 50, 75], r)} 伤害`, `Slain enemies burst, dealing ${at([30, 50, 75], r)} damage around them`],
    (s, r) => { s.explodeOnKill = { dmg: at([30, 50, 75], r), r: 1.6 } }),
  timewarp: original('时光倒流', 'Time Warp', r => [`每 ${at([14, 12, 10], r)} 秒把 ${at([3, 4, 5], r)} 个非首领敌人送回 ${at([6, 8, 10], r)} 米`, `Every ${at([14, 12, 10], r)}s sends ${at([3, 4, 5], r)} non-bosses back ${at([6, 8, 10], r)} m`],
    (s, r) => { s.actives.push({ kind: 'teleport', cd: at([14, 12, 10], r), count: at([3, 4, 5], r), dist: at([6, 8, 10], r), fx: 'portal' }) }),
  drain: original('汲魂暗球', 'Soul Orb', r => [`每 ${at([10, 9, 8], r)} 秒发射暗球，在 ${at([3, 4, 5], r)} 个敌人间弹射，各造成 ${at([60, 95, 135], r)} 魔法伤害`, `Every ${at([10, 9, 8], r)}s an orb bounces through ${at([3, 4, 5], r)} enemies for ${at([60, 95, 135], r)} magic each`],
    (s, r) => { s.actives.push({ kind: 'chainOrb', cd: at([10, 9, 8], r), chains: at([3, 4, 5], r), dmg: at([60, 95, 135], r), type: 'magic' }) }),
  missiles: original('奥术飞弹', 'Arcane Missiles', r => [`每 ${at([9, 8, 7], r)} 秒射出 ${at([3, 4, 5], r)} 枚飞弹，每枚 ${at([45, 65, 90], r)} 魔法伤害`, `Every ${at([9, 8, 7], r)}s fires ${at([3, 4, 5], r)} missiles of ${at([45, 65, 90], r)} magic damage`],
    (s, r) => { s.actives.push({ kind: 'multiStrike', cd: at([9, 8, 7], r), count: at([3, 4, 5], r), dmg: at([45, 65, 90], r), type: 'magic', fx: 'arcane' }) }),
  cleave: original('横扫', 'Cleave', r => [`攻击波及周围敌人，造成 ${at([40, 60, 80], r)}% 伤害`, `Attacks splash nearby enemies for ${at([40, 60, 80], r)}%`],
    (s, r) => { soldier(s).cleave = { r: 1.4, frac: at([.4, .6, .8], r) } }),
  trample: original('践踏冲锋', 'Trample', r => [`冲锋贯穿路线，波及 ${at([2, 3, 4], r)} 米内敌人`, `Charges trample foes within ${at([2, 3, 4], r)} m`],
    (s, r) => { soldier(s).charge!.line = at([2, 3, 4], r) }),
  moonarc: original('月轮斩', 'Moon Arc', r => [`近战攻击波及身边敌人，造成 ${pct(at([.3, .45, .6], r))} 伤害`, `Melee strikes sweep nearby foes for ${pct(at([.3, .45, .6], r))} damage`],
    (s, r) => { soldier(s).cleave = { r: 1.2, frac: at([.3, .45, .6], r) } }),
  wildfire: original('野火', 'Wildfire', r => [`燃烧的敌人死亡时爆炸，造成 ${at([40, 70, 110], r)} 伤害`, `Burning foes explode on death for ${at([40, 70, 110], r)} damage`],
    (s, r) => { s.explodeOnKill = { dmg: at([40, 70, 110], r), r: 1.6 } }),
  flak: original('高爆破片', 'Flak Burst', r => [`爆炸范围 +${at([30, 50, 70], r)}%，削减 ${at([15, 25, 35], r)}% 护甲`, `Blast radius +${at([30, 50, 70], r)}% and shreds ${at([15, 25, 35], r)}% armor`],
    (s, r) => { s.splash *= 1 + at([.3, .5, .7], r); s.shred = { armor: at([.15, .25, .35], r), t: 4 } }),
  clusterpods: original('子母火箭', 'Cluster Pods', r => [`火箭炸开时再散出 ${at([2, 3, 4], r)} 枚小火箭`, `Rockets scatter ${at([2, 3, 4], r)} mini rockets when they burst`],
    (s, r) => { s.bomblets = { count: at([2, 3, 4], r), frac: .35, r: 1.1 } }),
  entangle: original('缠绕藤蔓', 'Entangle', r => [`每 ${at([10, 9, 8], r)} 秒定身一片地面敌人 ${at([2, 2.5, 3], r)} 秒`, `Every ${at([10, 9, 8], r)}s roots a group of ground enemies for ${at([2, 2.5, 3], r)}s`],
    (s, r) => { s.actives.push({ kind: 'nova', cd: at([10, 9, 8], r), r: 2.8, dmg: 20 * r, type: 'magic', root: at([2, 2.5, 3], r), fx: 'roots' }) }),
  briar: original('荆棘之地', 'Briar Patch', r => [`被定身的敌人每秒受到 ${at([16, 26, 38], r)} 真实伤害`, `Rooted enemies take ${at([16, 26, 38], r)} true damage per second`],
    (s, r) => { s.poison = { dps: 10 + at([16, 26, 38], r), t: 2 } }),
  thornburst: original('荆棘爆裂', 'Thorn Burst', r => [`被束缚的敌人死亡时炸开荆棘，周围敌人受到 ${at([35, 60, 90], r)} 伤害`, `Bound foes burst into thorns when slain, dealing ${at([35, 60, 90], r)} around them`],
    (s, r) => { s.explodeOnKill = { dmg: at([35, 60, 90], r), r: 1.6 } }),
  gravcrush: original('重力碾压', 'Gravity Crush', r => [`3 格内的敌人每秒受到 ${at([10, 17, 26], r)} 魔法伤害`, `Enemies within 3 tiles take ${at([10, 17, 26], r)} magic damage per second`],
    (s, r) => { s.auraDps = { dps: at([10, 17, 26], r), type: 'magic', r: 3 } }),
  singularity: original('奇点', 'Singularity', r => [`每 ${at([14, 12, 10], r)} 秒制造引力奇点，吸住敌人并每秒造成 ${at([22, 36, 52], r)} 魔法伤害`, `Every ${at([14, 12, 10], r)}s a singularity pulls enemies in for ${at([22, 36, 52], r)} magic per second`],
    (s, r) => { s.actives.push({ kind: 'zone', cd: at([14, 12, 10], r), r: 2.6, dur: 3, dps: at([22, 36, 52], r), type: 'magic', slow: .2, pull: 2.2, fx: 'darkblast' }) }),
  conduct: original('导电', 'Conduction', r => [`弹射伤害保留 ${at([90, 95, 100], r)}%`, `Jumps keep ${at([90, 95, 100], r)}% damage`],
    (s, r) => { s.chainFalloff = at([.9, .95, 1], r) }),
  staticfield: original('静电场', 'Static Field', r => [`塔周围 3 米内敌人每秒受到 ${at([14, 24, 36], r)} 魔法伤害`, `Enemies within 3 m take ${at([14, 24, 36], r)} magic per second`],
    (s, r) => { s.auraDps = { dps: at([14, 24, 36], r), type: 'magic', r: 3.2 } }),
  thunderclap: original('雷鸣', 'Thunderclap', r => [`每 ${at([11, 10, 9], r)} 秒震击地面敌群，${at([60, 95, 140], r)} 魔法伤害并击晕 ${at([.6, .8, 1], r)} 秒`, `Every ${at([11, 10, 9], r)}s blasts a ground crowd for ${at([60, 95, 140], r)} magic damage and stuns for ${at([.6, .8, 1], r)}s`],
    (s, r) => { s.actives.push({ kind: 'nova', cd: at([11, 10, 9], r), r: 2.4, dmg: at([60, 95, 140], r), type: 'magic', stun: at([.6, .8, 1], r), fx: 'lightning' }) }),
  cyclone: original('气旋', 'Cyclone', r => [`弹射再 +${r}，伤害不再衰减`, `${r} more jumps without falloff`],
    (s, r) => { s.chains = 4 + r; s.chainFalloff = 1 }),
  firestorm: original('火焰风暴', 'Firestorm', r => [`每 ${at([10, 9, 8], r)} 秒降下 ${at([150, 240, 340], r)} 伤害的火雨`, `Every ${at([10, 9, 8], r)}s rains fire for ${at([150, 240, 340], r)}`],
    (s, r) => { s.actives.push({ kind: 'rain', cd: at([10, 9, 8], r), dmg: at([150, 240, 340], r), type: 'magic', r: 2.6, burn: 15, air: true, fx: 'meteor' }) }),
  blizzard: original('暴风雪', 'Blizzard', r => [`每 ${at([12, 10, 8], r)} 秒召唤暴风雪，每秒 ${at([26, 42, 62], r)} 伤害并大幅减速`, `Every ${at([12, 10, 8], r)}s a blizzard deals ${at([26, 42, 62], r)} per second and slows hard`],
    (s, r) => { s.actives.push({ kind: 'zone', cd: at([12, 10, 8], r), r: 3, dur: 4, dps: at([26, 42, 62], r), type: 'magic', slow: .3, fx: 'frostnova' }) }),
  earthspike: original('地刺', 'Earth Spikes', r => [`每 ${at([9, 8, 7], r)} 秒沿路刺出地刺，造成 ${at([160, 260, 380], r)} 物理伤害并击晕`, `Every ${at([9, 8, 7], r)}s spikes erupt along the road for ${at([160, 260, 380], r)} and stun`],
    (s, r) => { s.actives.push({ kind: 'line', cd: at([9, 8, 7], r), len: 7, dmg: at([160, 260, 380], r), type: 'physical', stun: .8, fx: 'earthspike' }) }),
  voidrift: original('虚空裂隙', 'Void Rift', r => [`每 ${at([14, 12, 10], r)} 秒撕开裂隙，吸住敌人并每秒造成 ${at([40, 65, 95], r)} 真实伤害`, `Every ${at([14, 12, 10], r)}s a rift pulls foes in for ${at([40, 65, 95], r)} true damage per second`],
    (s, r) => { s.actives.push({ kind: 'zone', cd: at([14, 12, 10], r), r: 2.4, dur: 3, dps: at([40, 65, 95], r), type: 'true', slow: .3, pull: 2.4, fx: 'darkblast' }) }),
  heatwave: original('热浪', 'Heat Wave', r => [`火焰波及范围 +${plus(at([.3, .55, .8], r))}`, `Fire spreads ${plus(at([.3, .55, .8], r))} wider`],
    (s, r) => { s.splash += at([.3, .55, .8], r) }),
  icelance: original('冰枪', 'Ice Lance', r => [`每 ${at([10, 9, 8], r)} 秒沿道路刺出冰枪，${at([55, 85, 120], r)} 魔法伤害并击晕 ${at([.3, .4, .5], r)} 秒`, `Every ${at([10, 9, 8], r)}s a lance of ice runs down the road for ${at([55, 85, 120], r)} magic damage and a ${at([.3, .4, .5], r)}s stun`],
    (s, r) => { s.actives.push({ kind: 'line', cd: at([10, 9, 8], r), len: 5, dmg: at([55, 85, 120], r), type: 'magic', stun: at([.3, .4, .5], r), fx: 'frostnova' }) }),
  seismicslam: original('震地', 'Seismic Slam', r => [`每 ${at([11, 10, 9], r)} 秒重击地面敌群，${at([50, 80, 115], r)} 物理伤害并击晕 ${at([.5, .7, .9], r)} 秒`, `Every ${at([11, 10, 9], r)}s slams a ground crowd for ${at([50, 80, 115], r)} physical damage and a ${at([.5, .7, .9], r)}s stun`],
    (s, r) => { s.actives.push({ kind: 'nova', cd: at([11, 10, 9], r), r: 2.2, dmg: at([50, 80, 115], r), type: 'physical', stun: at([.5, .7, .9], r), fx: 'quake' }) }),
  thunderstorm: original('雷暴', 'Thunderstorm', r => [`每 ${at([12, 10, 8], r)} 秒落下 ${at([5, 7, 9], r)} 道雷，各造成 ${at([70, 110, 160], r)} 魔法伤害`, `Every ${at([12, 10, 8], r)}s calls ${at([5, 7, 9], r)} bolts of ${at([70, 110, 160], r)} magic`],
    (s, r) => { s.actives.push({ kind: 'multiStrike', cd: at([12, 10, 8], r), count: at([5, 7, 9], r), dmg: at([70, 110, 160], r), type: 'magic', fx: 'lightning' }) }),
  carpet: original('地毯轰炸', 'Carpet Bombing', r => [`每 ${at([12, 10, 8], r)} 秒，每只气球沿着敌人的路线投下 ${at([4, 5, 6], r)} 枚炸弹`, `Every ${at([12, 10, 8], r)}s each balloon drops ${at([4, 5, 6], r)} bombs along the enemy route`],
    (s, r) => { if (s.balloons) s.balloons.carpet = { cd: at([12, 10, 8], r), count: at([4, 5, 6], r) } }),
  biggerbombs: original('加大药量', 'Bigger Bombs', r => [`炸弹爆炸范围 +${plus(at([.3, .6, .9], r))}`, `Bomb radius +${plus(at([.3, .6, .9], r))}`],
    (s, r) => { s.splash += at([.3, .6, .9], r) }),
  volleyfire: original('连珠箭', 'Volley Fire', r => [`每次同时射 ${1 + r} 个目标`, `Looses at ${1 + r} foes at once`],
    (s, r) => { s.runners!.volley = 1 + r }),
}

const originalSpecs: Partial<Record<string, Text>> = {
  'doomsday': tx('伤害 +30%，每 30 秒发射一次全屏火箭，命中地图上的全部敌人。', 'Damage +30%. Every 30s a map-wide salvo hits every enemy on the map.'),
  'seeker': tx('对空伤害 ×2，射程 +2。', 'Double damage against flyers and range +2.'),
  'balloon/storm': tx('炸弹改为魔法雷击，并向附近敌人弹跳 2 次。', 'Bombs turn into magic thunderbolts that jump to 2 nearby foes.'),
  'sniper': tx('伤害 +80%，射程 +3，对首领 +50%。', 'Damage +80%, range +3 and 50% more against bosses.'),
  'pyro': tx('火球爆炸，灼烧每秒 15。', 'Fireballs splash and burn for 15 per second.'),
  'tempest': tx('风暴闪电弹射 4 次。', 'Storm bolts chain four times.'),
  'steppe': tx('同时多 2 名骑手，出兵快 25%。', 'Two more riders out at once, sent 25% faster.'),
}

const rocketText: Partial<Record<string, SkillDef['desc']>> = {
  salvo: r => tx(`全屏火箭每 ${at([26, 22, 18], r)} 秒一次，每发 ${at([200, 320, 480], r)} 伤害`, `The map-wide salvo fires every ${at([26, 22, 18], r)}s for ${at([200, 320, 480], r)} damage each`),
  concussion: r => tx(`全屏火箭击晕 ${at([.6, .9, 1.2], r)} 秒，并点燃每秒 ${at([10, 18, 28], r)} 魔法伤害`, `The salvo stuns for ${at([.6, .9, 1.2], r)}s and burns for ${at([10, 18, 28], r)} magic per second`),
  thermite: r => tx(`爆炸点燃敌人，每秒 ${at([10, 16, 24], r)} 魔法伤害`, `Blasts burn for ${at([10, 16, 24], r)} magic per second`),
}

// The game and upgrade panel read the same versions, including the old skill names.
const originalCatalog = new WeakMap<TowerDef, SpecDef[]>()
export function towerSpecs(def: TowerDef, classic: boolean) {
  if (!classic) return def.specs
  const cached = originalCatalog.get(def)
  if (cached) return cached
  const result = def.specs.map(spec => ({
    ...spec,
    desc: originalSpecs[def.kind + '/' + spec.id] ?? originalSpecs[spec.id] ?? spec.desc,
    skills: spec.skills.map(skill => {
      const desc = def.kind === 'rocket' && rocketText[skill.id]
      return desc ? { ...skill, desc } : { ...skill, ...previousSkills[skill.id] }
    }),
  }))
  originalCatalog.set(def, result)
  return result
}
