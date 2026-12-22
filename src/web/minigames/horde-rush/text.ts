// Every word on the screen that does not belong to a level, a building or a unit.
import type { AutoMode } from './autopilot'
import type { CampStats, TowerStats } from './tech'
import type { FoeKind, Text } from './types'

const T = (zh: string, en: string): Text => ({ zh, en })

export const TEXT = {
  field: T('3D 战场。点建筑可以升级，点地面让英雄走过去，拖动平移，滚轮或双指缩放。', '3D battlefield. Tap a building to upgrade it, tap the ground to send the hero, drag to pan, wheel or pinch to zoom.'),
  loading: T('正在集结两军…', 'Mustering both armies…'),
  noGl: T('这台设备打不开 3D 画面。', 'This device cannot show the 3D battlefield.'),
  core: T('魔法核心', 'Magic core'), gold: T('金币', 'Gold'), wave: T('波次', 'Wave'), foes: T('敌军', 'Horde'), allies: T('我军', 'Troops'), slain: T('歼敌', 'Slain'),
  callWave: T('提前来袭', 'Call wave'), firstWave: T('马上开战', 'Bring them on'), lastWave: T('最后一波', 'Final wave'), startWaves: T('敌军可以来了', 'Let them come'),
  coming: T('下一波', 'Next wave'), sound: T('游戏音效', 'Game sound'), speed: T('速度', 'Speed'), pause: T('暂停', 'Pause'), resume: T('继续', 'Resume'), close: T('关闭', 'Close'), cancel: T('取消', 'Cancel'),
  front: T('看最前线', 'Look at the front'), roads: T('显示敌军路线', 'Show the horde\'s road'), follow: T('镜头跟随英雄', 'Camera follows the hero'), zoomIn: T('放大', 'Zoom in'), zoomOut: T('缩小', 'Zoom out'), map: T('小地图', 'Map'),
  hero: T('英雄', 'Hero'), heroAway: T('英雄复活中', 'The hero is recovering'), seconds: T('秒', 's'),
  tabs: { towers: T('防御塔', 'Towers'), camps: T('兵营', 'Camps'), sky: T('空军', 'Air'), labs: T('研究', 'Labs'), hero: T('英雄', 'Hero') },
  build: T('建造', 'Build'), fold: T('收起建造栏', 'Fold the build bar away'), unfold: T('展开建造栏', 'Open the build bar'), order: T('开工', 'Go'), locked: T('去大学解锁', 'Study it at the university'),
  aimWall: T('点一下堵住整条路，或拖出一段城墙', 'Tap to wall off the road, or drag a line'), aimMine: T('点路面埋雷，英雄会跑过去', 'Tap the road and the hero will lay a mine there'), aimBuild: T('点空地放下', 'Tap open ground to place it'),
  noGold: T('金币不够', 'Not enough gold'), poor: T('金币用完了，英雄停下了', 'Out of gold, so the hero stopped'),
  wallLimit: T('城墙段数到上限了，可以去大学加筑墙队', 'No more wall segments. The university can add crews'), mineLimit: T('地雷到上限了', 'No more mines for now'), mineBad: T('这里埋不了雷', 'No mine can go here'), wallBad: T('这里筑不了墙', 'No wall can go here'),
  clear: T('不挡路，小兵不会理它', 'Off the road: small foes will ignore it'), detour: T('敌军会绕开这里', 'The horde will go around this spot'), crushed: T('挡住了必经之路，会被冲垮！', 'In the only way: it will be trampled!'),
  why: { edge: T('太靠边了', 'Too close to the edge'), water: T('水面和山石上不能建', 'Not on water or rock'), taken: T('这里已经有东西了', 'Something already stands here'), core: T('离魔法核心太近', 'Too close to the core'),
    gate: T('离敌军入口太近', 'Too close to the horde\'s gate'), foes: T('敌军正从这里跑过', 'The horde is running through here'), limit: T('同一种研究室最多两座', 'Two of each lab at most') },
  level: T('级', 'Lv'), upgrade: T('升级', 'Upgrade'), choose: T('选择发展方向', 'Choose a calling'), train: T('训练', 'Train'), sell: T('拆除', 'Sell'), sure: T('确定拆除？', 'Sell it?'), full: T('已满级', 'Fully grown'), raising: T('正在建造…', 'Going up…'),
  inside: T('营内', 'Inside'), parade: T('列队', 'On parade'), nextBatch: T('下一批', 'Next batch'), skyWait: T('先在营里备好，天上来了敌人才放出去', 'They wait inside until something flies in'), full2: T('满营待命', 'Ready and waiting'),
  study: T('研究', 'Study'), studying: T('正在研究', 'Studying'), known: T('已学会', 'Learnt'), needLab: T('需要研究室等级', 'Needs lab level'), elsewhere: T('另一座正在研究', 'Under study elsewhere'), faster: T('可以连点几项，它们会排队研究。升级后研究更快，还能学更深的课题', 'Tap several topics and they will wait in line. A higher level studies faster and unlocks deeper topics'),
  lineUp: T('排队', 'Queue'), lined: T('排队中', 'In line'), lineFull: T('排满了', 'Line full'), callOff: T('取消研究', 'Call off'),
  health: T('耐久', 'Condition'), raze: T('拆掉这段墙', 'Take this piece down'), wallSoon: T('敌军会撞上来，直到把它拆掉', 'The horde will batter it until it falls'),
  paused: T('暂停中', 'Paused'), begin: T('开战', 'To battle'), goOn: T('接着打', 'Carry on'), again: T('重新开始', 'Start over'), replay: T('再打一次', 'Play again'), next: T('下一关', 'Next level'), all: T('返回小游戏', 'All mini games'),
  won: T('守住了！', 'The core stands!'), lost: T('魔法核心碎了', 'The core has shattered'), endlessOver: T('大军终于冲垮了核心', 'The horde broke through at last'),
  slainBy: T('士兵撞掉 / 塔击倒', 'By troops / by towers'), trained: T('出兵', 'Trained'), peak: T('同场最多', 'Most at once'), leaked: T('冲到核心', 'Reached the core'), time: T('用时', 'Time'), heldTo: T('撑到', 'Held to wave'), best: T('最好纪录', 'Best'),
  tip: T('下次试试', 'Next time'), about: T('约', 'About'), minutes: T('分钟', 'min'), waves: T('波', 'waves'), gates: T('路', 'ways'), roster: T('这一关的敌军', 'In this horde'), how: T('怎么玩', 'How to play'),
  free: T('自由模式 · 无尽冲击', 'Free play · endless'), pick: T('地图', 'Map'), freeAbout: T('建筑全部开放。第 25 波起敌军越来越强，每五波有首领带队。看你能撑到第几波。', 'Everything is open. From wave 25 on the horde only gets stronger, and a boss leads every fifth wave. See how far you get.'),
  coach: T('教官', 'Coach'), gotIt: T('知道了', 'Got it'), skip: T('跳过教学', 'Skip the lesson'),
  auto: T('AI 托管', 'Autoplay'), autoAbout: T('随时可以插手，你的命令优先。', 'Your own orders come first.'),
  duck: T('英雄脚下有红圈，马上要挨砸了，快躲开！', 'Red circle under the hero! A heavy blow is about to land there, get out!'),
  heroFell: T('英雄被撞倒了，过一会儿就回来', 'The hero was run over and will be back soon'), heroBack: T('英雄回来了', 'The hero is back'),
}
/** What the stand-in can take over: its full name, a short one for the button, and what is left to the player. */
export const AUTO: { [mode in AutoMode]: { name: Text; short: Text; about: Text } } = {
  off: { name: T('自己指挥', 'Off'), short: T('AI 托管', 'Autoplay'), about: T('建设和英雄都听你的。', 'You give all the orders.') },
  all: { name: T('全托管', 'Full autoplay'), short: T('全托管', 'Full auto'), about: T('AI 负责建设，也带英雄，你可以坐着看。', 'The AI builds and leads the hero.') },
  build: { name: T('只托管建设', 'Building only'), short: T('托管建设', 'Building'), about: T('AI 造塔、开兵营、升级、研究，你来带英雄。', 'The AI does the building, you lead the hero.') },
  hero: { name: T('只托管英雄', 'Hero only'), short: T('托管英雄', 'Hero'), about: T('AI 带英雄筑墙、埋雷、打飞兵，你来建设。', 'The AI leads the hero, you do the building.') },
}
export const SAY = {
  auto: (mode: AutoMode): Text => (mode === 'off' ? T('托管已关闭，全由你指挥', 'Autoplay is off. You are in command') : T(`${AUTO[mode].name.zh}：${AUTO[mode].about.zh}`, `${AUTO[mode].name.en}. ${AUTO[mode].about.en}`)),
  wave: (n: number): Text => T(`第 ${n} 波`, `Wave ${n}`),
  learnt: (name: Text): Text => T(`研究完成：${name.zh}`, `Learnt: ${name.en}`),
  opened: (name: Text): Text => T(`可以建造${name.zh}了`, `${name.en} can now be built`),
  ruin: (name: Text): Text => T(`${name.zh}被冲垮了！`, `${name.en} was trampled!`),
  razed: (name: Text, by: Text): Text => T(`${name.zh}被${by.zh}摧毁了！`, `${by.en} destroyed your ${name.en.toLowerCase()}!`),
  pieces: (n: number, cost: number): Text => T(`${n} 段 · ${cost} 金币`, `${n} pieces · ${cost} gold`),
  /** What a wall is good for that bars so many of the horde's ways, and leaves room beside it on some of them. */
  dams: ({ ways, gaps }: { ways: number; gaps: number }, all: number): Text => (!ways ? T('不在敌军路上', 'Not in their way') : gaps ? T('旁边有空当，会漏过去一些', 'Some will run past its end')
    : ways < all ? T(`拦下 ${all} 路中的 ${ways} 路`, `Bars ${ways} of ${all} ways`) : T('敌军会撞上来拆墙', 'They will smash into it')),
  /** Studies that wait in a lab, how many fit, and how long all of it takes. */
  line: (n: number, of: number, seconds: number): Text => T(`排队 ${n}/${of} · 全部学完还要 ${seconds} 秒`, `${n} of ${of} in line · all done in ${seconds}s`),
  calledOff: (n: number): Text => T(`已取消，退回 ${n} 金币`, `Called off, ${n} gold back`),
  minesLeft: (n: number): Text => T(`还能埋 ${n} 颗`, `${n} left to lay`),
  goOn: (n: number, of: number | null): Text => (of ? T(`接着打（第 ${n}/${of} 波）`, `Carry on (wave ${n}/${of})`) : T(`接着打（第 ${n} 波）`, `Carry on (wave ${n})`)),
  level: (n: number): Text => T(`第 ${n} 关`, `Level ${n}`),
  rank: (n: number): Text => T(`${n} 级`, `Lv ${n}`),
  bonus: (n: number): Text => T(`提前来袭，多得 ${n} 金币`, `${n} extra gold for the early wave`),
  windfall: (n: number): Text => T(`水晶送来金币 +${n}`, `The crystal gives you +${n} gold`),
}

/** How to play, for the start and pause cards. */
export const HOW: Text[] = [
  T('从下方选建筑，放在任何空地上。绿色轮廓不挡路，黄色会让敌军绕行，红色会被冲垮。', 'Pick a building below and place it on any open ground. Green is off the road, yellow makes the horde go around, red gets trampled.'),
  T('士兵会自己冲向敌军最前头。小兵一换一，大块头要很多小兵才撞得倒。', 'Troops charge the head of the horde on their own. Small ones trade one for one, big ones take many.'),
  T('点地面指挥英雄。他会射飞兵、筑城墙、埋地雷，但别让他站在冲锋的路上。', 'Tap the ground to send the hero. He shoots flyers, builds walls and lays mines, but keep him out of the charge.'),
  T('敌军不会绕开城墙，会整队撞上来，拆掉再走。墙要筑在塔打得到的地方，趁他们挤在墙前多打几轮。', 'The horde never goes around a wall. It slams into it, tears it down and runs on, so build it where your towers reach.'),
  T('忙不过来就开「AI 托管」：全交给它，或者只让它管建设、只带英雄。随时可以插手。', 'Short of hands? Autoplay takes over everything, only the building or only the hero, and you can step in at any time.'),
  T('盾阵、护罩和战车打破以前，里面的敌人伤不到。', 'Nobody behind shields, wards or vehicles is hurt until those break.'),
  T('地上亮起红圈，就是有重击要砸下来了。圈里的士兵、英雄、城墙和建筑全会挨打，趁巨怪抬手先打断它，或者躲开。', 'A red circle means a heavy blow is about to land. Soldiers, hero, walls and buildings inside it all suffer, so stun the giant while it winds up or get away.'),
  T('工坊和大学的研究可以排队。点下去就付钱，撤回全额退款。', 'Studies line up in the workshop and the university. You pay at once and get all of it back when you call one off.'),
]
/** Shown instead of the keys where there is only a finger to play with. */
export const FINGERS = T('单指拖动地图，双指缩放。选好建筑后点地面放下轮廓，可以拖着挪，再点一下或按对勾就开工。建造栏挡住视线时，点它右上角的箭头收起来。', 'Drag to move the map and pinch to zoom. With a building picked, tap the ground to set its outline down, drag it about, then tap it again or press the tick to build. The arrow at the corner of the build bar folds it out of your way.')
export const KEYS: [string, Text][] = [
  ['WASD', T('英雄移动', 'Move the hero')], ['← ↑ ↓ →', T('移动镜头', 'Move the camera')], ['Q / E', T('切换建造栏', 'Switch build tab')], ['1–9', T('选建筑', 'Pick a building')], ['B', T('收起 / 展开建造栏', 'Fold / open the build bar')],
  ['Space', T('提前来袭', 'Call the next wave')], ['F / H', T('看前线 / 看英雄', 'Find the front / the hero')], ['U / X', T('升级 / 拆除', 'Upgrade / sell')], ['T', T('AI 托管', 'Autoplay')], ['P', T('暂停', 'Pause')],
]

/** What to do about each kind of foe. */
export const COUNTER: { [kind in FoeKind]: Text } = {
  grunt: T('人海只能用人海换：多造兵营，再用箭塔和火焰塔收拾漏网的。', 'Meet numbers with numbers: more camps, with arrow and flame towers for the rest.'),
  runner: T('跑得快，专钻空子：核心旁边留一座兵营和一座箭塔。', 'Quick and good at finding gaps: keep a camp and an arrow tower by the core.'),
  bomber: T('让它在远处爆：炮塔、炸弹塔一轰就是一串，别让士兵挤成一堆去迎。', 'Set it off far away: one shell into the pack blows up a whole row. Do not meet it in a dense crowd.'),
  hurler: T('射得远、身子薄：骑士冲得快，火焰塔和炸弹塔也够得着。', 'Long reach, thin skin: knights close in fast, and flame and bomb towers do the rest.'),
  berserker: T('别用小兵一个个填：冰霜雷定住，再让炮塔和神射塔打。', 'Do not feed it footmen one by one. Freeze it, then let cannons and longbows work.'),
  legion: T('先打碎盾阵：炮塔、炸弹塔最狠，勇士的斧头也能破盾。', 'Break the shields first with cannons, bombs or the warriors\' axes.'),
  acolyte: T('先打破护罩：魔法塔和圣光塔最快。', 'Break the ward first. Magic and holy towers do it fastest.'),
  rider: T('用城墙绊住冲锋，再派骑士去撞。', 'Trip the charge with a wall, then send in knights.'),
  brute: T('冰霜雷拖慢他们，让炮塔多打几轮。', 'Slow them with frost mines so the cannons get more shots.'),
  drummer: T('先敲掉战鼓：神射塔和炮塔点名，鼓一停，周围的敌军就慢下来。', 'Silence the drum first with longbows and cannons, and everyone around it slows down.'),
  necromancer: T('尽快放倒法师：骑士直冲过去，或者用神射塔点名。', 'Take the caster out fast: ride it down with knights or pick it off with longbows.'),
  skeleton: T('骷髅一碰就散，真正要打的是后面的亡灵法师。', 'Skeletons fall apart at a touch. The one to stop is the necromancer behind them.'),
  ogre: T('大棒会扫倒一片：神射塔、攻城炮远远招呼，魔法机械能正面顶住。', 'Its club clears a whole row, so use longbows and siege guns from afar. Constructs can hold it.'),
  golem: T('抬手就要砸地或扔石头，冰霜雷能打断它。审判塔和攻城炮一路招呼。', 'When its arms go up it is about to pound or throw, and a frost mine interrupts it. Judgement towers and siege guns wear it down.'),
  titan: T('士兵挤在脚下会被一脚震翻。用奥术雷、攻城炮和圣光塔一路削弱，建筑隔开些。', 'Soldiers at its feet fall to one stomp. Wear it down with storm mines, siege guns and holy light, and keep buildings apart.'),
  overlord: T('红圈一亮就让英雄躲开流星。圣光塔和攻城炮集火，兵分几路去撞。', 'Get the hero out of the red circles before the meteors land. Focus it with holy light and siege guns.'),
  ram: T('先打烂冲木：炮塔、炸弹塔最快。木墙挡不住它。', 'Wreck the ram first with cannons or bombs. Wood will not stop it.'),
  wagon: T('先打烂长车，躲在后面的整队士兵才会受伤。', 'Wreck the wagon first. Only then can the troop behind it be hurt.'),
  catapult: T('它只顾着砸建筑：骑士冲上去拆，炮塔和炸弹塔也打得到。', 'It only cares about buildings: send knights at it, or reach it with cannons and bombs.'),
  bat: T('飞兵不管城墙：核心旁多放箭塔和魔法塔，提前备好气球。', 'Walls mean nothing to flyers: arrow and magic towers by the core, and balloons in reserve.'),
  gargoyle: T('皮厚的飞兵：飞鹰兵营加神射塔。', 'Tough flyers: eagles and longbow towers.'),
  airship: T('让飞鹰和狮鹫去撞，地上多放箭塔和圣光塔，别等它飘到头顶。', 'Send eagles or griffins, with arrow and holy towers below, before it drifts over your roofs.'),
  drake: T('让整队狮鹫去撞，圣光塔和神射塔在下面帮忙。小飞兵会被一口火烧光。', 'Send griffins in a pack, with holy and longbow towers below. One breath burns a flock of small flyers.'),
}

// ---- numbers -----------------------------------------------------------------------------------------------------------

export interface Fact { name: Text; value: number; show: string }
const n1 = (v: number) => (v >= 100 ? String(Math.round(v)) : String(Math.round(v * 10) / 10)), pct = (v: number) => `${Math.round(v * 100)}%`, sec = (v: number) => `${n1(v)}s`
/** The numbers worth showing for a tower; those that do nothing are left out. */
export function towerFacts(s: TowerStats): Fact[] {
  const cone = s.style === 'cone', out: Fact[] = []
  const add = (zh: string, en: string, value: number, show = n1(value)) => { out.push({ name: T(zh, en), value, show }) }
  if (cone) add('每秒伤害', 'Damage per second', s.dmg / s.reload)
  else add('伤害', 'Damage', s.dmg)
  if (s.shots < 100 && s.shots > 1) add('目标', 'Targets', s.shots)
  if (!cone) add('间隔', 'Reload', -s.reload, sec(s.reload))
  add('射程', 'Range', s.range)
  if (s.splash) add('爆炸半径', 'Blast', s.splash)
  if (s.pierce) add('穿透', 'Pierces', s.pierce)
  if (s.shards) add('小炸弹', 'Bomblets', s.shards)
  if (s.burn) add('燃烧每秒', 'Burn per second', s.burn)
  if (s.pool) add('火海', 'Burning ground', s.pool, sec(s.pool))
  if (s.slow) add('减速', 'Slows', s.slow, pct(s.slow))
  if (s.stun) add('震晕', 'Stuns', s.stun, sec(s.stun))
  if (s.weak) add('易伤', 'Weakens', s.weak, sec(s.weak))
  if (s.vsBig > 1) add('打巨兽', 'Against giants', s.vsBig, '×' + n1(s.vsBig))
  if (s.vsCover > 1) add('破盾', 'Against cover', s.vsCover, '×' + n1(s.vsCover))
  if (s.vsWard > 1) add('破护罩', 'Against wards', s.vsWard, '×' + n1(s.vsWard))
  if (s.vsAir > 1) add('打飞兵', 'Against flyers', s.vsAir, '×' + n1(s.vsAir))
  if (s.auraAtk) add('友军攻击', 'Troops strike', s.auraAtk, '+' + pct(s.auraAtk))
  if (s.auraHp) add('友军生命', 'Troops\' health', s.auraHp, '+' + pct(s.auraHp))
  if (s.auraBack) add('倒下后回营', 'Return to camp', s.auraBack, pct(s.auraBack))
  return out
}
export function campFacts(s: CampStats): Fact[] {
  const out: Fact[] = []
  const add = (zh: string, en: string, value: number, show = n1(value)) => { out.push({ name: T(zh, en), value, show }) }
  add('每批', 'Each batch', Math.round(s.batch), String(Math.round(s.batch)))
  add('出兵间隔', 'Every', -s.interval, sec(s.interval))
  add('驻营上限', 'Holds', Math.round(s.cap), String(Math.round(s.cap)))
  add('生命', 'Health', s.hp * (1 + s.guard))
  add('攻击', 'Attack', s.atk)
  add('奔跑', 'Speed', s.speed)
  if (s.charge) add('首次冲撞', 'First blow', s.charge, '+' + pct(s.charge))
  if (s.sweep) add('横扫', 'Sweeps', s.sweep)
  if (s.burst) add('倒下爆炸', 'Bursts for', s.burst)
  if (s.vsBig > 1) add('打巨兽', 'Against giants', s.vsBig, '×' + n1(s.vsBig))
  if (s.vsCover > 1) add('破盾', 'Against cover', s.vsCover, '×' + n1(s.vsCover))
  if (s.slow) add('减速', 'Slows', s.slow, pct(s.slow))
  if (s.back) add('倒下后回营', 'Return to camp', s.back, pct(s.back))
  return out
}
export const reaches = (s: TowerStats): Text => (s.ground && s.air ? T('地面和空中', 'Ground and air') : s.air ? T('只打空中', 'Air only') : T('只打地面', 'Ground only'))
