// Only the standalone campaign creates a Tracker. Credit comes from simulation counters, not
// the lossy UI/particle event stream. Collection, awards and run watermarks are saved together.
import type { Battle } from '../../src/web/minigames/horde-rush/engine'
import type { Grade, Marks } from '../../src/web/minigames/horde-rush/grades'
import type { Text } from '../../src/web/minigames/horde-rush/types'
import { TOWERS, TOWER_PLANS } from '../../src/web/minigames/horde-rush/tech'
import type { EndlessOptions } from './campaign'
import type { Slot } from './snapshot'

export type Category = 'story' | 'explore' | 'build' | 'army' | 'boss' | 'endless'
export interface Achievement {
  id: string
  category: Category
  title: Text
  description: Text
  target: number
  manual: boolean
  hidden?: boolean
  hint?: Text
}

type Counts = Record<string, number>
/** `stars` holds the most stars won on a level, no matter how hard it was. `marks` tells the three difficulties apart. Books
 *  from before there were any have none, and their stars were won on the ordinary one. */
interface StarBook { stars: Record<number, number>; marks?: Record<number, Marks> }
export interface RunRecord extends StarBook {
  kills: number
  bosses: number
  endless: number
  best: Record<'easy' | 'normal' | 'hard', number>
  options?: EndlessOptions
}
export interface AchievementBook extends StarBook {
  progress: Counts
  unlocked: Counts
  records: Record<'manual' | 'auto', RunRecord>
}
export interface TrackerData { id: string; autoUsed: boolean; goldUsed: boolean }
type Run = { slot: Slot; options?: EndlessOptions }
type Ledger = TrackerData & { slot: Slot; high: Counts; recorded?: boolean }
interface Store extends AchievementBook { runs: Record<string, Ledger> }

const T = (zh: string, en: string): Text => ({ zh, en })
const manual = true
function medal(category: Category) {
  return (id: string, title: Text, description: Text, target = 1, manual = false, hint?: Text): Achievement =>
    ({ id, category, title, description, target, manual, ...(hint && { hidden: true, hint }) })
}
const story = medal('story'), explore = medal('explore'), build = medal('build')
const army = medal('army'), boss = medal('boss'), endless = medal('endless')

export const ACHIEVEMENTS: readonly Achievement[] = [
  story('departure', T('从双桥出发', 'Out of Twin Bridges'), T('通过序章。', 'Win the opening mission.')),
  ...[T('灯火渡河', 'Lanterns Across the River'), T('响彻荒原', 'A Horn in the Waste'), T('山巅烽火', 'Mountain Beacons'), T('逆向行军', 'Countermarch'), T('最后的撤离', 'The Last Evacuation')].map((title, i) =>
    story('chapter' + (i + 1), title, T('完成第 ' + (i + 1) + ' 章的 6 个主线关卡。', 'Clear all six main missions of chapter ' + (i + 1) + '.'), 6)),
  story('firstStar', T('星光初现', 'First Starlight'), T('任意主线关卡获得三星。', 'Earn three stars on a main mission.'), 3),
  story('starRoad', T('星路', 'A Trail of Stars'), T('在主线收集 45 颗星。', 'Collect 45 stars on the main road.'), 45),
  story('starCrown', T('满天星', 'A Sky Full of Stars'), T('收集全部 90 颗主线星星。', 'Collect all 90 main mission stars.'), 90),
  story('whole', T('水晶无瑕', 'Flawless Crystal'), T('核心满血通过主线一关。', 'Win a main mission at full core health.')),
  story('noRuin', T('完好交付', 'Still Standing'), T('建造至少 5 座建筑且无一被摧毁，通过主线一关。', 'Win a main mission with at least five builds and no buildings destroyed.')),
  story('brave', T('英雄归来', 'Hero of the Road'), T('英雄全程未倒下，通过主线一关。', 'Win a main mission without losing the hero.')),
  story('rush', T('催响号角', 'Call the Charge'), T('一场主线胜局中提前叫兵 5 次。', 'Call five waves early in a single main mission victory.'), 5),
  story('patient', T('守候黎明', 'Wait for Dawn'), T('没有提前叫兵，通过主线一关。', 'Win a main mission without calling any waves early.')),
  story('captain', T('亲临前线', 'On the Front Line'), T('手动通过一个主线关卡。', 'Win a main mission manually.'), 1, manual),
  story('commander', T('随军十战', 'Ten Commands'), T('手动通过 10 个不同的主线关卡。', 'Win 10 different main missions manually.'), 10, manual),
  story('marshal', T('一路同行', 'The Whole Journey'), T('手动通过全部主线关卡。', 'Win all main missions manually.'), 30, manual),
  story('lastLight', T('掌灯人', 'Lightkeeper'), T('手动通过主线第 30 关。', 'Win main mission 30 manually.'), 1, manual, T('亲自带队走到故事尽头。', 'Lead the convoy to its destination yourself.')),
  story('perfect', T('滴水不漏', 'No Passage'), T('手动通过主线一关，没有敌军突破防线。', 'Win a main mission manually with no leaks.'), 1, manual),
  story('forward', T('群山回响', 'Echo Peaks'), T('在一场主线胜局中击败 3,000 名敌人。', 'Defeat 3,000 enemies in one main mission victory.'), 3000),

  explore('letter', T('第一封回信', 'A Letter Home'), T('完成一个支线关卡。', 'Complete one side mission.')),
  ...[T('桥边夜话', 'Tales by the Bridge'), T('荒野信使', 'Wild Courier'), T('山间来客', 'A Guest in the Hills'), T('暗夜来信', 'Letters at Midnight'), T('归途灯塔', 'A Light to Guide Us')].map((title, i) =>
    explore('side' + (i + 1), title, T('完成第 ' + (i + 1) + ' 章的 4 个支线关卡。', 'Clear the four side missions of chapter ' + (i + 1) + '.'), 4)),
  explore('archive', T('远方的朋友', 'Friends Afar'), T('完成全部 20 个支线关卡。', 'Complete all 20 side missions.'), 20, false, T('每一封求援信都值得回应。', 'Answer every plea for help.')),
  explore('treasure', T('星河拾遗', 'Hidden Starlight'), T('在支线收集 30 颗星。', 'Collect 30 side mission stars.'), 30),
  explore('scout', T('孤身斥候', 'Lone Scout'), T('手动三星通过任意支线。', 'Win a side mission manually with three stars.'), 3, manual),
  explore('safeRoad', T('一路平安', 'Safe Passage'), T('在三个入口的支线关卡中零漏敌获胜。', 'Win a three-gate side mission with no leaks.')),

  build('foundation', T('奠基石', 'Foundation Stone'), T('建造第一座建筑。', 'Place your first building.')),
  build('district', T('城镇初成', 'A Town Takes Shape'), T('累计建造 50 座建筑。', 'Construct 50 buildings in total.'), 50),
  build('wall', T('连成一线', 'Draw the Line'), T('累计建造 20 段城墙。', 'Build 20 wall segments in total.'), 20),
  build('sapper', T('工兵出动', 'Sappers at Work'), T('累计埋设 10 颗地雷。', 'Lay 10 mines in total.'), 10),
  build('research', T('新发现', 'Discovery'), T('完成一项研究。', 'Complete a research project.')),
  build('academy', T('学院之城', 'City of Scholars'), T('一局内完成 8 项研究。', 'Finish eight research projects in one battle.'), 8),
  build('library', T('图书馆长', 'Chief Librarian'), T('累计完成 50 项研究。', 'Complete 50 research projects in total.'), 50),
  build('spec', T('分岔之路', 'Choose a Path'), T('将建筑升至 5 级并选择专精。', 'Choose a specialization for a level 5 building.')),
  build('master', T('首席工匠', 'Master Artisan'), T('累计 12 次将建筑升至 5 级。', 'Raise 12 buildings to level 5 in total.'), 12),
  build('six', T('六塔齐鸣', 'Six in Concert'), T('同时部署六种防御塔。', 'Deploy all six tower families together.'), 6),
  build('camp', T('多兵种营地', 'Combined Arms'), T('同时部署四种兵营。', 'Deploy four different kinds of camp together.'), 4),
  build('maxSkill', T('精雕细琢', 'Honed Edge'), T('将任一专精技能升到 3 级。', 'Raise any specialization skill to rank 3.'), 3),
  build('allSkills', T('炉火纯青', 'Perfect Craft'), T('同一座塔的四个专精技能全部升满。', 'Fully train all four skills of one tower.'), 4, false, T('让同一座塔掌握全部本领。', 'Teach a single tower every trick.')),
  build('manualMasters', T('总建筑师', 'Chief Architect'), T('手动获胜时同时保有四座 5 级建筑。', 'End a manual victory with four level 5 buildings.'), 4, manual),
  ...TOWERS.map((kind, i) => {
    const tower = TOWER_PLANS[kind].name
    return build('kills-' + kind, [T('箭无虚发', 'True Aim'), T('星火燎原', 'Spreading Flame'), T('雷霆万钧', 'Lightning Strikes'), T('铁壁重炮', 'Iron Thunder'), T('弹如雨下', 'Bombs Away'), T('光之裁决', 'Verdict of Light')][i],
      T('用' + tower.zh + '及其专精累计击败 250 名敌人。', 'Defeat 250 enemies in total with the ' + tower.en.toLowerCase() + ' or its branches.'), 250)
  }),

  army('firstBlood', T('首战告捷', 'First Skirmish'), T('击败 100 名敌人。', 'Defeat 100 enemies in total.'), 100),
  army('thousand', T('千军之敌', 'One Against a Thousand'), T('累计击败 1,000 名敌人。', 'Defeat 1,000 enemies in total.'), 1000),
  army('tenThousand', T('万夫莫敌', 'Unstoppable'), T('累计击败 10,000 名敌人。', 'Defeat 10,000 enemies in total.'), 10000),
  army('hero', T('英雄一击', 'Heroic Strike'), T('由英雄击败一个敌人。', 'Have the hero defeat an enemy.')),
  army('hero100', T('孤胆英雄', 'One Hero'), T('英雄累计击败 100 名敌人。', 'Defeat 100 enemies with the hero.'), 100),
  army('hero1000', T('战场传奇', 'Living Legend'), T('英雄累计击败 1,000 名敌人。', 'Defeat 1,000 enemies with the hero.'), 1000),
  army('troops', T('迎头痛击', 'Head On'), T('士兵累计击败 100 名敌人。', 'Defeat 100 enemies with troops.'), 100),
  army('troops2000', T('钢铁洪流', 'Tide of Steel'), T('士兵累计击败 2,000 名敌人。', 'Defeat 2,000 enemies with troops.'), 2000),
  army('core', T('最后防线', 'Last Line'), T('核心累计击败 100 名敌人。', 'Defeat 100 enemies with the core.'), 100),
  army('detonate', T('脚下留神', 'Mind Your Step'), T('地雷累计击败 50 名敌人。', 'Defeat 50 enemies with mines.'), 50),
  army('train', T('集结号', 'Muster'), T('累计训练 500 名士兵。', 'Train 500 troops in total.'), 500),
  army('ogres', T('巨兽猎手', 'Giant Hunter'), T('累计击败 30 个食人魔。', 'Defeat 30 ogres.'), 30),
  army('titans', T('撼动山岳', 'Mountain Shaker'), T('累计击败 5 个泰坦。', 'Defeat five titans.'), 5),
  army('bats', T('夜空巡逻', 'Night Patrol'), T('累计击败 100 只蝙蝠。', 'Defeat 100 bats.'), 100),
  army('sky', T('禁飞区', 'Clear Skies'), T('累计击败 500 个空中敌人。', 'Defeat 500 airborne enemies.'), 500),
  army('siege', T('拆车高手', 'Wrecking Crew'), T('累计摧毁 25 辆冲木车或长车。', 'Destroy 25 rams or wagons.'), 25),
  army('platoon', T('出征', 'March Out'), T('让 50 名士兵同时在场。', 'Field 50 troops at once.'), 50),
  army('host', T('旌旗蔽日', 'Army of Banners'), T('让 200 名士兵同时在场。', 'Field 200 troops at once.'), 200),
  army('bestiary', T('百战见闻', 'Field Guide'), T('在同一局中击败 10 种敌军。', 'Defeat 10 kinds of enemy in one battle.'), 10),
  army('steadfast', T('屹立不倒', 'Stand Tall'), T('英雄未倒下且亲手击败 100 名敌人，手动获胜。', 'Win manually with 100 hero kills and no hero falls.'), 100, manual),

  boss('mini', T('先锋坠落', 'Vanguard Down'), T('击败一位小首领。', 'Defeat a minor boss.')),
  boss('mini5', T('折断前锋', 'Break Their Ranks'), T('累计击败 5 位小首领。', 'Defeat five minor bosses.'), 5),
  boss('mini25', T('先锋克星', 'Vanguard Slayer'), T('累计击败 25 位小首领。', 'Defeat 25 minor bosses.'), 25),
  boss('major', T('擒王', 'Break the Crown'), T('击败一位大首领。', 'Defeat a major boss.')),
  boss('major5', T('破阵斩将', 'Cut Through the Guard'), T('累计击败 5 位大首领。', 'Defeat five major bosses.'), 5),
  boss('major10', T('十面埋伏', 'Ten Crowns'), T('累计击败 10 位大首领。', 'Defeat 10 major bosses.'), 10),
  boss('pair', T('双重胜利', 'Double Victory'), T('在同一局中分别击败小首领和大首领。', 'Defeat both a minor and a major boss in one battle.'), 2),
  boss('gauntlet', T('群王的黄昏', 'Fall of Kings'), T('在同一局中击败 5 位大首领。', 'Defeat five major bosses in one battle.'), 5, false, T('在无尽战场迎接一位又一位强敌。', 'Stay on the field for a succession of major bosses.')),
  boss('chapterBoss', T('正面对决', 'Face to Face'), T('手动击败主线章节首领并获胜。', 'Defeat a chapter boss in a manual victory.'), 1, manual),
  boss('duelist', T('孤军夺旗', 'Capture the Standard'), T('在全程手动的无尽战斗中击败大首领。', 'Defeat a major boss on a fully manual endless run.'), 1, manual),

  ...[2, 5, 10, 15, 20, 30, 40, 50, 75, 100].map((n, i) =>
    endless('hold' + n, [T('站稳脚跟', 'A Foothold'), T('第一道浪', 'First Tide'), T('十波不退', 'Hold the Line'), T('长夜守望', 'Night Watch'), T('铁壁', 'Iron Wall'), T('三十重关', 'Thirty Gates'), T('烽火不息', 'Everlasting Flame'), T('半百壮举', 'Half a Century'), T('风暴之眼', 'Eye of the Storm'), T('百战长城', 'Century Guard')][i],
      T('无尽模式连续守住 ' + n + ' 波。', 'Hold ' + n + ' consecutive waves in endless mode.'), n)),
  endless('easy', T('整装练兵', 'Drill Ground'), T('从容难度连续守住 15 波。', 'Hold 15 waves on easy.'), 15),
  endless('normal', T('守备队长', 'Captain of the Guard'), T('标准难度连续守住 12 波。', 'Hold 12 waves on normal.'), 12),
  endless('hard', T('逆风挺进', 'Against the Wind'), T('险境难度连续守住 10 波。', 'Hold 10 waves on hard.'), 10),
  endless('gate1', T('一夫当关', 'One Way In'), T('在单入口地图连续守住 20 波。', 'Hold 20 waves on a one-gate map.'), 20),
  endless('gate2', T('双线作战', 'Two Fronts'), T('在双入口地图连续守住 15 波。', 'Hold 15 waves on a two-gate map.'), 15),
  endless('gate3', T('三路合围', 'Surrounded'), T('在三入口地图连续守住 10 波。', 'Hold 10 waves on a three-gate map.'), 10),
  endless('unhurried', T('静待潮来', 'Wait for the Tide'), T('不提前叫兵，连续守住 10 波。', 'Hold 10 waves without calling any early.'), 10),
  endless('untouched', T('铜墙铁壁', 'Unbreached'), T('手动连续守住 5 波，前 5 波无漏敌。', 'Hold five waves manually with no leaks from the first five.'), 5, manual),
  endless('manual10', T('孤城', 'Lone Fortress'), T('全程手动连续守住 10 波。', 'Hold 10 waves in a fully manual run.'), 10, manual),
  endless('manual20', T('不落要塞', 'Fortress Eternal'), T('全程手动连续守住 20 波。', 'Hold 20 waves in a fully manual run.'), 20, manual),
]

export const marksIn = ({ stars, marks }: StarBook, level: number): Marks => marks?.[level] ?? [stars[level] ?? 0, 0, 0]
function award(book: StarBook, level: number, grade: Grade, stars: number) {
  const marks = [...marksIn(book, level)] as [number, number, number]
  marks[grade] = Math.max(marks[grade], stars)
  book.marks = { ...book.marks, [level]: marks }
  book.stars[level] = Math.max(...marks)
}

function emptyRecord(): RunRecord { return { stars: {}, kills: 0, bosses: 0, endless: 0, best: { easy: 0, normal: 0, hard: 0 } } }
function emptyBook(): Store {
  return { progress: {}, unlocked: {}, stars: {}, runs: {}, records: { manual: emptyRecord(), auto: emptyRecord() } }
}
const key = () => 'horde-rush:' + (globalThis.location?.protocol === 'file:' ? 'offline' : 'web') + ':awards-v1'
// Even in a browser denying persistent storage, let the convoy advance for this visit.
const volatile = new Map<string, string>()
const report = () => { if (typeof window !== 'undefined') window.dispatchEvent(new Event('horde-rush-storage-error')) }
function read(): Store {
  try {
    const raw = volatile.get(key()) ?? localStorage.getItem(key())
    if (raw) {
      const data: Store = JSON.parse(raw)
      if (data?.runs && data.progress && data.unlocked && data.stars && data.records?.auto?.best && data.records.manual?.best) return data
    }
  } catch { /* A denied write is reported on commit. */ }
  return emptyBook()
}
export function readAchievements(): AchievementBook { return read() }

function collect(data: Store, log: Ledger, b: Battle, { slot, options }: Run, finished: boolean, gift: boolean) {
  // The ten drills share the optional save slot. Their stars live in their own reports.
  const t = b.tally, won = finished && b.phase === 'won' && slot !== 'endless' && b.level.id <= 50
  const level = b.level.id, p = data.progress, high = log.high
  const better = (id: string, n: number) => { if (n > (p[id] ?? 0)) p[id] = n }
  // Only add the part of each counter never credited before for this run, even if
  // an older save still contains the same enemies or an already claimed victory.
  const add = (id: string, value = 0) => {
    const delta = value - (high[id] ?? 0)
    if (delta > 0) { p[id] = (p[id] ?? 0) + delta; high[id] = value }
  }
  const manualRun = finished && !log.autoUsed
  const record = data.records[log.autoUsed ? 'auto' : 'manual']
  // A second browser tab can still have an old snapshot open after settlement.
  if (log.recorded && !log.goldUsed) return
  if (won) award(data, level, b.level.grade ?? 0, b.stars)
  if (log.goldUsed) return
  // Settle in exactly one category. A gift closes the eligible portion of this
  // battle early, without awarding challenges requiring a fully manual finish.
  if (finished || gift) {
    log.recorded = true
    record.kills += Math.max(t.slain, high.firstBlood ?? 0)
    record.bosses += Math.max(t.mini, high.mini ?? 0) + Math.max(t.major, high.major ?? 0)
    if (won) award(record, level, b.level.grade ?? 0, b.stars)
    if (slot === 'endless') {
      const n = Math.max(b.cleared, high.cleared ?? 0), difficulty = options?.difficulty ?? 'normal'
      if (n > record.endless) { record.endless = n; record.options = options }
      record.best[difficulty] = Math.max(record.best[difficulty], n)
    }
  }
  if (won) {
    const side = slot === 'side', all = data.records
    const count = side ? 20 : 30, first = side ? 31 : 1, size = side ? 4 : 6
    const stars = Array.from({ length: count }, (_, i) => Math.max(all.manual.stars[i + first] ?? 0, all.auto.stars[i + first] ?? 0))
    for (let c = 0; c < 5; c++) better((side ? 'side' : 'chapter') + (c + 1), stars.slice(c * size, (c + 1) * size).filter(Boolean).length)
    const total = stars.reduce((a, v) => a + v, 0)
    if (side) {
      better('letter', 1); better('archive', stars.filter(Boolean).length); better('treasure', total)
      if (manualRun) better('scout', b.stars)
      if (b.map.gates.length === 3 && !t.leaked) better('safeRoad', 1)
    } else {
      if (level === 1) better('departure', 1)
      better('firstStar', b.stars); better('starRoad', total); better('starCrown', total)
      if (b.core.hp >= b.core.max) better('whole', 1)
      if (t.built >= 5 && !t.razed) better('noRuin', 1)
      if (!t.heroFalls) better('brave', 1)
      if (!t.early) better('patient', 1)
      better('rush', t.early); better('forward', t.slain)
      if (manualRun) {
        const n = stars.filter((_, i) => all.manual.stars[i + 1]).length
        better('captain', n); better('commander', n); better('marshal', n)
        if (level === 30) better('lastLight', 1)
        if (!t.leaked) better('perfect', 1)
        if (t.major) better('chapterBoss', 1)
      }
    }
    if (manualRun) {
      better('manualMasters', b.buildings.filter(x => x.level === 5).length)
      if (!t.heroFalls) better('steadfast', t.sources.hero ?? 0)
    }
  }

  add('foundation', t.built); add('district', t.built); add('wall', t.walls); add('sapper', t.mines)
  add('research', t.research); add('library', t.research); better('academy', t.research)
  add('spec', t.masters); add('master', t.masters)
  better('six', new Set(b.buildings.filter(x => x.tower).map(x => x.kind)).size)
  better('camp', new Set(b.buildings.filter(x => x.camp).map(x => x.kind)).size)
  for (const x of b.buildings) if (x.spec) {
    better('maxSkill', Math.max(0, ...x.skills))
    if (x.tower) better('allSkills', x.skills.filter(r => r >= 3).length)
  }
  for (const tower of TOWERS) add('kills-' + tower, t.sources[tower])

  for (const id of ['firstBlood', 'thousand', 'tenThousand']) add(id, t.slain)
  for (const id of ['hero', 'hero100', 'hero1000']) add(id, t.sources.hero)
  add('troops', t.sources.troops); add('troops2000', t.sources.troops)
  add('core', t.sources.core); add('detonate', t.sources.mines); add('train', t.trained)
  const k = t.kinds
  add('ogres', k.ogre); add('titans', k.titan); add('bats', k.bat)
  add('sky', (k.bat ?? 0) + (k.gargoyle ?? 0) + (k.airship ?? 0) + (k.drake ?? 0))
  add('siege', (k.ram ?? 0) + (k.wagon ?? 0))
  better('platoon', t.peakTroops); better('host', t.peakTroops); better('bestiary', Object.keys(k).length)
  add('mini', t.mini); add('mini5', t.mini); add('mini25', t.mini)
  add('major', t.major); add('major5', t.major); add('major10', t.major)
  better('pair', Number(t.major > 0) + Number(t.mini > 0)); better('gauntlet', t.major)
  if (slot === 'endless') {
    const n = b.cleared, difficulty = options?.difficulty ?? 'normal'
    high.cleared = Math.max(high.cleared ?? 0, n)
    if (!t.leaked) high.clean = Math.max(high.clean ?? 0, n)
    for (const at of [2, 5, 10, 15, 20, 30, 40, 50, 75, 100]) better('hold' + at, n)
    better(difficulty, n); better('gate' + b.map.gates.length, n)
    if (!t.early) better('unhurried', n)
    if (manualRun) {
      better('duelist', t.major)
      better('untouched', high.clean ?? 0); better('manual10', n); better('manual20', n)
    }
  }
}

export class Tracker {
  private readonly data: TrackerData
  private lastRevision = -1
  private next = 0
  private cleared = 0
  private chiefs = 0
  private done = false

  constructor(private battle: Battle, private run: Run, saved?: TrackerData) {
    const known = saved && read().runs[saved.id]
    this.data = {
      id: saved?.id ?? globalThis.crypto?.randomUUID?.() ?? Date.now() + '-' + Math.random().toString(36).slice(2),
      autoUsed: !!(known?.autoUsed || saved?.autoUsed), goldUsed: !!(known?.goldUsed || saved?.goldUsed),
    }
  }
  get autoUsed() { return this.data.autoUsed }
  get goldUsed() { return this.data.goldUsed }
  pack(): TrackerData { return { ...this.data } }
  markAuto() {
    if (this.autoUsed || this.done) return
    this.data.autoUsed = true
    this.commit()
  }
  markGold() {
    if (this.goldUsed || this.done) return
    this.flush(false, true)
  }
  /** Called after each simulation step. Check a milestone right away, with periodic
   * updates for the many small hits that never need an individual notification. */
  step() {
    const b = this.battle
    if (this.done || this.goldUsed || b.phase === 'lost' || b.phase === 'won') return
    if (b.clock < this.next && b.revision === this.lastRevision && b.cleared === this.cleared && this.chiefs === b.tally.major + b.tally.mini) return
    this.next = b.clock + 3
    this.lastRevision = b.revision
    this.cleared = b.cleared
    this.chiefs = b.tally.major + b.tally.mini
    this.commit()
  }
  commit() { return this.done || this.flush(false) }
  finish() {
    if (this.done) return true
    this.done = true
    return this.flush(true)
  }
  private flush(finished: boolean, gold = false) {
    const data = read()
    const log = data.runs[this.data.id] ??= { ...this.data, slot: this.run.slot, high: {} }
    this.data.autoUsed = log.autoUsed ||= this.autoUsed
    this.data.goldUsed = log.goldUsed ||= this.goldUsed
    collect(data, log, this.battle, this.run, finished, gold)
    if (gold) this.data.goldUsed = log.goldUsed = true
    const awards: Achievement[] = []
    for (const a of ACHIEVEMENTS) {
      if (!data.unlocked[a.id] && data.progress[a.id] >= a.target) {
        data.unlocked[a.id] = Date.now()
        awards.push(a)
      }
    }
    // Each slot holds one save. Retain a few older runs for stale tabs and failed
    // writes. Restarting the story repeatedly cannot evict a long endless run.
    const attempts = Object.keys(data.runs).filter(id => data.runs[id].slot === this.run.slot)
    for (const id of attempts.slice(0, -8)) delete data.runs[id]
    const raw = JSON.stringify(data)
    let ok = true
    try {
      localStorage.setItem(key(), raw)
      volatile.delete(key())
    } catch {
      ok = false
      if (!volatile.has(key())) report()
      volatile.set(key(), raw)
    }
    if (typeof window !== 'undefined') for (const a of awards) window.dispatchEvent(new CustomEvent('horde-rush-achievement', { detail: a }))
    return ok
  }
}
