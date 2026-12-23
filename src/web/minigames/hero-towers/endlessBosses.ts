import { BOSSES, FINAL_BOSSES } from './bosses'
import type { BossSkill } from './bossDuels'
import { seeded } from './geo'
import { tx, type Text, type WaveDef } from './types'

export const CHAPTER_INTERVAL = 25
export const FINISHER_HP = .25
export const minis = Object.keys(BOSSES).filter(k => BOSSES[k].boss === 1)
export const greats = Object.keys(BOSSES).filter(k => BOSSES[k].boss === 2)
const lords = FINAL_BOSSES.filter(k => BOSSES[k].chapterModels)

interface Member {
  kind: string
  role: 'leader' | 'shield' | 'herald'
  path: number
  skill: BossSkill
  hp: number
  bounty: number
  lateral: number
}

export interface EndlessEncounter {
  name: Text
  detail: Text
  counter: Text
  members: Member[]
  finisher?: BossSkill
}

/** Only mutable combat state lives here. The preview and member definitions stay immutable. */
export interface BossBond {
  wave: number
  encounter: EndlessEncounter
  member: Member
  usedPhase?: 1 | 2
  finisherUsed?: boolean
}

const shield: BossSkill = {
  name:tx('同袍铁壁','Shield Oath'), art:'ward', windup:2.7,
  detail:tx('为主将和圈内至多 6 名士兵减伤 34%，持续 4 秒。','Grants the leader and up to 6 soldiers in the ring 34% damage reduction for 4s.'),
  counter:tx('打断盾卫，或在护盾生效时转火盾卫。','Break the guard’s cast or focus the guard while the ward holds.'),
}
const herald: BossSkill = {
  name:tx('进军号角','Marching Horn'), art:'haste', windup:2.7,
  detail:tx('号令主将和圈内至多 6 名士兵解除减速，提速 36% 持续 4 秒。','Cleanses slows on the leader and up to 6 soldiers in the ring, granting 36% haste for 4s.'),
  counter:tx('打断号令官，留减速技能等号角响后再放。','Interrupt the herald or slow the charge after the horn.'),
}
const pincer: BossSkill = {
  name:tx('合围锁链','Closing Chains'), art:'bind', windup:2.6,
  detail:tx('锁定英雄和各首领前方的路段，命中后眩晕 1.5 秒。','Locks onto the hero and the road ahead of each boss. Stuns for 1.5s.'),
  counter:tx('让英雄离开标记，避开首领前方。','Move the hero out of the marks and away from the front line.'),
}
const siege: BossSkill = {
  name:tx('交叉雷火','Crossfire'), art:'storm', windup:2.9,
  detail:tx('锁定英雄和各首领附近的高伤塔，落雷使圈内防御塔停火 2 秒。','Marks the hero and a high-damage tower near each boss. Lightning silences towers in the circles for 2s.'),
  counter:tx('移开英雄，集中攻击打断主将。','Move the hero clear and focus fire to interrupt the leader.'),
}
const judgment: BossSkill = {
  name:tx('王座终裁','Final Judgment'), art:'storm', windup:3.5,
  detail:tx('生命降至 25% 时锁定英雄与附近至多 3 座塔，震晕守军 1 秒、封塔 3 秒。仅一次。','Once at 25% health, marks the hero and up to 3 nearby towers. Stuns defenders for 1s and seals towers for 3s.'),
  counter:tx('集中爆发打断终裁，或带英雄离开落雷圈。','Save burst damage to break the cast or move clear of the lightning.'),
}
const tribute: BossSkill = {
  name:tx('血月终裁','Blood Moon'), art:'drain', windup:3.3,
  detail:tx('生命降至 25% 时追猎 4 处目标，每击中一名守军恢复 2% 生命，最多 6%。仅一次。','Once at 25% health, marks four targets. Each defender hit restores 2% health, up to 6%.'),
  counter:tx('提前移开英雄和集结点，避免被吸血。','Move the hero and rally points away before the drain.'),
}

// Each seed deals the full set of chapter finales without replacement. Drawing a
// preview out of order must not consume the battle or regular wave RNG.
function chapterLord(seed: number, wave: number) {
  const deck = [...lords], random = seeded(seed ^ 0x62a9de35)
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    const swap = deck[i]
    deck[i] = deck[j]
    deck[j] = swap
  }
  return deck[(wave / CHAPTER_INTERVAL - 1) % deck.length]
}

export function deployBosses(def: WaveDef, wave: number, seed: number, lanes: number) {
  const lead = def.groups.find(g => BOSSES[g.kind])!
  const chapter = wave % CHAPTER_INTERVAL === 0
  const great = wave % 10 === 0
  const duo = wave >= 55 || wave >= 30 && great
  const trio = wave >= 90 && (great || chapter)
  const rng = seeded(seed ^ Math.imul(wave, 0x67ac429d))
  if (chapter) {
    def.boss = 3
    lead.kind = chapterLord(seed,wave)
  }
  const members: Member[] = []
  const enlist = (kind: string, role: Member['role'], skill: BossSkill) => {
    const i = members.length
    const path = (lead.path + i) % lanes
    const boss = BOSSES[kind]
    // Bound chapter-to-chapter variance (especially reviving and flying lords).
    // Escorts share the encounter's gold budget with the leader.
    const hp = boss.boss === 3 ? (4800 + Math.min(1500,wave * 15) + boss.hp * .1) * (boss.flying ? .8 : 1) / (1 + (boss.revive?.hp ?? 0))
      : i ? boss.hp * (boss.boss === 2 ? .72 : .95) : boss.hp * (great ? 1 : 1.22)
    const bounty = i ? (boss.boss === 2 ? 90 : 55) : chapter ? 510 : boss.bounty
    members.push({kind,role,path,skill,hp:Math.round(hp),bounty,lateral:0})
    if (i) def.groups.push({kind,path,delay:lead.delay + .55*i,count:1,gap:1})
  }
  enlist(lead.kind,'leader',wave < 40 || rng() < .45 ? pincer : siege)
  if (duo) {
    const guard = trio || wave === 30 || (wave !== 40 && rng() < .5)
    const pool = wave >= 60 && (great || chapter) ? greats : minis
    const pick = (keys: string[]) => {
      const candidates = keys.filter(k => !members.some(m => m.kind === k))
      return candidates[Math.floor(rng() * candidates.length)]
    }
    enlist(pick(pool),guard ? 'shield' : 'herald',guard ? shield : herald)
    if (trio) enlist(pick(minis),'herald',herald)
    // Trade infantry slots for the companions, preserving the wave size curve.
    const column = def.groups.reduce((a,b) => a.count >= b.count ? a : b)
    column.count -= members.length - 1
    for (const m of members) {
      const row = members.filter(o => o.path === m.path)
      m.lateral = (row.indexOf(m) - (row.length-1)/2) * (row.length === 2 ? 1.4 : .86)
    }
  }
  const finisher = chapter ? (wave / CHAPTER_INTERVAL % 2 ? tribute : judgment) : undefined
  const name = chapter ? tx('王座之战','Battle for the Throne') : trio ? tx('三将会战','Triumvirate')
    : !duo ? tx('先锋突袭','Vanguard Raid') : members[1].role === 'shield' ? tx('铁卫护阵','Shield Wall') : tx('战鼓齐鸣','War Drums')
  const detail = duo ? tx('主将与副将协同施法，半血变身后可再次联手。','Bosses cast together and can link again after transforming at half health.')
    : tx('主将每个阶段都有一次额外战技。','The leader gains one extra cast per phase.')
  const counter = duo ? tx('击杀任一连线首领可打断联手。先清副将。','Kill a linked boss to break the cast. Eliminate the escorts first.')
    : tx('避开预警圈，集中攻击打断施法。','Dodge the marks and focus fire during windups.')
  def.encounter = {name,detail,counter,members,finisher}
}
