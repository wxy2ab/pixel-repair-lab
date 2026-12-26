import type { Locale } from '../../shared/types'

interface StageSection { from: number; to: number; name: Record<Locale, string> }
const difficulty = [['简单', 'Easy', 5], ['中等', 'Medium', 5], ['困难', 'Hard', 5], ['超难', 'Expert', 10]] as const
function dragonClaw(): StageSection[] {
  const sections: StageSection[] = [{ from: 1, to: 5, name: { zh: '教学', en: 'Lessons' } }]
  let from = 6
  for (const [zh, en] of [['蓝方攻城', 'Blue attack'], ['红方守城', 'Red defence']]) for (const [level, english, size] of difficulty) {
    sections.push({ from, to: from + size - 1, name: { zh: zh + ' · ' + level, en: en + ' · ' + english } })
    from += size
  }
  return sections
}
/** Five lessons, then a journey for every race. */
const starClaw = (): StageSection[] => [{ from: 1, to: 5, name: { zh: '教学', en: 'Lessons' } }, ...([['星际人族 · 归航', 'Star Humans · The way home'], ['不灭虫族 · 迁徙', 'Undying Swarm · A new nest'], ['光辉星族 · 点灯', 'Radiant Kin · Relighting the lamps'], ['机械暗族 · 回收', 'Dark Machines · The last order'], ['流星光族 · 回家', 'Meteor Folk · Back to the sky']] as const)
  .map(([zh, en], k) => ({ from: 6 + k * 10, to: 15 + k * 10, name: { zh, en } }))]
/** Five lessons, a tale for every race, what branches off from them, and the end they share. */
const interstellarDefense = (): StageSection[] => [{ from: 1, to: 5, name: { zh: '教学', en: 'Lessons' } }, ...([['星环卫队 · 守门人', 'Ring Guard · The Gatekeepers'], ['虫群 · 断掉的歌', 'The Swarm · The Broken Song'],
  ['光辉族 · 借出的光', 'The Radiants · Light on Loan'], ['暗械 · 最后一次检修', 'Dark Machines · The Last Service'], ['陨岩族 · 醒来的山', 'Meteor Kin · The Waking Hill']] as const)
  .map(([zh, en], k) => ({ from: 6 + k * 10, to: 15 + k * 10, name: { zh, en } })),
  { from: 56, to: 65, name: { zh: '支线', en: 'Side missions' } }, { from: 66, to: 75, name: { zh: '挑战', en: 'Trials' } }, { from: 76, to: 80, name: { zh: '共同终章 · 五盏灯', en: 'The common finale · Five Lights' } }]
/** Ten lessons, then four campaigns that grow longer and harder. */
const kingdomGuardian = (): StageSection[] => ([['学习', 'Lessons'], ['简单', 'Easy'], ['中等', 'Medium'], ['困难', 'Hard'], ['超难', 'Extreme']] as const).map(([zh, en], k) => ({ from: 1 + k * 10, to: 10 + k * 10, name: { zh, en } }))
/** One year in the valley, and one for every isle that drifts in after it. */
function fireflyGlen(): StageSection[] {
  let to = 0
  return ([['第一年 · 萤谷', 'Year one · Firefly Glen', 12], ['第二年 · 听愿岛', 'Year two · Wishing Isle', 8], ['第三年 · 百草岛', 'Year three · Herb Isle', 8], ['第四年 · 四季峰', 'Year four · Season Peak', 8], ['第五年 · 云港', 'Year five · Cloud Haven', 7], ['第六年 · 星屿', 'Year six · Star Isle', 7]] as const)
    .map(([zh, en, size]) => ({ from: to + 1, to: to += size, name: { zh, en } }))
}
/** The same names as in the game's own list, which is not loaded here. */
const hordeRush = (): StageSection[] => ([['学习', 'Lessons'], ['前哨战', 'Outposts'], ['会战', 'Field battles'], ['鏖战', 'Long battles'], ['决战', 'Last stands']] as const)
  .map(([zh, en], k) => ({ from: k * 10 + 1, to: k * 10 + 10, name: { zh, en } }))
/** Headings in the level picker, by scenario number. Games without an entry show one plain grid. */
export const stageSections: Readonly<Record<string, readonly StageSection[]>> = {
  'horde-rush': hordeRush(), 'dragon-claw': dragonClaw(), 'star-claw': starClaw(), 'interstellar-defense': interstellarDefense(), 'kingdom-guardian': kingdomGuardian(), 'firefly-glen': fireflyGlen(),
  'flying-dragon-legion': [...dragonClaw(), { from: 56, to: 65, name: { zh: '支线', en: 'Side missions' } },
    { from: 66, to: 75, name: { zh: '挑战', en: 'Trials' } }],
}
