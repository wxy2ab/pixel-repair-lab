// Every word on the screen that does not belong to a level, a building or a unit.
import { aceStats } from './aces'
import type { AutoMode } from './autopilot'
import type { Command } from './tactics'
import type { CampStats, TowerStats } from './tech'
import type { AceKind, FoeKind, Text } from './types'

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
    gate: T('离敌军入口太近', 'Too close to the horde\'s gate'), foes: T('敌军正从这里跑过', 'The horde is running through here'), limit: T('同一种研究室最多两座', 'Two of each lab at most'), single: T('帅帐只能有一座', 'There can be only one command tent') },
  level: T('级', 'Lv'), upgrade: T('升级', 'Upgrade'), choose: T('选择发展方向', 'Choose a calling'), train: T('训练', 'Train'), sell: T('拆除', 'Sell'), sure: T('确定拆除？', 'Sell it?'), full: T('已满级', 'Fully grown'), raising: T('正在建造…', 'Going up…'),
  inside: T('营内', 'Inside'), parade: T('列队', 'On parade'), nextBatch: T('下一批', 'Next batch'), skyWait: T('先在营里备好，天上来了敌人才放出去', 'They wait inside until something flies in'), full2: T('满营待命', 'Ready and waiting'),
  study: T('研究', 'Study'), studying: T('正在研究', 'Studying'), known: T('已学会', 'Learnt'), needLab: T('需要研究室等级', 'Needs lab level'), elsewhere: T('另一座正在研究', 'Under study elsewhere'), faster: T('可以连点几项，它们会排队研究。升级后研究更快，还能学更深的课题', 'Tap several topics and they will wait in line. A higher level studies faster and unlocks deeper topics'),
  lineUp: T('排队', 'Queue'), lined: T('排队中', 'In line'), lineFull: T('排满了', 'Line full'), callOff: T('取消研究', 'Call off'),
  health: T('耐久', 'Condition'), raze: T('拆掉这段墙', 'Take this piece down'), wallSoon: T('敌军会撞上来，直到把它拆掉', 'The horde will batter it until it falls'),
  paused: T('暂停中', 'Paused'), begin: T('开战', 'To battle'), goOn: T('接着打', 'Carry on'), again: T('重新开始', 'Start over'), replay: T('再打一次', 'Play again'), next: T('下一关', 'Next level'), all: T('返回小游戏', 'All mini games'),
  won: T('守住了！', 'The core stands!'), lost: T('魔法核心碎了', 'The core has shattered'), endlessOver: T('大军终于冲垮了核心', 'The horde broke through at last'),
  slainBy: T('士兵撞掉 / 塔击倒', 'By troops / by towers'), trained: T('出兵', 'Trained'), peak: T('同场最多', 'Most at once'), leaked: T('冲到核心', 'Reached the core'), time: T('用时', 'Time'), heldTo: T('撑到', 'Held to wave'), best: T('最好纪录', 'Best'),
  tip: T('下次试试', 'Next time'), about: T('约', 'About'), minutes: T('分钟', 'min'), waves: T('波', 'waves'), gates: T('路', 'ways'), roster: T('这一关的敌军', 'In this horde'), how: T('怎么玩', 'How to play'),
  free: T('自由模式 · 无尽冲击', 'Free play · endless'), pick: T('地图', 'Map'), freeAbout: T('建筑全部开放。敌军一波强过一波，第 25 波起强得更快，每五波有首领带队。看你能撑到第几波。', 'Everything is open. Every wave is stronger than the last, and from wave 25 on they grow faster still, with a boss leading every fifth. See how far you get.'),
  gotIt: T('知道了', 'Got it'), skip: T('跳过教学', 'Skip the lesson'),
  auto: T('AI 托管', 'Autoplay'), autoAbout: T('随时可以插手，你的命令优先。', 'Your own orders come first.'),
  winded: T('号角还没蓄足气：上一波倒下七成，才吹得响', 'The horn is out of breath. Beat down seven in ten of the last wave first'), breath: T('蓄气', 'Breath'), bounty: T('悬赏', 'Bounty'), jammed: T('入口拥挤', 'Gate full'),
  orders: T('号令', 'Commands'), aimOrder: T('点一下战场', 'Tap the field'), noSally: T('民团从这里钻不出来', 'The tunnel cannot come up here'),
  stance: T('打法', 'Tactics'), toAll: T('所有兵营都这样打', 'Same for every camp'), lesson: T('去大学学会', 'Learn it at the university'), drill: T('除了「令行禁止」，都只有守塔、包抄和伏击的部队用得上，冲锋的顾不过来。', 'All but Swift orders are of use only to troops that hold, flank or lie in ambush. In a charge there is no time for them.'), flag: T('插旗定位置', 'Plant the flag'), unflag: T('收回军旗', 'Take the flag back'),
  aimFlag: T('点一下地面，这座兵营的士兵就在那里列阵', 'Tap the ground where these troops should draw up'), aimVerge: T('点一下路上哪一段，士兵就到那段路边等着', 'Tap a stretch of road, and they wait beside it'), bare: T('这段路边没有空地，伏兵藏不住，只能站在路上。换一段试试', 'No room beside this stretch of road, so nobody can hide there. Try another one'), flagBad: T('这里站不下人', 'No room to stand here'), flagged: T('按军旗的位置列阵', 'They draw up at the flag'), unflagged: T('士兵自己找地方列阵', 'They pick their own ground'),
  aces: T('能手', 'Specialists'), hire: T('请来', 'Call in'), skill: T('用技能', 'Use the skill'), free1: T('自动', 'Auto'), lead1: T('手动', 'By hand'),
  byHand: T('点地面就走过去，技能由你来放。', 'Goes where you tap. The skill is yours to use.'),
  court: T('请一次就够：倒下了，帐里免费再练一位。', 'Pay for each only once. When one falls, the tent trains the next for free.'),
  aimPit: T('点路上的空地，工兵跑过去挖坑', 'Tap open road and the sapper will dig a pit there'), pitBad: T('这里挖不了坑：离核心、入口、城墙、地雷和别的坑都要远一点', 'No pit here. Keep clear of the core, the gates, walls, mines and other pits'), pitGood: T('掉进去的都出不来，装满为止', 'Whoever falls in stays in, until it is full'), digs: T('正在挖坑', 'Digging'), digging: T('工兵正在挖坑', 'The sapper is digging already'),
  duckAce: T('能手脚下有红圈，快挪开！', 'Red circle under a specialist, move them away!'),
  food: T('军粮', 'Rations'), brink: T('敌军逼近水晶！', 'They are closing in on the crystal!'), raid: T('奇袭！', 'Raid!'), raids: T('奇袭', 'Raids'), rift: T('水晶裂了！', 'The crystal cracks!'),
  tricks: T('塔下 / 侧击 / 背袭 / 伏击', 'Under towers / flank / rear / ambush'), wholeCore: T('水晶完好无损，三星。', 'Not a crack in the crystal: three stars.'),
  duck: T('英雄脚下有红圈，马上要挨砸了，快躲开！', 'Red circle under the hero! A heavy blow is about to land there, get out!'),
  heroFell: T('英雄被撞倒了，过一会儿就回来', 'The hero was run over and will be back soon'), heroBack: T('英雄回来了', 'The hero is back'),
}
/** What the stand-in can take over: its full name, a short one for the button, and what is left to the player. */
export const AUTO: { [mode in AutoMode]: { name: Text; short: Text; about: Text } } = {
  off: { name: T('自己指挥', 'Off'), short: T('AI 托管', 'Autoplay'), about: T('建设和英雄都听你的。', 'You give all the orders.') },
  all: { name: T('全托管', 'Full autoplay'), short: T('全托管', 'Full auto'), about: T('AI 负责建设，带英雄和能手，守得稳的时候还会提前吹号。你可以坐着看。', 'The AI builds, leads the hero and the specialists, and blows the horn early when the line is safe.') },
  build: { name: T('只托管建设', 'Building only'), short: T('托管建设', 'Building'), about: T('AI 造塔、开兵营、升级、研究，你来带英雄、吹号角。', 'The AI does the building, you lead the hero and blow the horn.') },
  hero: { name: T('只托管英雄', 'Hero only'), short: T('托管英雄', 'Hero'), about: T('AI 带英雄筑墙、埋雷、打飞兵，你来建设。', 'The AI leads the hero, you do the building.') },
}
export const SAY = {
  auto: (mode: AutoMode): Text => (mode === 'off' ? T('托管已关闭，全由你指挥', 'Autoplay is off. You are in command') : T(`${AUTO[mode].name.zh}：${AUTO[mode].about.zh}`, `${AUTO[mode].name.en}. ${AUTO[mode].about.en}`)),
  wave: (n: number): Text => T(`第 ${n} 波`, `Wave ${n}`),
  harder: (name: Text): Text => T(`挑战${name.zh}档`, `Play on ${name.en}`),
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
  bounty: (n: number): Text => T(`号角响了！这一波挂着 ${n} 金悬赏，打完就发`, `The horn sounds! ${n} gold on their heads, paid when the wave is beaten`),
  dared: (n: number): Text => T(`AI 看局势稳得住，提前吹号！这一波挂着 ${n} 金悬赏`, `The line is safe, so the AI blows the horn early. ${n} gold on their heads`),
  /** The specialists: called for the first time, out of the tent, fallen, and what one more level of the tent is good for. */
  hired: (name: Text, seconds: number): Text => T(`${name.zh}正在赶来，${seconds} 秒后出帐`, `${name.en}: out of the tent in ${seconds}s`),
  joins: (name: Text, skill: Text): Text => T(`${name.zh}到了：${skill.zh}`, `${name.en} is here: ${skill.en}`),
  fell: (name: Text, seconds: number): Text => T(`${name.zh}倒下了，下一位 ${seconds} 秒后出帐`, `${name.en} has fallen. The next one comes in ${seconds}s`),
  away: (name: Text, seconds: number): Text => T(`${name.zh}还在帐里，${seconds} 秒后出来`, `${name.en}: still in the tent for ${seconds}s`),
  inside: (seconds: number): Text => T(`还在帐里，${seconds} 秒后出来。`, `Still in the tent for ${seconds}s.`),
  gone: (name: Text): Text => T(`${name.zh}倒下了。帅帐没了，补不了人`, `${name.en} has fallen, and without the tent nobody can follow`),
  led: (name: Text, manual: boolean): Text => (manual ? T(`${name.zh}改为手动：点地面走位，技能你来放`, `${name.en}: you lead now, and the skill is yours to use`) : T(`${name.zh}改为自动`, `${name.en} is on their own again`)),
  purse: (n: number): Text => T(`悬赏到手 +${n}`, `Bounty paid: +${n}`),
  food: (n: number, of: number): Text => T(`军粮 ${n}/${of}`, `Rations ${n}/${of}`),
  hungry: (of: number, slow: number): Text => T(`军粮只够 ${of} 座兵营，所有兵营练兵都慢了 ${slow}%`, `Rations feed ${of} camps, so every camp trains ${slow}% slower`),
  oneTooMany: (of: number): Text => T(`军粮只够 ${of} 座兵营，再造一座，大家都练得慢`, `Rations feed ${of} camps. One more slows them all down`),
  aims: (towers: number): Text => (towers ? T(`${towers} 座塔够得着`, `${towers} towers in reach`) : T('没有塔够得着', 'No tower reaches it')),
  teaches: (order: string) => T(`教会部队「${order}」。`, `Teaches the troops “${order}”. `),
  sally: (n: number, seconds: number): Text => T(`${n} 人，打 ${seconds} 秒`, `${n} men for ${seconds}s`),
  rests: (name: Text, seconds: number): Text => T(`${name.zh}还要歇 ${seconds} 秒`, `${name.en}: ready in ${seconds}s`),
  ordered: (name: Text, n: number): Text => T(`${n} 座兵营都改成${name.zh}`, `${name.en}: ${n} camps`),
  /** Where somebody comes in: at a gate, or on the path through the brush on one side. */
  entry: (n: number, gates: number, left: boolean): Text => (n < gates ? T(`${n + 1} 号口`, `Gate ${n + 1}`) : left ? T('左侧小路', 'The left path') : T('右侧小路', 'The right path')),
  raid: (n: number, name: Text, place: Text, seconds: number): Text => T(`${place.zh}，${n} 名${name.zh}，${seconds} 秒后杀到`, `${place.en}: ${n} × ${name.en} in ${seconds}s`),
  raidChip: (place: Text, seconds: number): Text => T(`奇袭 ${place.zh} · ${seconds} 秒`, `Raid · ${place.en} · ${seconds}s`),
  breach: (place: Text, n: number): Text => T(`${place.zh}漏得最多，放过了 ${n} 名敌人。`, `${place.en} let the most through: ${n}. `),
  rift: (left: number): Text => (left ? T('冲击波震翻了四周的敌军。再裂一次，就只剩一颗星', 'The blast throws the horde back. One more crack leaves a single star') : T('冲击波又挡了一次。水晶再也撑不住下一击了！', 'The blast buys one last chance. The crystal cannot take another blow!')),
  cracks: (list: { wave: number; name: Text }[]): Text => T(`水晶裂了 ${list.length} 道：${list.map(o => `第 ${o.wave} 波的${o.name.zh}`).join('、')}。`, `The crystal cracked ${list.length === 1 ? 'once' : 'twice'}: ${list.map(o => `${o.name.en} in wave ${o.wave}`).join(', ')}.`),
  windfall: (n: number): Text => T(`水晶送来金币 +${n}`, `The crystal gives you +${n} gold`),
}

/** How to play, for the start and pause cards. */
export const HOW: Text[] = [
  T('从下方选建筑，放在任何空地上。绿色轮廓不挡路，黄色会让敌军绕行，红色会被冲垮。', 'Pick a building below and place it on any open ground. Green is off the road, yellow makes the horde go around, red gets trampled.'),
  T('士兵自己会打，怎么打由你定：点开兵营，选冲锋、守塔、包抄或伏击。迎头硬撞是一换一，学了战术也用不上。从侧面和背后打才划算，长枪和盾牌都挡不住。', 'Troops fight on their own, but how is up to you: open a camp and pick charge, hold, flank or ambush. Head on they trade one for one, and no tactics help them. From the side or from behind they get far more, pikes and shields or not.'),
  T('三道号令要你亲自下：集火让塔打同一处，擂鼓让全军发狠，民团从地道钻出来堵缺口。用过一次要歇一会儿。', 'Three commands are yours to give: focus fire turns the towers on one spot, war drums drive the whole army on, and militia climb out of a tunnel to plug a gap. Each needs a rest afterwards.'),
  T('两波之间可能杀来一支奇袭队，专挑没人守的一路，身上也没几个钱。警报一响还有九秒：插旗调兵、派英雄、唤民团，都来得及。', 'Between two waves a raid may slip in where nobody stands guard, and there is little gold on it. The alarm gives you nine seconds: move a flag, send the hero or call the militia.'),
  T('点地面指挥英雄。他会射飞兵、筑城墙、埋地雷，但别让他站在冲锋的路上。', 'Tap the ground to send the hero. He shoots flyers, builds walls and lays mines, but keep him out of the charge.'),
  T('后期能建帅帐，请来四位能手：工兵挖陷阱，战鼓手鼓舞士气，教官加快练兵，工程师让所有塔更强。每种只有一位，倒下了才补新的。他们自己会用技能；点头像可以换成手动。', 'Late on you can build the command tent for four specialists: the sapper digs pits, the drummer rallies the troops, the drill sergeant speeds up the camps and the engineer makes every tower stronger. There is one of each, and the next only comes when the last has fallen. They use their skills alone, or tap a portrait and take them by the hand.'),
  T('号角靠击倒敌人蓄气。提前吹响，下一波的头上就挂了悬赏，打完这波才发，漏进来的不算。', 'The war horn gets its breath back as foes fall. Blow it early and the next wave carries a bounty, paid when the wave is beaten, less for everyone who got through.'),
  T('军粮只够 8 座兵营，再多大家都练得慢。与其多造，不如升级，去大学学战术。', 'Rations feed 8 camps, and more of them slow all of them down. Upgrade the ones you have and study tactics at the university.'),
  T('水晶会裂两次，每次的冲击波都能震翻四周的敌军，也会丢掉一颗星。', 'The crystal cracks twice before it breaks. Each blast throws the horde back and costs you a star.'),
  T('敌军不会绕开城墙，会整队撞上来，拆掉再走。墙要筑在塔打得到的地方，趁他们挤在墙前多打几轮。', 'The horde never goes around a wall. It slams into it, tears it down and runs on, so build it where your towers reach.'),
  T('忙不过来就开「AI 托管」：全交给它，或者只让它管建设、只带英雄。随时可以插手。', 'Short of hands? Autoplay takes over everything, only the building or only the hero, and you can step in at any time.'),
  T('盾阵、护罩和战车打破以前，里面的敌人伤不到。', 'Nobody behind shields, wards or vehicles is hurt until those break.'),
  T('地上亮起红圈，就是有重击要砸下来了。圈里的士兵、英雄、城墙和建筑全会挨打，趁巨怪抬手先打断它，或者躲开。', 'A red circle means a heavy blow is about to land. Soldiers, hero, walls and buildings inside it all suffer, so stun the giant while it winds up or get away.'),
  T('工坊和大学的研究可以排队。点下去就付钱，撤回全额退款。', 'Studies line up in the workshop and the university. You pay at once and get all of it back when you call one off.'),
]
/** The commands again, short enough for a round button. */
export const CALLED: Record<Command, Text> = { focus: T('集火', 'Focus'), drums: T('擂鼓', 'Drums'), militia: T('民团', 'Militia') }
/** What the specialists can do, just as short. */
export const FEATS: Record<AceKind, Text> = { sapper: T('陷阱', 'Pit'), tambour: T('士气', 'Rally'), sergeant: T('操练', 'Drill'), engineer: T('黄金', 'Golden') }
/** Shown instead of the keys where there is only a finger to play with. */
export const FINGERS = T('单指拖动地图，双指缩放。选好建筑后点地面放下轮廓，可以拖着挪，再点一下或按对勾就开工。号令按一下，再点战场就生效。能手的头像点一下选中，再点一下用技能。建造栏挡住视线时，点它右上角的箭头收起来。', 'Drag to move the map and pinch to zoom. With a building picked, tap the ground to set its outline down, drag it about, then tap it again or press the tick to build. For a command, press it and tap the field. Tap a specialist\'s portrait to pick them, and again to use the skill. The arrow at the corner of the build bar folds it out of your way.')
export const KEYS: [string, Text][] = [
  ['WASD', T('英雄移动', 'Move the hero')], ['← ↑ ↓ →', T('移动镜头', 'Move the camera')], ['Q / E', T('切换建造栏', 'Switch build tab')], ['1–9', T('选建筑', 'Pick a building')], ['B', T('收起 / 展开建造栏', 'Fold / open the build bar')],
  ['Z / C / V', T('集火 / 擂鼓 / 民团', 'Focus fire / drums / militia')], ['J / K / L / N', T('工兵 / 战鼓手 / 教官 / 工程师的技能', 'Skills: sapper / drummer / sergeant / engineer')], ['Space', T('吹号角，提前来袭', 'Blow the horn for the next wave')], ['F / H', T('看前线 / 看英雄', 'Find the front / the hero')], ['U / X', T('升级 / 拆除', 'Upgrade / sell')], ['T', T('AI 托管', 'Autoplay')], ['P', T('暂停', 'Pause')],
]

/** What to do about each kind of foe. */
export const COUNTER: { [kind in FoeKind]: Text } = {
  grunt: T('别拿人命迎头去填：包抄从两侧卷进去最划算，再用箭塔和火焰塔收拾漏网的。', 'Do not trade lives head on. Flanking rolls them up from both sides, with arrow and flame towers for the rest.'),
  runner: T('跑得快，专钻空子：核心旁边留一座守塔的兵营和一座箭塔，远处的兵营包抄。', 'Quick and good at finding gaps: keep a camp on hold and an arrow tower by the core, and let the camps further out flank.'),
  pikeman: T('别让士兵迎头撞枪阵：把兵营的打法换成包抄或伏击，或者等在塔后，先让箭塔、火焰塔和炸弹塔来打。', 'Do not run into the points. Order a camp to flank or to lie in ambush, or hold behind your towers and leave them to arrows, flames and bombs.'),
  bomber: T('让它在远处爆：炮塔、炸弹塔一轰就是一串，别让士兵挤成一堆去迎。', 'Set it off far away: one shell into the pack blows up a whole row. Do not meet it in a dense crowd.'),
  hurler: T('射得远、身子薄：放过去再伏击，从背后扑上来他们来不及扔斧头。火焰塔和炸弹塔也够得着。', 'Long reach, thin skin: let them pass and spring an ambush, and flame and bomb towers do the rest.'),
  berserker: T('别用小兵迎头去填：从背后伏击，或者用冰霜雷定住，再让炮塔和神射塔打。', 'Do not feed it footmen head on. Strike from ambush, or freeze it and let cannons and longbows work.'),
  legion: T('盾牌只挡正面：派兵包抄，绕到侧面去打。要正面砸开，炮塔和炸弹塔最狠。', 'Shields only cover the front, so go round them and flank. To break them head on use cannons and bombs.'),
  acolyte: T('先打破护罩：魔法塔和圣光塔最快，伏击从背后扑上去也很疼。', 'Break the ward first. Magic and holy towers do it fastest, and an ambush from behind hurts as well.'),
  rider: T('用城墙绊住冲锋，再从两侧包抄。', 'Trip the charge with a wall, then flank it.'),
  brute: T('正面顶不住：放过去再伏击，或者用冰霜雷拖慢他们，让炮塔多打几轮。', 'Too strong to meet head on. Ambush them from behind, or slow them with frost mines so the cannons get more shots.'),
  drummer: T('先敲掉战鼓：神射塔和炮塔点名，鼓一停，周围的敌军就慢下来。', 'Silence the drum first with longbows and cannons, and everyone around it slows down.'),
  necromancer: T('尽快放倒法师：骑士直冲过去，或者用神射塔点名。', 'Take the caster out fast: ride it down with knights or pick it off with longbows.'),
  skeleton: T('骷髅一碰就散，真正要打的是后面的亡灵法师。', 'Skeletons fall apart at a touch. The one to stop is the necromancer behind them.'),
  ogre: T('大棒会扫倒一片：神射塔、攻城炮远远招呼，士兵从侧面和背后围上去，魔法机械能正面顶住。', 'Its club clears a whole row, so use longbows and siege guns from afar, and come at it from the side or from behind. Constructs can hold it.'),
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
/** What the command tent makes of its people at a level. */
export function tentFacts(level: number): Fact[] {
  const drum = aceStats('tambour', level), pit = aceStats('sapper', level), first = aceStats('tambour', 1), times = (v: number) => '×' + Math.round(v * 100) / 100
  const add = (zh: string, en: string, value: number, show: string): Fact => ({ name: T(zh, en), value, show })
  return [
    add('技能时长', 'Skills last', drum.last, sec(drum.last)), add('休整', 'Rest', -drum.wait, times(drum.wait / first.wait)), add('坑能装', 'A pit holds', pit.room, String(pit.room)),
    add('能手生命', 'Their health', drum.hp, times(drum.hp / first.hp)), add('补人用时', 'Next one in', -drum.train, times(drum.train / first.train)),
  ]
}
export const reaches = (s: TowerStats): Text => (s.ground && s.air ? T('地面和空中', 'Ground and air') : s.air ? T('只打空中', 'Air only') : T('只打地面', 'Ground only'))
