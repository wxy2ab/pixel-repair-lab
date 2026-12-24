import { AIDS, BASTION, BASTION_WEAPON, BUILDS, CORE_HP, CORE_INCOME, RESEARCH, RESORTS, SKILLS, UNITS, buildById, researchById, unitById } from '../../src/web/minigames/dragon-claw/content'
import { GENERALS, type General } from '../../src/web/minigames/dragon-claw/generals'
import { AID_GLYPH, RESORT_GLYPH, SKILL_GLYPH, type GlyphName } from '../../src/web/minigames/dragon-claw/glyphs'
import type { BuildDef, Side, Text, UnitDef, Weapon } from '../../src/web/minigames/dragon-claw/types'

const t = (zh:string,en:string):Text=>({zh,en})
export const sections = {
  unit:t('兵种','Troops'), dragon:t('飞龙','Dragons'), build:t('建筑','Buildings'),
  tech:t('科技','Research'), order:t('军令','Orders'), general:t('指挥官','Commanders'),
}
export type Group = keyof typeof sections
export interface Entry {
  id:string; group:Group; side:Side; name:Text; role:Text; counter:Text; icon:GlyphName
  model:string; facts:Text[]; source?:BuildDef; general?:General
}
const army = (side:Side) => side ? t('赤城守军','Red City') : t('龙爪军团','Claw Legion')
const cost = (n:number)=>t(n+' 龙晶', n+' crystals')
const seconds = (n:number)=>t(n+' 秒',n+' s')
const health = (n:number)=>t('耐久 '+n,'HP '+n)
const tier = (n:number)=>t('核心 '+n+' 级','Core Lv. '+n)
const range = (n:number)=>t('射程 '+n+' 米', 'Range '+n+' m')
const vs = { light:t('轻甲','Light'), ranged:t('远程轻甲','Ranged light'), heavy:t('重甲','Heavy'), air:t('飞行','Air'), building:t('建筑','Structure') }
const prey = {
  units:t('目标 · 兵团','Targets troops'), camps:t('目标 · 兵营','Targets camps'), batteries:t('目标 · 攻击建筑','Targets batteries'),
  field:t('除核心外的目标','All except cores'), all:t('所有目标','All targets'),
}
function firing(w:Weapon):Text[] {
  return [prey[w.prey], t('伤害 '+w.damage,'Damage '+w.damage), ...(w.raze ? [t('破城 '+w.raze,'Siege '+w.raze)] : []),
    range(w.range), t('半径 '+w.radius+' 米','Radius '+w.radius+' m'), t('间隔 '+w.cooldown+' 秒','Cycle '+w.cooldown+' s'), t('落点 '+w.flight+' 秒','Impact '+w.flight+' s')]
}
function counter(u:UnitDef) {
  if (u.id === 'wolf') return t('赤盾卫在前挡住冲锋，后方用焰喉炮台或爆弹坊覆盖密集骑队。也可封营切断后续骑兵。','Screen archers with wardens. Cover the choke with a Flamethroat tower or bomb imps, or sabotage the next wave of riders.')
  if (u.armor === 'air') return t('补充弩手，研发防空科技。城墙挡不住飞行部队。','Train archers and research anti-air. Walls cannot stop fliers.')
  if (u.heal || u.aura) return t('用范围火力覆盖整队，再让快骑穿过掩护。','Cover the group with area damage and send fast riders through the screen.')
  if (u.suicide) return t('让远程部队在它撞进密集步兵前处理掉它。','Use ranged fire before it reaches a cluster of infantry.')
  if (u.armor === 'heavy') return t('研究破甲，让弩手在前排掩护下集火。','Research armor piercing and screen your archers with infantry.')
  if (u.range > 3) return t('让骑兵缩短接战距离，或用龙息打击密集后排。','Close the distance with riders or strike the back line with dragon breath.')
  if (u.cover) return t('护甲能挡远程攻击，改用重甲近战和范围火力。','Cover blunts arrows. Switch to heavy melee and area damage.')
  return t('让重甲守在狭窄路口，弩手在后方支援。','Hold a choke with heavy troops and keep archers behind.')
}
const battery = t('先攻击龙巢或炮台。用雷霆巨弩或陨星炮压制，迫使对方不断维修。','Use thunder ballistas or meteor cannons against nests and batteries to tie up funds in repairs.')
const economy = t('研究会占用龙晶和建筑位。趁对方投资研究，集中兵力夺桥。','Research ties up crystals and sites. Seize the bridges while the opponent invests.')
const siege = t('集中兵力突破一线。只靠远程防御很难守住被持续围攻的核心。','Break through on one lane. A core under constant siege needs more than ranged defenses.')
const sectionEntries:Entry[] = []
for (const u of UNITS) {
  const source = BUILDS.find(d=>d.unit === u.id)!
  sectionEntries.push({id:'unit:'+u.id,group:'unit',side:u.side,name:u.name,role:u.tip,counter:counter(u),model:u.id,source,icon:'swords',
    facts:[source.name,vs[u.armor],health(u.hp), t('每秒伤害 '+u.dps,'DPS '+u.dps),range(u.range),t('移速 '+u.speed,'Speed '+u.speed),
      ...Object.entries(u.vs ?? {}).map(([key,n])=>{ const name=vs[key as keyof typeof vs]; return t(name.zh+' ×'+n,name.en+' ×'+n) }),
      ...(u.charge ? [t(u.charge.level+' 级冲锋','Charge at Lv. '+u.charge.level)] : [])]})
}
for (const side of [0,1] as const) {
  const title = army(side)
  sectionEntries.push({id:'build:core'+side,group:'build',side,name:t(title.zh+'核心',title.en+' core'),icon:'crystal',
    role:t('核心持续生产龙晶，升级扩大收入并带来护核塔。绝境时可在援兵与自守之间切换。','Generates crystals. Upgrades improve income and add spires. In a crisis choose relief or a last stand.'),
    model:'core'+side,counter:siege,facts:CORE_HP.map((hp,i)=>t('Lv.'+(i+1)+' · '+hp+' 耐久 · +'+CORE_INCOME[i]+'/秒','Lv.'+(i+1)+' · '+hp+' HP · +'+CORE_INCOME[i]+'/s'))})
  sectionEntries.push({id:'build:bastion'+side,group:'build',side,name:BASTION.name[side],role:BASTION.tip,model:'bastion'+side,
    counter:battery,icon:'tower',facts:[health(BASTION.hp),...firing(BASTION_WEAPON[side]),t(BASTION.again+' 秒重建','Rebuilds in '+BASTION.again+' s')]})
}
for (const def of BUILDS) {
  const dragon = def.weapon && !['bolt','meteor','flame'].includes(def.weapon.look)
  const unit = def.unit && unitById.get(def.unit), parent = def.after && buildById.get(def.after)
  const requires = parent ? [t('前置 · '+parent.name.zh,'Requires '+parent.name.en)] : []
  const facts = [cost(def.cost),tier(def.core),health(def.hp),...requires]
  if (unit) facts.push(t('每 '+def.period+' 秒派 '+def.squad+' 名','Sends '+def.squad+' every '+def.period+' s'))
  if (def.weapon) facts.push(...firing(def.weapon))
  if (def.research) facts.push(t(def.research.length+' 项研发',def.research.length+' projects'))
  sectionEntries.push({id:'build:'+def.id,group:dragon?'dragon':'build',side:def.side,name:def.name,role:def.tip,source:def,model:def.id,
    counter:unit ? counter(unit) : def.weapon ? battery : economy,icon:dragon?'dragon':unit?'tent':def.weapon?'tower':'flask',facts})
}
for (const tech of RESEARCH) {
  const hall=BUILDS.find(d=>d.research?.includes(tech.id))!, parent=tech.after && researchById.get(tech.after)
  sectionEntries.push({id:'tech:'+tech.id,group:'tech',side:hall.side,name:tech.name,role:tech.tip,model:hall.id,counter:economy,icon:'flask',
    facts:[hall.name,cost(tech.cost),seconds(tech.seconds),tier(tech.core ?? hall.core),...(parent ? [t('前置 · '+parent.name.zh,'Requires '+parent.name.en)] : [])]})
}
for (const skill of [...AIDS,...SKILLS,...RESORTS]) {
  const {id, side, name, tip, cooldown} = skill
  const aid = 'points' in skill, crisis = 'cost' in skill
  const facts = [cooldown ? t('冷却 '+cooldown+' 秒', 'Cooldown '+cooldown+' s') : t('限一次','Once per battle')]
  if (aid) facts.push(t(skill.points+' 战略点',skill.points+' strategy points'))
  else if (crisis) facts.push(cost(skill.cost), t('绝境专用','Last resort'))
  else facts.push(t('需祭坛研究','Requires altar research'))
  const icon = aid ? AID_GLYPH[skill.effect] : crisis ? RESORT_GLYPH[skill.effect] : SKILL_GLYPH[id]
  const model = aid && skill.unit ? skill.unit : aid && skill.effect === 'strike' ? side ? 'emperors' : 'loongs' : aid || crisis ? 'core'+side : side?'pyre':'altar'
  const advice = crisis ? t('保留战略点。反击发动后仍需兵营补员，可趁机压制生产。','Save strategy points to disrupt enemy camps as they try to reinforce after the rally.')
    : aid ? t('战略点有限。先保留防线和维修预算，等对手花掉点数后再反推。','Strategy points are finite. Keep repair funds and counterpush after the enemy spends them.')
    : t('观察技能军报，在对方冷却时集中投入下一轮攻势。','Watch dispatches and push when the skill is on cooldown.')
  sectionEntries.push({id:'order:'+id,group:'order',side,name,role:tip,model,counter:advice,icon,facts})
}
for (const general of GENERALS) {
  sectionEntries.push({id:'general:'+general.id,group:'general',side:general.side,name:general.name,role:general.personality,model:'',general,
    counter:general.counter,icon:'flag',facts:[general.title]})
}
export const ROSTER:readonly Entry[]=sectionEntries
