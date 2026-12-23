import { BOSSES, bossPlanFor, FINAL_BOSSES } from './bosses'
import { bossProfile } from './bossDuels'
import { chapterIndex } from './chapters'
import { ENEMIES } from './enemies'
import { enemyIntel } from './enemyTactics'
import { waveCount } from './levels'
import { tx, type EnemyDef, type Text } from './types'

export const ranks = {
  mini: tx('小首领', 'Mini-boss'), big: tx('大首领', 'Major boss'),
  final: tx('关底首领', 'Level boss'), chapter: tx('章末首领', 'Chapter boss'),
}
export type BossRank = keyof typeof ranks
export interface BossEntry {
  kind: string
  chapter: number
  level: number
  wave: number
  rank: BossRank
}

// Give each entry a guaranteed sighting, independent of optional reinforcements or difficulty.
// These locations are hints only. Browsing the list never records an encounter.
function catalog() {
  const entries = new Map<string, BossEntry>()
  for (let level = 1; level <= FINAL_BOSSES.length; level++) {
    const plan = bossPlanFor(level), last = waveCount(level)
    const add = (kind: string, wave: number, rank: BossRank) => {
      if (!entries.has(kind)) entries.set(kind, {kind, chapter:chapterIndex(level)+1, level, wave, rank})
    }
    if (last > 5) add(plan.minis[0], 5, 'mini')
    if (last > 10) add(plan.bigs[0], 10, 'big')
    add(plan.final, last, bossProfile(plan.final)!.chapter ? 'chapter' : 'final')
  }
  return [...entries.values()]
}

export const BOSS_ENTRIES = catalog()

export function matchesBoss(entry: BossEntry, seen: boolean, search: string) {
  const query = search.trim().toLowerCase()
  if (!query) return true
  if (/^\d+$/.test(query)) return entry.level === Number(query)
  if (!seen) return false
  const p = bossProfile(entry.kind)!
  return [BOSSES[entry.kind].name,p.form,p.first.name,p.second.name,p.siege?.name].some(
    t => t && (t.zh.includes(query) || t.en.toLowerCase().includes(query)))
}

const pct = (n: number) => Math.round(100*n)+'%'
const shieldNames = {
  all: tx('所有','all'), magic: tx('魔法','magic'), physical: tx('物理','physical'), true: tx('真实','true'),
}

/** Additional powers still active under the duel rules, beyond the two phase skills and siege. */
export function bossTraits(d: EnemyDef, level: number) {
  const tips: Text[] = []
  if (d.flying) tips.push(tx('飞行单位会越过地面守军。提前部署能对空的箭塔。','Flies over defenders. Cover its route with archers.'))
  if (d.ranged) tips.push(tx('会远射前方的守军。让耐打的士兵站在英雄前面。','Shoots defenders ahead. Put a sturdy soldier in front of your hero.'))
  if (d.regen) tips.push(tx('持续回血。让灼烧或中毒一直生效，压制再生。','Regenerates health. Maintain burn or poison to stop regeneration.'))
  if (d.selfHeal) tips.push(tx(`低血量时停下疗伤，首次最多回复 ${pct(d.selfHeal.pct)} 生命。趁它停步集中火力。`,
    `Stops to heal when hurt, restoring up to ${pct(d.selfHeal.pct)} HP the first time. Focus fire while it stands still.`))
  if (d.shield) {
    const type = shieldNames[d.shield.type]
    tips.push(tx(`护盾持续 ${d.shield.dur.toFixed(1)} 秒，抵消 75% 的${type.zh}伤害。等护盾消失再用大招。`,
      `Blocks 75% of ${type.en} damage for ${d.shield.dur.toFixed(1)}s. Save your strongest hit until it fades.`))
  }
  if (d.rage) tips.push(tx(`生命低于 ${pct(d.rage.at)} 时狂暴，移速和伤害提高 ${pct(d.rage.mul-1)}。提前在后方设防。`,
    `Below ${pct(d.rage.at)} HP, speed and damage rise by ${pct(d.rage.mul-1)}. Set a second line before then.`))
  if (d.revive) tips.push(tx(`首次倒下会以 ${pct(d.revive.hp)} 生命复活。留一轮技能收尾。`,
    `Revives once with ${pct(d.revive.hp)} HP. Keep a burst in reserve.`))
  if (d.guard) tips.push(tx(`附近友军减伤 ${pct(d.guard.reduce)}。先集火首领。`,`Nearby allies take ${pct(d.guard.reduce)} less damage. Target the boss first.`))
  if (d.heal) tips.push(tx('会治疗附近伤兵。集中消灭一批，再切换目标。','Heals wounded allies nearby. Finish one group before switching targets.'))
  if (d.haste) tips.push(tx('能让周围敌军加速。在队伍前方布置减速。','Speeds up its allies. Slow the pack further down the road.'))
  if (d.fortify) tips.push(tx(`周围敌军在 ${d.fortify.dur} 秒内减伤 ${pct(d.fortify.reduce)}。增益消退后再清场。`,
    `Allies take ${pct(d.fortify.reduce)} less damage for ${d.fortify.dur}s. Clear the crowd after the buff expires.`))
  for (const [action, ability] of [
    [tx('沿路召唤','Summons'),d.summon], [tx('向前投掷','Throws ahead'),d.hurl],
    [tx('在前方空降','Drops ahead'),d.drop], [tx('倒下时分裂出','Splits on death into'),d.spawnOnDeath],
  ] as const) {
    if (!ability) continue
    const name = ENEMIES[ability.kind].name
    tips.push(tx(`${action.zh}${name.zh} × ${ability.count}，在后路留好拦截兵力。`,
      `${action.en} ${ability.count} × ${name.en}. Keep defenders further down the road.`))
  }
  for (const skill of enemyIntel(d.id,level)) {
    const hint = skill.kind === 'warcry' && d.boss! > 1
      ? tx('蓄力时单次打掉最大生命的 12% 即可打断。','Deal 12% of max HP in one hit during the windup to interrupt.')
      : skill.counter
    tips.push(tx(skill.detail.zh + hint.zh, skill.detail.en + ' ' + hint.en))
  }
  return tips
}
