// node --import tsx scripts/audit-dragon-claw.mjs
import { writeFileSync } from 'node:fs'
import { AIDS, BASTIONS, BUILDS, buildById, CORE_COST, CORE_HP, CORE_INCOME, LEVEL_OUTPUT, RELIEF,
  RESEARCH, RESORTS, SKILLS, UNITS, unitById, upgradeCost } from '../src/web/minigames/dragon-claw/content.ts'
import { campaignLevel, campaignInfo } from '../src/web/minigames/dragon-claw/campaign.ts'
import { BURNING, DECISIVE, PERIL, SIEGE } from '../src/web/minigames/dragon-claw/engine.ts'
import { generalFor } from '../src/web/minigames/dragon-claw/generals.ts'
import { buildField } from '../src/web/minigames/dragon-claw/maps.ts'
import { TWISTS } from '../src/web/minigames/dragon-claw/levels.ts'
import { pathsOf } from '../src/web/minigames/dragon-claw/paths.ts'

const lines = []
function table(title, note, header, rows) {
  const cells = row => '| ' + row.join(' | ') + ' |'
  lines.push('## ' + title, '', note, '', cells(header), cells(header.map(() => '---')), ...rows.map(cells), '')
}
const r = n => Math.round(n * 100) / 100
const side = id => id ? '赤城' : '龙爪'
const requirement = b => [b.core, b.after && buildById.get(b.after).name.zh, b.limit && ('限' + b.limit)].filter(Boolean).join(' + ')
const upgrade = b => LEVEL_OUTPUT.slice(1).map((_, i) => upgradeCost(b, i + 1)).join('/')
const upkeep = b => r(b.cost * .42 * 1.25 * 60 / 185 * (b.kind === 'support' ? .55 : 1))
const coord = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1])
const army = group => group.map(([id, n]) => unitById.get(id).name.zh + '×' + n).join('、')
const owner = name => BUILDS.find(b => b.research?.includes(name))
const label = b => side(b.side) + ' · ' + b.name.zh
lines.push('# 龙爪军团数值审计', '',
  '运行 node --import tsx scripts/audit-dragon-claw.mjs 从实际定义重新生成。距离单位为米，时长为战斗秒。基础数值不含科技、分支、损伤、天气与阵地加成。实战对照见同目录的逐局记录。', '',
  '建筑的磨损按当前总投入结算，表内维护按一级建筑满勤一分钟、只修复自然损耗估算。兵营与攻击建筑约 185 秒耗空，辅助建筑磨损速度为 55%。手动锤修每次最多恢复 40%，同等修复量约比自动便宜 20%。', '',
  '第 ' + SIEGE.after + ' 秒起，有至少两座兵营的阵营可以支付 ' + SIEGE.price + ' 龙晶下达一路攻坚令。准备 ' + SIEGE.prepare + ' 秒后生效 ' + SIEGE.duration + ' 秒，从下单起计冷却 ' + SIEGE.cooldown + ' 秒。同路部队移速增加 18%，常规攻击增加 25%，对建筑的常规攻击合计翻倍。自爆和远程炮击没有这个伤害加成。桥头部队的兵力权重达到 ' + SIEGE.scouts + ' 时可引导已有火力集火兵营或炮台。', '',
  '第 ' + PERIL.after + ' 秒后非核心建筑的受击倍率在 125 秒内从 1 升至 2，主场减伤在 165 秒内逐渐消退。此后受击的建筑暂停自动维修 ' + SIEGE.repairDelay + ' 秒，期间手动维修最多恢复 12%，按实际修复量扣款。', '',
  '第 ' + DECISIVE + ' 秒后所有建筑（含核心）的受击倍率再按每 30 秒增加 30 个百分点计算，与前述倍率相乘。第 ' + BURNING + ' 秒后两座核心按战线位置持续损失耐久。每局独立计时。', '')

table('兵营与补员', '首抵按最近建筑位出营后直线走 22 米估算，包含初次出兵等待。实际道路绕行和交锋另计。补齐百人按持续产量折算。括号内为一级自动维护费。',
  ['兵营','核心门槛','造价（每分维护）','耐久','每队/周期','每分钟','首抵','补齐百人','逐级升级费'],
  BUILDS.filter(b => b.kind === 'camp').map(b => [label(b), requirement(b), b.cost + '（' + upkeep(b) + '）', b.hp,
    b.squad + '/' + b.period, r(b.squad * 60 / b.period), r(b.period * .4 + 22 / unitById.get(b.unit).speed), r(100 * b.period / b.squad), upgrade(b)]))

table('兵种与克制', '伤害为单位定义值。目标倍率按轻甲、重甲、飞行、建筑列出，实际交锋还会结算 1.2 倍战斗节奏及其他加成。爆弹小鬼在接敌时自爆。',
  ['兵种','护甲','生命','伤害/秒','速度','射程','目标倍率','范围与协同','击败奖励','定位'],
  UNITS.map(u => [label(u), u.armor, u.hp, u.dps, u.speed, u.range,
    ['light','heavy','air','building'].map(key => u.vs?.[key] ?? 1).join('/'),
    [u.vs?.ranged && '对远程轻甲×' + u.vs.ranged, u.cover && '远程承伤×' + u.cover, u.splash && '范围' + u.splash, u.blast && '爆炸' + u.blast[0] + '半径' + u.blast[1],
      u.charge && u.charge.level + '级冲锋', u.heal && '治疗' + u.heal, u.aura && '鼓舞+' + u.aura * 100 + '%'].filter(Boolean).join('，') || '单体',
    u.bounty, u.tip.zh]))

table('飞龙与火力网', '首次出击需半个周期。专打兵营与专打攻击建筑的武器会在优先目标消失后转火其他设施，场上无设施时可打核心，核心仅承受一半攻城伤害。攻城飞龙可用反巢火力和拦截分支反制，空中兵种则受风弩与火弩克制。',
  ['设施','核心门槛','造价（每分维护）','耐久','优先目标','伤害/攻城','半径','射程','周期/去程','逐级升级费','附效'],
  BUILDS.filter(b => b.weapon).map(b => {
    const w = b.weapon
    return [label(b), requirement(b), b.cost + '（' + upkeep(b) + '）', b.hp, { all:'全场', camps:'兵营', units:'部队', batteries:'攻击建筑' }[w.prey],
      w.damage + '/' + (w.raze ?? 0), w.radius, w.range, w.cooldown + '/' + w.flight, upgrade(b),
      [w.slow && '减速' + w.slow.join('×'), w.burn && '灼烧' + w.burn.join('×'), w.jam && '停工' + w.jam, w.spread && '溅射' + w.spread].filter(Boolean).join('，') || '—']
  }))

table('满级分支', '兵营逐级产能为 ' + LEVEL_OUTPUT.join('、') + ' 倍，武器伤害按同级产能的 0.8 次方计算。分支费用已包含在五级升级中，后续技艺另行付费。',
  ['建筑','分支','作用','可学技艺与上限'], BUILDS.flatMap(b => pathsOf(b.id).map(p => [label(b), p.name.zh, p.tip.zh, p.arts.map(a => a.name.zh + '×' + a.ranks).join('、')])))

table('核心投资', '回本按立即升级产生的净新增基础收入计算，未计恢复耐久、科技解锁和塔防收益。救援量按三座可用兵营折算，少于三座线性减少。没有兵营时核心无法派兵。',
  ['等级','花费','耐久','收入/秒','静态回本','守塔','龙爪后勤','赤城后勤'],
  CORE_HP.map((hp, i) => [i + 1, CORE_COST[i - 1] ?? '—', hp, CORE_INCOME[i], i ? r(CORE_COST[i - 1] / (CORE_INCOME[i] - CORE_INCOME[i - 1])) : '—', BASTIONS[i], ...RELIEF.map(team => army(team[i]))]))

table('辅助建筑', '拆除研发建筑后，已完成的科技仍会生效。投入科研时兵营数量和前线补员都会受到建造位限制。',
  ['设施','核心门槛','造价（每分维护）','耐久','用途'], BUILDS.filter(b => b.research).map(b => [label(b), requirement(b), b.cost + '（' + upkeep(b) + '）', b.hp, b.tip.zh]))

table('科技路线', '核心门槛取科研建筑和项目要求中的较高值。回本仅对纯收入增幅显示，按最低可用核心等级和标准经济折算。',
  ['设施','项目','门槛','前置','费用','时长','收入回本','作用'], RESEARCH.map(p => {
    const b = owner(p.id), tier = Math.max(p.core ?? 1, b.core)
    return [label(b), p.name.zh, tier, RESEARCH.find(q => q.id === p.after)?.name.zh ?? '—', p.cost, p.seconds,
      p.mods?.income ? r(p.cost / (CORE_INCOME[tier - 1] * p.mods.income)) : '—', p.tip.zh]
  }))

table('召唤、技能与绝境', '召唤消耗战略点，普通技能完成研究后按冷却使用。绝境技能至少 180 秒后才可能启用，要求敌方至少 10 人且己方人数低于总人数的 20%，开启后保留 6 秒。',
  ['名称','价格','冷却','作用'], [...AIDS, ...SKILLS, ...RESORTS].map(a => [label(a), a.points ? a.points + ' 点' : a.cost ? a.cost + ' 龙晶' : '已研究', a.cooldown || '仅一次', a.tip.zh]))

const scenarios = Array.from({ length: 75 }, (_, i) => campaignLevel(i + 1))
table('逐关地形和目标', '里程为核心经各条路线节点到对方核心的设计折线长度。路线的实际耗时还受城墙、障碍、兵种与阵形影响。',
  ['编号','玩家','关名','地形','逐路里程','战场规则','目标','指挥官'],
  scenarios.map(s => {
    const field = buildField(s.config.map, s.config.mirror)
    const ways = field.lanes.map(lane => {
      const points = [field.cores[0], ...lane.way, field.cores[1]]
      return r(points.slice(1).reduce((d, p, i) => d + coord(points[i], p), 0))
    })
    return [s.n, side(s.side), s.name.zh, field.map.name.zh + (s.config.mirror ? '（镜像）' : ''), ways.join('/'),
      TWISTS[s.config.twist]?.name.zh ?? '标准', campaignInfo(s.n).objective.zh, s.band === 'lesson' ? '—' : generalFor(s).name.zh]
  }))

const describe = s => [s.gold, s.eco, s.slots, s.points, s.core ?? 1].join('/')
const ready = s => s.prebuilt?.map(p => buildById.get(p.build).name.zh + '×' + (p.level ?? 1)).join('、') || '—'
table('逐关投入与研发空间', '投入依次为初始龙晶、经济系数、建筑位、战略点和核心等级。预置设施名称后的数字为等级。右栏列出玩家当关可建的科研机构，具体项目见上表。',
  ['编号','玩家投入','敌方投入','玩家预置','敌方预置','科研机构'],
  scenarios.map(s => {
    const ours = s.config.sides[s.side], theirs = s.config.sides[1 - s.side]
    return [s.n, describe(ours), describe(theirs), ready(ours), ready(theirs),
      ours.builds.map(id => buildById.get(id)).filter(b => b.research).map(b => b.name.zh).join('、') || '—']
  }))

writeFileSync(new URL('../games/dragon-claw/balance/audit.md', import.meta.url), lines.join('\n'))
console.log('Audited', scenarios.length, 'fields,', UNITS.length, 'units,', BUILDS.length, 'facilities,', RESEARCH.length, 'research projects')
