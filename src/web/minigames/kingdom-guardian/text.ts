// Every word on the screen that does not belong to a level, a building or a unit.
import type { AutoMode } from './autopilot'
import type { Foresight, Deed } from './maneuvers'
import type { Command } from './tactics'
import type { CampStats, TowerStats } from './tech'
import type { FoeKind, Text } from './types'

const T = (zh: string, en: string): Text => ({ zh, en })

export const TEXT = {
  field: T('3D 战场。点建筑可以升级，点敌阵看它怕什么，点地面让英雄走过去，拖动平移，滚轮或双指缩放。', '3D battlefield. Tap a building to upgrade it, tap a block of the horde to see what beats it, tap the ground to send the hero, drag to pan, wheel or pinch to zoom.'),
  loading: T('正在集结两军…', 'Mustering both armies…'),
  noGl: T('这台设备打不开 3D 画面。', 'This device cannot show the 3D battlefield.'),
  core: T('魔法水晶', 'Magic crystal'), gold: T('金币', 'Gold'), wave: T('波次', 'Wave'), foes: T('敌军', 'Horde'), allies: T('我军', 'Troops'), slain: T('歼敌', 'Slain'),
  callWave: T('提前来袭', 'Call wave'), firstWave: T('马上开战', 'Bring them on'), lastWave: T('最后一波', 'Final wave'), startWaves: T('敌军可以来了', 'Let them come'),
  coming: T('下一波', 'Next wave'), sound: T('游戏音效', 'Game sound'), speed: T('速度', 'Speed'), pause: T('暂停', 'Pause'), resume: T('继续', 'Resume'), close: T('关闭', 'Close'), cancel: T('取消', 'Cancel'),
  view: T('换视角', 'Change the view'), views: { chief: T('俯瞰全场', 'From above'), hero: T('跟着英雄', 'Behind the hero'), front: T('站到最前线', 'In the front line') }, roads: T('显示敌军路线', 'Show the horde\'s road'), zoomIn: T('放大', 'Zoom in'), zoomOut: T('缩小', 'Zoom out'), map: T('小地图', 'Map'),
  hero: T('英雄', 'Hero'), heroAway: T('英雄复活中', 'The hero is recovering'), seconds: T('秒', 's'),
  tabs: { towers: T('防御塔', 'Towers'), camps: T('兵营', 'Camps'), sky: T('空军', 'Air'), labs: T('研究', 'Labs'), hero: T('英雄', 'Hero') },
  build: T('建造', 'Build'), fold: T('收起建造栏', 'Fold the build bar away'), unfold: T('展开建造栏', 'Open the build bar'), order: T('开工', 'Go'), locked: T('去大学解锁', 'Study it at the university'),
  aimWall: T('点一下堵住整条路，或拖出一段城墙', 'Tap to wall off the road, or drag a line'), aimMine: T('点路面埋雷，英雄会跑过去', 'Tap the road and the hero will lay a mine there'), aimBuild: T('点空地放下', 'Tap open ground to place it'),
  noGold: T('金币不够', 'Not enough gold'), poor: T('金币用完了，英雄停下了', 'Out of gold, so the hero stopped'),
  wallLimit: T('城墙段数到上限了，可以去大学加筑墙队', 'No more wall segments. The university can add crews'), mineLimit: T('地雷到上限了', 'No more mines for now'), mineBad: T('这里埋不了雷', 'No mine can go here'), wallBad: T('这里筑不了墙', 'No wall can go here'),
  clear: T('不挡路，小兵不会理它', 'Off the road: small foes will ignore it'), detour: T('敌军会绕开这里', 'The horde will go around this spot'), crushed: T('挡住了必经之路，会被冲垮！', 'In the only way: it will be trampled!'),
  why: { edge: T('太靠边了', 'Too close to the edge'), water: T('水面和山石上不能建', 'Not on water or rock'), taken: T('这里已经有东西了', 'Something already stands here'), core: T('离魔法水晶太近', 'Too close to the crystal'),
    gate: T('离敌军入口太近', 'Too close to the horde\'s gate'), foes: T('敌军正从这里跑过', 'The horde is running through here'), limit: T('同一种研究室最多两座', 'Two of each lab at most') },
  level: T('级', 'Lv'), upgrade: T('升级', 'Upgrade'), choose: T('选择发展方向', 'Choose a calling'), train: T('训练', 'Train'), sell: T('拆除', 'Sell'), sure: T('确定拆除？', 'Sell it?'), full: T('已满级', 'Fully grown'), raising: T('正在建造…', 'Going up…'),
  inside: T('营内', 'Inside'), parade: T('列队', 'On parade'), nextBatch: T('下一批', 'Next batch'), skyWait: T('先在营里备好，天上来了敌人才放出去', 'They wait inside until something flies in'), full2: T('满营待命', 'Ready and waiting'),
  study: T('研究', 'Study'), studying: T('正在研究', 'Studying'), known: T('已学会', 'Learnt'), needLab: T('需要研究室等级', 'Needs lab level'), elsewhere: T('另一座正在研究', 'Under study elsewhere'), faster: T('可以连点几项，它们会排队研究。升级后研究更快，还能学更深的课题', 'Tap several topics and they will wait in line. A higher level studies faster and unlocks deeper topics'),
  lineUp: T('排队', 'Queue'), lined: T('排队中', 'In line'), lineFull: T('排满了', 'Line full'), callOff: T('取消研究', 'Call off'),
  health: T('耐久', 'Condition'), raze: T('拆掉这段墙', 'Take this piece down'), wallSoon: T('敌军会撞上来，直到把它拆掉', 'The horde will batter it until it falls'),
  paused: T('暂停中', 'Paused'), begin: T('开战', 'To battle'), goOn: T('接着打', 'Carry on'), again: T('重新开始', 'Start over'), replay: T('再打一次', 'Play again'), next: T('下一关', 'Next level'), all: T('返回小游戏', 'All mini games'),
  won: T('守住了！', 'The crystal stands!'), lost: T('魔法水晶碎了', 'The crystal has shattered'), endlessOver: T('大军终于冲垮了水晶', 'The horde broke through at last'),
  slainBy: T('士兵击倒 / 塔击倒', 'By troops / by towers'), trained: T('出兵', 'Trained'), peak: T('同场最多', 'Most at once'), leaked: T('冲到水晶', 'Reached the crystal'), time: T('用时', 'Time'), heldTo: T('撑到', 'Held to wave'), best: T('最好纪录', 'Best'),
  tip: T('下次试试', 'Next time'), about: T('约', 'About'), minutes: T('分钟', 'min'), waves: T('波', 'waves'), gates: T('路', 'ways'), roster: T('这一关的敌军', 'In this horde'), how: T('怎么玩', 'How to play'),
  free: T('自由模式 · 无尽冲击', 'Free play · endless'), pick: T('地图', 'Map'), freeAbout: T('建筑和军令全部开放。敌军一波强过一波，第 25 波起强得更快，每五波有首领带队。看你能撑到第几波。', 'Every building and every command is open. Each wave is stronger than the last, and from wave 25 on they grow faster still, with a boss leading every fifth. See how far you get.'),
  coach: T('军师', 'Coach'), gotIt: T('知道了', 'Got it'), skip: T('跳过教学', 'Skip the lesson'),
  auto: T('AI 托管', 'Autoplay'), autoAbout: T('随时可以插手，你的命令优先。', 'Your own orders come first.'),
  winded: T('号角还没蓄足气：上一波倒下七成，才吹得响', 'The horn is out of breath. Beat down seven in ten of the last wave first'), breath: T('蓄气', 'Horn'), bounty: T('悬赏', 'Bounty'), jammed: T('入口拥挤', 'Gate full'),
  orders: T('军令台', 'Command table'), aimOrder: T('点一下战场', 'Tap the field'), aimFeat: T('在敌阵上按住，拖出进攻方向，松手发令', 'Press on a block, draw the direction and let go'),
  nobody: T('附近没有能调动的队伍，先让士兵靠过来', 'No troops near enough to take part'), nothing: T('这附近没有能下手的敌阵', 'There is no block here to take on'), letGo: T('松手发令，拖回军令台就取消', 'Let go to give the order, drag back to call it off'), keyGo: T('松开按键发令，Esc 取消', 'Let go of the key to give the order, Esc calls it off'),
  form: T('阵形', 'Formation'), formAuto: T('自动', 'Auto'), formAutoAbout: T('队伍按打法自己列阵。学会「临阵变阵」以后，还会看对手来变。', 'They form up as their tactics ask for. Once “Quick thinking” is learnt they also look at who is coming.'), good: T('克制', 'Beats'), bad: T('害怕', 'Fears'),
  trio: T('三才小队', 'Bands of three'), trioAbout: T('一人举盾，一人主攻，一人等破绽', 'One shield, one blade, one waiting for the gap'), arms: T('兵器', 'Weapon'), scouts: T('斥候来报', 'The scouts report'), answer: T('对策', 'Answer'), wears: T('摆着', 'Drawn up in a'), shutIn: T('围在里面，够不着人', 'Shut in, reaching nobody'),
  order2: T('下令', 'Order'), nerve: T('士气', 'Courage'), beaten: T('怕它的', 'Weak against it'), beaters: T('克它的', 'Strong against it'), prey: T('克', 'Beats'), dread: T('怕', 'Fears'), ringed: T('敌人绕到背后，围住了我们的人！', 'They have shut some of ours in!'), brokeOut: T('他们冲破了包围！先用却月把他们拦停，再去围', 'They broke out of the ring! Bring them to a stand with a half moon first'),
  bestPlace: T('这里最合适，想换地方就点战场', 'This is the best place. Tap the field to choose another'), snapped: T('冲垮了！', 'Broken through!'), hallBack: T('返回战役', 'All battles'),
  followUp: T('趁乱再来一招！', 'Follow it up!'), north: T('转回正面', 'Turn the view back'), boss: T('首领', 'Chief'),
  chain: T('连环', 'Chain'), quality: T('画质', 'Picture'), qualities: [T('流畅', 'Fast'), T('标准', 'Medium'), T('高', 'High'), T('最高', 'Best')], settings: T('设置', 'Settings'), restarts: T('换画质会重新布置战场，进度不变', 'The field is set up again, and the battle goes on'),
  report: T('战报', 'Report'), odds: T('最大兵力差', 'Longest odds'), split: T('劈开敌阵', 'Blocks split'), rings: T('围住', 'Shut in'), felled: T('拽倒巨人', 'Giants felled'), routed: T('击溃', 'Routed'), yielded: T('投降', 'Surrendered'), longest: T('最长连环', 'Longest chain'), openings: T('破绽一击', 'Openings struck'), finest: T('最漂亮的一仗', 'Finest hour'), people: T('人', ''),
  hall: T('王国守护', 'Kingdom Guardian'), noSally: T('民团从这里钻不出来', 'The tunnel cannot come up here'),
  stance: T('打法', 'Tactics'), toAll: T('所有兵营都这样打', 'Same for every camp'), lesson: T('去大学学会', 'Learn it at the university'), drill: T('阵法对谁都管用。塔下协防、交叉火网、两翼包抄、伏兵四起和据险而守，要守塔、包抄或伏击的部队才用得上，冲锋的顾不过来。', 'Formations serve everybody. Under the towers, Crossfire, Pincer, Ambush and Hold the pass are of use only to troops that hold, flank or lie in ambush. In a charge there is no time for them.'), flag: T('插旗定位置', 'Plant the flag'), unflag: T('收回军旗', 'Take the flag back'),
  aimFlag: T('点一下地面，这座兵营的士兵就在那里列阵', 'Tap the ground where these troops should draw up'), aimVerge: T('点一下路上哪一段，士兵就到那段路边等着', 'Tap a stretch of road, and they wait beside it'), bare: T('这段路边没有空地，伏兵藏不住，只能站在路上。换一段试试', 'No room beside this stretch of road, so nobody can hide there. Try another one'), flagBad: T('这里站不下人', 'No room to stand here'), flagged: T('按军旗的位置列阵', 'They draw up at the flag'), unflagged: T('士兵自己找地方列阵', 'They pick their own ground'),
  food: T('军粮', 'Rations'), brink: T('敌军逼近水晶！', 'They are closing in on the crystal!'), raid: T('奇袭！', 'Raid!'), rift: T('水晶裂了！', 'The crystal cracks!'),
  tricks: T('塔下 / 侧击 / 背袭 / 伏击', 'Under towers / flank / rear / ambush'), wholeCore: T('水晶完好无损，三星。', 'Not a crack in the crystal: three stars.'),
  duck: T('英雄脚下有红圈，马上要挨砸了，快躲开！', 'Red circle under the hero! A heavy blow is about to land there, get out!'),
  heroFell: T('英雄被撞倒了，过一会儿就回来', 'The hero was run over and will be back soon'), heroBack: T('英雄回来了', 'The hero is back'),
}
/** What the stand-in can take over: its full name, a short one for the button, and what is left to the player. */
export const AUTO: { [mode in AutoMode]: { name: Text; short: Text; about: Text } } = {
  off: { name: T('自己指挥', 'Off'), short: T('AI 托管', 'Autoplay'), about: T('建设、军令和英雄都听你的。', 'You give all the orders.') },
  all: { name: T('全托管', 'Full autoplay'), short: T('全托管', 'Full auto'), about: T('AI 建设、发军令、带英雄，你可以坐着看。', 'The AI builds, gives the commands and leads the hero.') },
  build: { name: T('只托管建设', 'Building only'), short: T('托管建设', 'Building'), about: T('AI 造塔、开兵营、升级、研究，你专心指挥军阵。', 'The AI does the building, you give the commands and lead the hero.') },
  hero: { name: T('只托管英雄', 'Hero only'), short: T('托管英雄', 'Hero'), about: T('AI 带英雄筑墙、埋雷、打飞兵，建设和军令归你。', 'The AI leads the hero, you build and give the commands.') },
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
  bounty: (n: number): Text => T(`号角响了！这一波挂着 ${n} 金悬赏，打完就发`, `The horn sounds! ${n} gold on their heads, paid when the wave is beaten`),
  purse: (n: number): Text => T(`悬赏到手 +${n}`, `Bounty paid: +${n}`),
  food: (n: number, of: number): Text => T(`军粮 ${n}/${of}`, `Rations ${n}/${of}`),
  hungry: (of: number, slow: number): Text => T(`军粮只够 ${of} 座兵营，所有兵营练兵都慢了 ${slow}%`, `Rations feed ${of} camps, so every camp trains ${slow}% slower`),
  oneTooMany: (of: number): Text => T(`军粮只够 ${of} 座兵营，再造一座，大家都练得慢`, `Rations feed ${of} camps. One more slows them all down`),
  aims: (towers: number): Text => (towers ? T(`${towers} 座塔够得着`, `${towers} towers in reach`) : T('没有塔够得着', 'No tower reaches it')),
  teaches: (order: string) => T(`教会部队「${order}」。`, `Teaches the troops “${order}”. `),
  sally: (n: number, seconds: number): Text => T(`${n} 人，打 ${seconds} 秒`, `${n} men for ${seconds}s`),
  /** Who would take part in a manoeuvre, and against whom. */
  powder: (n: number) => T(`附近有 ${n} 名爆弹小魔，冲进去会被炸`, `${n} powder imps are close by: running into them ends badly`),
  feat: ({ heads, target, why, need }: Foresight, name?: Text): Text => (why ? TEXT[why] : target && name && need ? heads < need ? T(`要 ${need} 人才拽得倒${name.zh}，附近只有 ${heads} 人`, `It takes ${need} to pull the ${name.en.toLowerCase()} down, and only ${heads} are near`) : T(`${heads} 人甩绳钩，能把${name.zh}拽倒`, `${heads} of ours can pull the ${name.en.toLowerCase()} down with ropes`) : target && name ? T(`${heads} 人对 ${target.count} 名${name.zh}`, `${heads} of ours against ${target.count} × ${name.en}`) : T(`${heads} 人就位，等敌人来`, `${heads} of ours take their places and wait`)),
  /** The same for a block of the horde that the player has tapped. */
  block: (n: number, name: Text): Text => T(`${n} 名${name.zh}`, `${n} × ${name.en}`),
  split: (n: number): Text => T(`${n} 人的敌阵被劈成两半，分头去围`, `A block of ${n} is cut in two. Take the halves one by one`),
  shut: (n: number, m: number): Text => (m ? T(`${n} 人被围在圈里，只有 ${m} 人能还手`, `${n} are shut in, and only ${m} can strike back`) : T(`${n} 人被围在圈里，谁也还不了手`, `${n} are shut in, and none of them can strike back`)),
  felled: (n: number, name: Text): Text => T(`${n} 人拽倒${name.zh}，趁它躺着一拥而上`, `${n} hands pulled the ${name.en.toLowerCase()} down. Rush in while it lies there`),
  /** How many it takes, for the card of a giant; more after every fall. */
  hands: (n: number, again: boolean): Text => (again ? T(`它学乖了，这回要 ${n} 人才拽得倒`, `It has learnt: now it takes ${n} to pull it down`) : T(`${n} 人甩绳钩就能拽倒它`, `${n} with ropes can pull it down`)),
  wings: (n: number): Text => T(`${n} 人撞进 V 字，三面挨打`, `${n} ran into the V and are struck from three sides`),
  stood: (n: number): Text => T(`${n} 人背靠背死守，来多少挡多少`, `${n} make their stand, however many come`),
  rout: (n: number, name: Text): Text => T(`${n} 名${name.zh}扔下兵器逃跑了`, `Routed: ${n} × ${name.en}`),
  yield: (n: number): Text => T(`${n} 人跪地投降`, `${n} went down on their knees`),
  fervour: (n: number): Text => T(`${n} 连环！全军士气大振`, `A chain of ${n}! The whole army takes heart`),
  finest: (deed: Deed, ours: number, foes: number, wave: number): Text => T(`第 ${wave} 波，${ours} 人${DEEDS[deed].zh}，对手 ${foes} 人`, `Wave ${wave}: ${ours} of ours ${DEEDS[deed].en} ${foes}`),
  odds: (n: number): Text => T(`1 人对 ${Math.round(n * 10) / 10} 人`, `1 to ${Math.round(n * 10) / 10}`),
  /** What a camp without orders of its own is drawn up in right now. */
  byItself: (name: Text): Text => T(`自动 · 现在是${name.zh}`, `Auto · now a ${name.en.toLowerCase()}`),
  /** Those shut in and unable to strike, for the bar on top. */
  helpless: (n: number): Text => T(`${n} 名敌人围在里面，够不着人`, `${n} of them are shut in and reach nobody`),
  fled: (n: number, name: Text): Text => T(`${n} 名${name.zh}溃逃`, `${n} × ${name.en} on the run`),
  arranged: (name: Text): Text => T(`改列${name.zh}`, `Now in formation: ${name.en}`),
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

/** What a manoeuvre did, in the report at the end. */
export const DEEDS: Record<Deed, Text> = { split: T('劈开敌阵', 'cut through'), ring: T('合围敌阵', 'shut in'), wings: T('张开飞翼合拢', 'closed the wings on'), moon: T('却月死守', 'made a stand against'), rout: T('打崩敌阵', 'broke'), topple: T('拽倒巨人', 'pulled down') }
/** The titles that fly across the screen. */
export const FEATS: Record<Deed | 'yield', Text> = { split: T('破阵！', 'Split!'), ring: T('合围！', 'Surrounded!'), wings: T('两翼合拢！', 'Wings closed!'), moon: T('却月阵成！', 'They stand!'), rout: T('溃逃！', 'Rout!'), topple: T('巨人倒了！', 'Down it comes!'), yield: T('投降！', 'Surrender!') }
/** Short names of the links in a chain. */
export const LINKS: Record<Deed, Text> = { split: T('破阵', 'Split'), ring: T('合围', 'Ring'), wings: T('飞翼', 'Wings'), moon: T('却月', 'Stand'), rout: T('击溃', 'Rout'), topple: T('拽倒', 'Topple') }

/** How to play, for the start and pause cards. */
export const HOW: Text[] = [
  T('敌军人多，取胜靠军阵。右下角的军令台有四种：点一下，附近的队伍就去打最合适的敌阵；从按钮拖到战场，目标由你挑。按住按钮不放，再到战场上按下、拖出方向，连从哪边进攻都能定。', 'They are many, so win by formation. The table at the bottom right has four of them. Tap one and the troops nearby take on the best target. Drag from the button to the field to pick the target yourself. Or hold the button, then press on the field and draw the way they should strike.'),
  T('锥形冲锋凿穿敌阵，劈成两半好分头收拾。长蛇包围绕着敌阵盘一圈，里层的敌人够不着你，外层的要同时应付好几个。', 'A wedge drives through a block and leaves two halves to deal with one by one. A snake winds round a block: those inside cannot reach you, and each of those outside has several of yours at him.'),
  T('飞翼张成 V 字，等敌阵撞进来再合拢，三面夹击，后面跟上来的一队也逃不掉。却月阵弧形朝外死守，敌人越多，自己人打得越狠。', 'A flying wing opens in a V and closes on whoever runs in, and once more on those behind them. A half moon makes a stand: the more come at it, the harder it fights.'),
  T('食人魔、石像、攻城巨人这些大家伙，用长蛇包围：士兵围成一圈甩出绳钩，人手够了就能把它拽倒，手里的重击也砸不出来。趁它躺着一拥而上。它吃过一次亏，下回要更多人才拽得动。', 'Against ogres, golems and siege titans call for the snake: the ring throws ropes, and enough hands pull the giant off its feet before its blow lands. Rush in while it lies there. It learns from every fall, so the next time takes more hands.'),
  T('先劈开，再合围，再打崩，一招接一招就是「连环」。每多一环，军令歇得更快，招式不重样时最快；每三环，全军士气大振。', 'Split, surround, break: one feat right after another makes a chain. Every link gets your commands ready sooner, most of all when it is not the same trick again, and every third one fires up the whole army.'),
  T('兵器有相克：斧头劈枪杆，长枪挡刀剑和骑兵，骑枪冲刀兵，重锤不怕盾牌，盾牌挡得住双刀。点一下敌阵，就能看它怕什么。', 'Weapons answer each other: axes hew pikes, pikes stop swords and horses, lances ride down swordsmen, hammers do not care about shields, and shields stop light twin blades. Tap a block of the horde to see what it fears.'),
  T('点开兵营，定下平时的打法和阵形。学会「三才小队」，步兵就三人一组：一人举盾，一人主攻，一人等破绽一击。', 'Open a camp to choose its usual tactics and formation. With “Bands of three” foot soldiers fight three by three: a shield, a blade, and one who waits for the gap.'),
  T('集火让塔打同一处，擂鼓让全军发狠，民团从地道钻出来堵缺口。', 'Focus fire turns the towers on one spot, war drums drive the army on, and militia climb out of a tunnel to plug a gap.'),
  T('建筑放在任何空地上都行。蓝色轮廓不挡路，黄色会让敌军绕行，红色会被冲垮。', 'Buildings go on any open ground. Blue is off the road, yellow makes the horde go around, red gets trampled.'),
  T('点地面指挥英雄。他会射飞兵、筑城墙、埋地雷。身边有自己人，他能以一当百；单枪匹马陷进人堆，撑不了多久。地上亮起红圈，就是有重击要砸下来了，赶紧躲。', 'Tap the ground to send the hero. He shoots flyers, builds walls and lays mines. With his own people about him he is worth a hundred, but alone in a crowd he will not last long. A red circle on the ground means a heavy blow is about to land, so get out of it.'),
  T('敌军不会绕开城墙，会整队撞上来拆。墙要筑在塔打得到的地方。', 'The horde never goes around a wall. It slams into it and tears it down, so build it where your towers reach.'),
  T('警报一响，九秒后有奇袭队杀到，专挑没人守的一路。插旗调兵、派英雄、唤民团，都来得及。', 'When the alarm sounds a raid comes in nine seconds, where nobody stands guard. Move a flag, send the hero or call the militia.'),
  T('提前吹响号角，下一波的头上就挂了悬赏，打完这波才发。号角靠击倒敌人蓄气。', 'Blow the horn early and the next wave carries a bounty, paid when it is beaten. The horn gets its breath back as foes fall.'),
  T('军粮只够 8 座兵营，再多大家都练得慢。与其多造，不如升级。', 'Rations feed 8 camps, and more of them slow all of them down. Upgrade the ones you have.'),
  T('水晶会裂两次，每次的冲击波都能震翻四周的敌军，也会丢掉一颗星。', 'The crystal cracks twice before it breaks. Each blast throws the horde back and costs you a star.'),
  T('忙不过来就开「AI 托管」。让它只管建设，你就能专心指挥军阵。', 'Short of hands? Let autoplay do the building, and you can give all your attention to the formations.'),
]
/** The commands again, short enough for a round button. */
export const CALLED: Record<Command, Text> = { wedge: T('锥形', 'Wedge'), snake: T('长蛇', 'Snake'), vee: T('飞翼', 'Wing'), moon: T('却月', 'Moon'), focus: T('集火', 'Focus'), drums: T('擂鼓', 'Drums'), militia: T('民团', 'Militia') }
/** Shown instead of the keys where there is only a finger to play with. */
export const FINGERS = T('单指拖动地图，双指缩放。军令按钮点一下就发令，从按钮拖到战场可以自己挑目标，按住不放先看说明。选好建筑后点地面放下轮廓，可以拖着挪，再点一下或按对勾就开工。', 'Drag to move the map and pinch to zoom. Tap a command to give it, drag from its button onto the field to pick the target yourself, or hold it to read what it does. With a building picked, tap the ground to set its outline down, drag it about, then tap it again or press the tick to build.')
export const KEYS: [string, Text][] = [
  ['Q E R F', T('锥形 / 长蛇 / 飞翼 / 却月，按住看部署，松开发令', 'Wedge / snake / wing / half moon: hold to see the plan, let go to give the order')], ['Z X C', T('集火 / 擂鼓 / 民团', 'Focus fire / drums / militia')],
  ['1–9', T('选建筑', 'Pick a building')], ['V / B', T('切换 / 收起建造栏', 'Next tab / fold the build bar')], ['Space', T('吹号角，提前来袭', 'Blow the horn for the next wave')], ['WASD', T('英雄移动', 'Move the hero')], ['← ↑ ↓ →', T('移动镜头', 'Move the camera')],
  ['G / H', T('换视角 / 找英雄', 'Change the view / find the hero')], ['N / M', T('敌军路线 / 小地图', 'The horde\'s road / the map')], ['U / Del', T('升级 / 拆除', 'Upgrade / sell')], ['T', T('AI 托管', 'Autoplay')], ['P', T('暂停', 'Pause')],
]

/** What to do about each kind of foe. */
export const COUNTER: { [kind in FoeKind]: Text } = {
  grunt: T('人多阵厚，里层的使不上劲。锥形冲锋把它劈成两半，再用长蛇围住一半。骑士的骑枪最克刀兵。', 'Many, and packed deep, so those inside do nothing. Split the block with a wedge, then wind a snake round one half. Lances ride down swordsmen.'),
  runner: T('跑得快，专钻空子，可身子最轻。锥形冲锋一撞就倒一片，步兵的盾牌挡得住双刀。水晶边留一座箭塔收拾漏网的。', 'Quick, and good at finding gaps, but the lightest of all: a wedge bowls them over by the row, and shields stop their twin blades. Keep an arrow tower by the crystal for the rest.'),
  pikeman: T('别迎头撞枪尖！张开飞翼从两侧夹，或者用长蛇绕到四周去围。勇士的斧头专砍枪杆，骑士千万别从正面冲。', 'Never run into the points! Take them from both sides with a flying wing, or wind a snake round them. Warriors hew the shafts with their axes, and knights must not charge from the front.'),
  bomber: T('让它在远处炸：炮塔、炸弹塔一轰就是一串。士兵换成疏阵，一次只炸得到几个人。', 'Set it off far away: one shell into the pack blows up a whole row. In open order a blast catches only a few of yours.'),
  hurler: T('射得远、身子薄。步兵举起龟甲阵顶着飞斧推上去，或者一个锥形冲锋直接冲到跟前。', 'Long reach, thin skin. Walk up in a tortoise that shrugs the axes off, or be among them at once with a wedge.'),
  berserker: T('双刀又快又狠，专拆魔法机械。用却月阵顶住，步兵的盾牌和骑士的骑枪都克他。', 'Fast twin blades that take constructs apart. Meet them in a half moon: shields and lances get the better of them.'),
  legion: T('盾牌连成一片，正面砍不动。锥形冲锋一凿就开，炮塔、炸弹塔和魔法机械的重锤也行。', 'A wall of shields that nobody hacks through from the front. A wedge breaks it open, and so do cannons, bombs and the hammers of constructs.'),
  acolyte: T('先打破护罩：魔法塔和圣光塔最快，锥形冲锋也能撞开。骑士和魔法战士都克法杖。', 'Break the ward first. Magic and holy towers do it fastest, and a wedge rams it open. Knights and spellblades beat staves.'),
  rider: T('别让他们冲起来：却月阵或圆阵站稳了顶住，城墙也能绊他们一跤。正冲起来的骑兵，长蛇围不住。', 'Do not let them build up speed. Stand firm in a half moon or a circle, or trip them with a wall. No ring holds riders at a gallop.'),
  brute: T('重锤不怕盾牌，步兵和骑士都吃亏。用长蛇四面围住，他们就顾头不顾尾；冰霜雷拖慢他们，炮塔还能多打几轮。', 'Hammers do not care about shields, and footmen and knights suffer. Wind a snake round them, so that each has somebody at his back, and slow them with frost mines to give the cannons time.'),
  drummer: T('先敲掉战鼓：锥形冲锋一路凿到鼓前，神射塔和炮塔远远点名。鼓一停，周围的敌军就慢下来。', 'Silence the drum first: drive a wedge right up to it, or pick it off with longbows and cannons. Then everyone around it slows down.'),
  necromancer: T('尽快放倒法师：骑士的骑枪直冲过去，神射塔也能点名。', 'Take the caster out fast: ride it down with lances or pick it off with longbows.'),
  skeleton: T('骷髅一碰就散，锥形冲锋能一路撞过去。真正要打的是后面的亡灵法师。', 'Skeletons fall apart at a touch, and a wedge goes right through them. The one to stop is the necromancer behind.'),
  ogre: T('大棒一扫就是一片，别迎头上。长蛇围成一圈甩绳钩，把它拽倒再一拥而上。神射塔、攻城炮远远招呼，魔法机械能正面顶住。', 'Its club clears a whole row, so do not meet it head on. Wind a snake round it, pull it down with ropes and rush in. Longbows and siege guns work from afar, and constructs can hold it.'),
  golem: T('抬手就要砸地或扔石头，长蛇围上去用绳钩把它拽倒，这一下就砸不成了。冰霜雷也能打断它，勇士的斧头最对付石头。', 'When its arms go up it is about to pound or throw. Pull it down with the ropes of a snake and the blow comes to nothing. A frost mine interrupts it too, and axes are best against stone.'),
  titan: T('一脚能震翻一大片，建筑要隔开些。凑齐几队人用长蛇甩绳钩，趁它躺在地上使劲砍。奥术雷、攻城炮和圣光塔一路削弱它。', 'One stomp fells a whole crowd, so leave room between the buildings. Bring several blocks together, pull it down with the ropes of a snake and hack at it while it lies there. Storm mines, siege guns and holy light wear it down.'),
  overlord: T('红圈一亮就让英雄躲开流星。凑齐几队人用长蛇甩绳钩，把它拽倒，它就没法召流星了。圣光塔和攻城炮集火跟上。', 'Get the hero out of the red circles before the meteors land. Bring several blocks together and pull it down with the ropes of a snake: on the ground it calls no meteors. Holy light and siege guns do the rest.'),
  ram: T('先打烂冲木：炮塔、炸弹塔最快，锥形冲锋撞上去也很疼，勇士的斧头专劈木头。木墙挡不住它。', 'Wreck the ram first: cannons and bombs are fastest, a wedge hits it hard, and axes are made for wood. A wooden wall will not stop it.'),
  wagon: T('先打烂长车，躲在后面的整队士兵才会受伤。炮塔、锥形冲锋、勇士都行。', 'Wreck the wagon first. Only then can the troop behind it be hurt. Cannons, a wedge or warriors will do it.'),
  catapult: T('它只顾着砸建筑：派勇士冲上去劈，炮塔和炸弹塔也打得到。士兵别挤在一起。', 'It only cares about buildings. Send warriors to hack it to bits, or reach it with cannons and bombs, and do not bunch up.'),
  bat: T('飞兵不管城墙，也不管军阵：水晶旁多放箭塔和魔法塔，提前备好气球。', 'Neither walls nor formations mean anything to flyers: arrow and magic towers by the crystal, and balloons in reserve.'),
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
