// The drill sergeant of the first ten levels: a few short steps each, one new idea at a time. A step goes on by itself as soon
// as the player has done what it asks for. The horde waits while the first steps are being tried out.
import type { Battle } from './engine'
import { nearestOn, type Point } from './ground'
import { isTower, type BuildKind } from './tech'
import type { Text } from './types'

const T = (zh: string, en: string): Text => ({ zh, en })
/** What the player has seen and done so far, for steps that cannot be read off the battle. */
export interface Seen { ghosts: Set<string>; events: Set<string>; walked: number; panned: boolean }
export const nothingSeen = (): Seen => ({ ghosts: new Set(), events: new Set(), walked: 0, panned: false })
export interface Step {
  say: Text
  /** When this holds the lesson goes on. Without it the player taps a button. */
  until?(b: Battle, seen: Seen): boolean
  /** The button to point at: a kind of building, `wall-…` or `mine-…`, `order-…` for a command, `stance-…` for a tactic in the panel of a camp, `call` or `speed`. */
  point?: string | ((b: Battle) => string | undefined)
  /** A place in the field to point at. */
  pin?(b: Battle): Point | null
  /** Where the camera should turn. */
  look?: 'gate' | 'core' | 'hero' | 'pin'
  /** The horde does not come before this step is done. */
  hold?: boolean
  roads?: boolean
}
export interface Lesson { aim: Text; steps: Step[] }
export const pointAt = (s: Step | null | undefined, b: Battle) => (typeof s?.point === 'function' ? s.point(b) : s?.point)

/** Open ground beside the road for one building: near enough to be useful, and clear of the runners. */
export function siteFor(b: Battle, kind: BuildKind, along = .62): Point | null {
  const tower = isTower(kind), road = b.roads[0], from = Math.floor(road.n * along), rings = kind === 'flame' ? [5, 6] : tower ? [6.5, 7.5, 9] : [9, 11, 13]
  let best: Point | null = null, bs = Infinity
  for (let i = Math.max(4, from - 14); i < Math.min(road.n - 6, from + 14); i += 2) for (let a = 0; a < 16; a++) for (const r of rings) {
    const p = b.snap(road.x[i] + Math.sin(a / 8 * Math.PI) * r, road.z[i] + Math.cos(a / 8 * Math.PI) * r), d = nearestOn(road, p.x, p.z).distance
    if (d < rings[0] - .5 || !b.canPlace(kind, p.x, p.z).ok) continue
    const s = d + Math.abs(i - from) * .15
    if (s < bs) { bs = s; best = p }
  }
  return best
}
const count = (b: Battle, ...kinds: BuildKind[]) => b.buildings.filter(o => kinds.includes(o.kind)).length
/** Points at a button until one of these stands. */
const until1 = (kind: BuildKind) => (b: Battle) => (count(b, kind) ? undefined : kind)
const highest = (b: Battle, ...kinds: BuildKind[]) => b.buildings.reduce((m, o) => (!kinds.length || kinds.includes(o.kind) ? Math.max(m, o.level) : m), 0)
const first = (b: Battle, ...kinds: BuildKind[]) => b.buildings.find(o => kinds.includes(o.kind)) ?? null
const onRoad = (b: Battle, along: number): Point => { const r = b.roads[0], i = Math.floor(r.n * along); return { x: r.x[i], z: r.z[i] } }

export const LESSONS: Lesson[] = [
  { aim: T('用箭塔守住路口', 'Hold the road with arrow towers'), steps: [
    { say: T('敌军会从远处的传送门涌出来，沿着地上的箭头冲向魔法核心。拖动画面，看看他们要走的路。', 'The horde pours out of a far portal and follows the arrows on the ground to your magic core. Drag the view to see its road.'), look: 'gate', roads: true, hold: true, until: (_, s) => s.panned },
    { say: T('选「箭塔」，放在路边闪光的位置。绿色轮廓表示不挡路，小兵不会理它。', 'Pick the arrow tower and place it at the bright spot by the road. A green outline is off the road, and small foes will ignore it.'), point: 'arrow', pin: b => siteFor(b, 'arrow'), look: 'pin', roads: true, hold: true, until: b => count(b, 'arrow') >= 1 },
    { say: T('再造一座，让两座塔的射程盖住同一段路。', 'Add another one so that both cover the same stretch of road.'), point: 'arrow', pin: b => siteFor(b, 'arrow', .7), roads: true, hold: true, until: b => count(b, 'arrow') >= 2 },
    { say: T('敌军马上就到。击倒敌人会得到金币。', 'They are coming. Every runner you stop brings gold.'), until: b => b.tally.slain >= 12 },
    { say: T('点一座箭塔，把它升到 2 级，一轮就能射更多支箭。', 'Tap an arrow tower and raise it to level 2 for more arrows in every volley.'), pin: b => first(b, 'arrow'), until: b => highest(b, 'arrow') >= 2 },
    { say: T('就这样继续造塔、升级，撑过第 5 波。觉得慢可以点右上角加速。', 'Keep building and upgrading until the fifth wave is over. The button at the top right speeds things up.'), point: 'speed' },
  ] },
  { aim: T('让士兵去撞散敌军', 'Let your soldiers crash into the horde'), steps: [
    { say: T('选「兵营」，随便找块空地放下。造在哪里都行，士兵会自己跑去撞敌军最前头。', 'Pick the barracks and put it on any open ground. Wherever it stands, its soldiers run for the head of the horde.'), point: 'barracks', pin: b => siteFor(b, 'barracks', .72), look: 'pin', hold: true, until: b => count(b, 'barracks') >= 1 },
    { say: T('没有敌人时，士兵会在营外排好队。营里攒够了人，敌人一到就整队冲出去。', 'With no enemy about, soldiers line up outside. The rest wait indoors and march out in ranks when the horde comes.'), until: b => b.tally.slain >= 5 },
    { say: T('看，小兵一换一：两边一碰就一起消失，后面的人接着冲。', 'Watch: small ones trade one for one. Both vanish, and the next rank runs on.'), look: 'pin', pin: b => (b.crowd.count[0] ? b.squads.list.filter(q => !q.side && q.count).sort((p, q) => p.rem - q.rem)[0] ?? null : null), until: b => b.tally.byTroops >= 40 },
    { say: T('再造一座兵营。两队士兵可以同时撞正面和侧面。', 'Build a second barracks. Two blocks can hit the front and the flank at once.'), point: 'barracks', until: b => count(b, 'barracks') >= 2 },
    { say: T('点兵营升到 2 级，每批人更多，出得也更快。', 'Tap a barracks and raise it to level 2: bigger batches, and sooner.'), pin: b => first(b, 'barracks'), until: b => highest(b, 'barracks') >= 2 },
    { say: T('在路边补一座箭塔，给士兵撑腰。', 'Add an arrow tower by the road to back your soldiers.'), point: until1('arrow'), pin: b => siteFor(b, 'arrow', .72), until: b => count(b, 'arrow') >= 1 },
    { say: T('再点兵营，把打法从「冲锋」换成「守塔」。士兵会退到塔后面等，敌人过了塔才动手，能少死很多人。', 'Tap a barracks and change its tactics from charge to hold. The soldiers wait behind the tower, fight only those who have come past it, and far fewer of them fall.'), point: 'stance-hold', pin: b => first(b, 'barracks'), until: b => b.buildings.some(o => o.camp && b.stanceOf(o) === 'hold') },
    { say: T('冲锋打得远，守塔省人命。看敌情换着用，守住 5 波。', 'Charging fights further out, holding saves lives. Switch as you need, and hold out for five waves.') },
  ] },
  { aim: T('建筑别放在必经之路上', 'Keep buildings out of the only way'), steps: [
    { say: T('先选「兵营」，把它移到桥上看看。轮廓变红，说明它挡住了必经之路，敌军会把它冲垮。', 'Pick the barracks and hold it over the bridge. Red means it blocks the only way, and the horde will trample it.'), point: 'barracks', pin: b => b.map.crossings[0] ?? null, look: 'pin', roads: true, hold: true, until: (_, s) => s.ghosts.has('crushed') },
    { say: T('现在把它放到路边。绿色最安全，黄色会让敌军绕着它跑。', 'Now place it beside the road. Green is safest. Yellow makes the horde run around it.'), point: 'barracks', pin: b => siteFor(b, 'barracks', .75), roads: true, hold: true, until: b => b.buildings.some(o => o.kind === 'barracks' && !b.roads.some(r => r.through.includes(o.id))) },
    { say: T('「火焰塔」够不远，但一喷就是一片。放在桥头，敌军非得从火里过。', 'The flame tower is short but wide. By the end of the bridge everyone has to run through its fire.'), point: 'flame', pin: b => siteFor(b, 'flame', .58), hold: true, until: b => count(b, 'flame') >= 1 },
    { say: T('小兵只想跑到核心，路边的建筑看都不看。以后遇到的巨怪不一样，路过就会砸。', 'Small foes only want the core and do not even look at buildings beside the road. The giants you will meet later are different: they strike at whatever they pass.'), until: b => b.tally.slain >= 60 },
    { say: T('守得稳，就点上面的「提前来袭」吹响号角：下一波马上到，全歼它能领一笔悬赏。号角吹一次要重新蓄气，敌人倒得越多，蓄得越快。', 'When all is calm, sound the horn at the top: the next wave comes at once, and there is a bounty once all of it is down. The horn then has to draw breath, which it does as the horde falls.'), point: 'call' },
    { say: T('继续补塔、补兵营，守住 5 波。', 'Add more towers and camps and hold out for five waves.') },
  ] },
  { aim: T('指挥英雄筑墙堵路', 'Send the hero to wall off the road'), steps: [
    { say: T('点地面，英雄就会跑过去；键盘上按 WASD 也行。先让他走几步。', 'Tap the ground and the hero runs there. WASD works too. Take a few steps.'), look: 'hero', hold: true, until: (_, s) => s.walked > 5 },
    { say: T('打开「英雄」栏，选木墙，在路中间点一下，英雄会去把路堵上。敌军不会绕开，会整队撞上来。', 'Open the hero tab, pick the wooden wall and tap the middle of the road. The horde does not go around it. It runs straight into it.'), point: 'wall-wood', pin: b => onRoad(b, .52), look: 'pin', roads: true, hold: true, until: b => b.walls.length >= 2 },
    { say: T('城墙伤不了敌人，却能让他们挤在原地挨打。在墙后造箭塔或兵营。', 'A wall does no harm, but it keeps the horde standing in the open. Put arrow towers or a camp behind it.'), point: 'arrow', hold: true, until: b => count(b, 'arrow', 'barracks', 'flame') >= 1 },
    { say: T('敌军来了。别急，让他们撞上去，塔正好趁机射个够。', 'Here they come. Let them run into it: that is when the tower gets its shots in.'), until: (_, s) => s.events.has('slam') },
    { say: T('撞上了！前排砸墙，后排往前顶，人越多墙塌得越快。食人魔会挤到最前面砸，别人都给他让路。', 'Impact! The front rank hacks at it and those behind push: the more of them, the sooner it falls. Ogres shoulder their way to the front, and the others make room.'), until: (_, s) => s.events.has('wallfall') },
    { say: T('墙塌了就再补一段，石墙更结实。食人魔抬手时地上会亮红圈，英雄在圈里就赶紧跑，被打倒要等一会儿才能回来。', 'Put up a new one when it falls. Stone is sturdier. When an ogre raises its club a red circle shows where it will land: get the hero out, for once he is down it takes a while to come back.'), point: 'wall-stone' },
  ] },
  { aim: T('在路上埋地雷', 'Lay mines on the road'), steps: [
    { say: T('打开「英雄」栏，选爆破雷，点在路中间。', 'Open the hero tab, pick the blast mine and tap the middle of the road.'), point: 'mine-blast', pin: b => onRoad(b, .5), look: 'pin', roads: true, hold: true, until: b => b.mines.length >= 1 },
    { say: T('再造点箭塔或兵营，地雷炸剩下的交给他们。', 'Add some towers or a camp to deal with whoever is left.'), point: 'arrow', hold: true, until: b => count(b, 'arrow', 'barracks', 'flame') >= 1 },
    { say: T('敌军踩上去才会炸。看好了！', 'It goes off when the horde steps on it. Watch!'), pin: b => b.mines[0] ?? null, until: (_, s) => s.events.has('mineboom') },
    { say: T('冰霜雷能把一片敌人冻在塔的射程里，烈焰雷会留下火海。每波之间补几颗。', 'Frost mines hold a crowd still in range of your towers, fire mines leave the road ablaze. Lay new ones between waves.'), point: 'mine-frost', until: b => b.tally.mines >= 4 },
    { say: T('骑兵冲得快，正好让他们踩雷。守住 5 波！', 'Riders charge fast, straight into your mines. Hold out for five waves!') },
  ] },
  { aim: T('第五级选择发展方向', 'Choose a calling at the fifth level'), steps: [
    { say: T('前四级是基础，第五级要选发展方向。先造一座箭塔，一路往上升。', 'The first four levels are plain. The fifth asks for a calling. Build an arrow tower and keep upgrading it.'), point: 'arrow', pin: b => (count(b, 'arrow') ? null : siteFor(b, 'arrow')), look: 'pin', hold: true, until: b => count(b, 'arrow') >= 1 },
    { say: T('也造一座兵营顶着，然后把箭塔升到 4 级。', 'Add a camp to hold the line, then take the tower to level 4.'), point: until1('barracks'), pin: b => (count(b, 'barracks') ? first(b, 'arrow') : siteFor(b, 'barracks', .72)), until: b => highest(b) >= 4 },
    { say: T('现在选方向：连弩塔专打成群小兵，神射塔专打巨兽和飞兵。', 'Now choose: the repeater mows down crowds, the longbow is for giants and flyers.'), pin: b => b.buildings.find(o => o.level === 4) ?? null, until: b => highest(b) >= 5 },
    { say: T('定下方向就能训练专属技能，每种三级。先点一种试试。', 'With a calling come skills of its own, three ranks each. Train one.'), pin: b => b.buildings.find(o => o.spec) ?? null, until: b => b.buildings.some(o => o.skills.some(k => k > 0)) },
    { say: T('兵营也一样：升到 5 级会变成更强的队伍，再练技能。', 'Camps work the same way: level 5 makes them a finer troop with skills of their own.') },
  ] },
  { aim: T('打破盾阵和魔法护罩', 'Break shield walls and wards'), steps: [
    { say: T('有的敌军会举盾结成方块。盾阵没碎，里面的人一点都伤不到。', 'Some of the horde marches in a square of shields. Until it breaks, nobody inside takes a scratch.'), look: 'gate', hold: true },
    { say: T('「炮塔」最会砸盾。在路边造一座。', 'Cannons are best at smashing shields. Build one by the road.'), point: 'cannon', pin: b => siteFor(b, 'cannon'), look: 'pin', hold: true, until: b => count(b, 'cannon') >= 1 },
    { say: T('紫色的魔法护罩怕魔法和圣光。再造一座「魔法塔」或「圣光塔」。', 'Violet wards fear magic and holy light. Add a magic or holy tower.'), point: 'magic', until: b => count(b, 'magic', 'holy') >= 1 },
    { say: T('士兵也能撞碎盾阵，只是要搭上不少人。兵营别停。', 'Soldiers can break a square too, at a price. Keep the camps going.'), point: until1('barracks'), until: (_, s) => s.events.has('shieldbreak') || s.events.has('wardbreak') },
    { say: T('破了！盾一碎，里面的人就和小兵一样好对付。继续守住。', 'Broken! Without shields they are no harder than grunts. Hold on.') },
  ] },
  { aim: T('对付冲木和长车', 'Deal with rams and wagons'), steps: [
    { say: T('敌军会推着冲木车和攻城长车跑。先把车打烂，车后的人才会受伤。', 'The horde pushes battering rams and siege wagons. Wreck those first, or the crew behind cannot be hurt.'), look: 'gate', hold: true },
    { say: T('「炮塔」和「炸弹塔」拆车最快。炸弹塔射程远，但打不到近处。', 'Cannons and bomb towers wreck them fastest. Bombs reach far, but not close by.'), point: 'cannon', pin: b => siteFor(b, 'cannon'), look: 'pin', hold: true, until: b => count(b, 'cannon', 'bomb') >= 1 },
    { say: T('一座还不够。隔一段路再造一座，让他们轮流开炮。', 'One is not enough. Add another further along, so that they take turns.'), point: 'cannon', pin: b => siteFor(b, 'cannon', .78), hold: true, until: b => count(b, 'cannon', 'bomb') >= 2 },
    { say: T('车边的小兵交给「兵营」，不然炮塔忙不过来。', 'Leave the foot soldiers beside it to a barracks, or the cannons will be swamped.'), point: until1('barracks'), pin: b => siteFor(b, 'barracks', .8), hold: true, until: b => count(b, 'barracks', 'mechs') >= 1 },
    { say: T('车来了就点「集火」，再点车：够得着的塔全都转过去打，伤害加五成。用过要歇一会儿。', 'When a ram comes, call focus fire and tap it: every tower in reach turns on it and hits half as hard again. The command then needs a rest.'), point: 'order-focus', until: b => b.tally.commands >= 1 },
    { say: T('冲木车砸墙特别快，城墙挡不了它多久。别停火，先把它打烂。', 'Rams tear walls down fast, so no wall will hold them for long. Keep firing until they break.'), until: (_, s) => s.events.has('wreck') },
    { say: T('车一毁，躲着的人就露出来了。「魔法机械营」的大块头也能正面撞车。', 'With the wagon gone its crew is in the open. Constructs can meet vehicles head on as well.'), point: 'mechs' },
  ] },
  { aim: T('守住天空', 'Guard the sky'), steps: [
    { say: T('飞兵不走路，直线飞向核心，地面士兵够不着。', 'Flyers ignore the road and head straight for the core. Soldiers on the ground cannot reach them.'), look: 'core', hold: true },
    { say: T('「箭塔」「魔法塔」「圣光塔」都能打天上。在核心附近造两座。', 'Arrow, magic and holy towers can all hit flyers. Build two near the core.'), point: 'arrow', pin: b => siteFor(b, 'arrow', .84), hold: true, until: b => count(b, 'arrow', 'magic', 'holy') >= 2 },
    { say: T('打开「空军」栏造一座气球兵营。气球先在营里备好，天上来了敌人才放出去。', 'Open the air tab and build a balloon yard. Balloons wait inside and only rise when something flies in.'), point: 'balloons', until: b => count(b, 'balloons', 'eagles') >= 1 },
    { say: T('英雄也会射飞兵，让他守在核心旁边。', 'The hero shoots flyers too. Keep him by the core.'), look: 'hero', until: b => b.wave >= 2 && b.tally.slain >= 120 },
    { say: T('天上忙，地上也会吃紧。士兵顶不住时点「擂鼓」，七秒里跑得更快，攻击加四成。', 'While you watch the sky the ground can give way. When your soldiers waver, beat the drums: for seven seconds they run faster and strike 40% harder.'), point: 'order-drums', until: b => b.tally.commands >= 1 },
    { say: T('地面上的敌军别忘了，兵营和塔都要补。守住 5 波！', 'Do not forget the ones on the ground. Keep adding camps and towers for five waves!') },
  ] },
  { aim: T('用工坊和大学变强', 'Grow stronger with the two labs'), steps: [
    { say: T('先造点箭塔和兵营，再盖「大学」。大学研究核心、新建筑、地雷、城墙和各营的战法。', 'Start with arrow towers and a camp, then build the university. It studies the core, new buildings, mines, walls and doctrines.'), point: 'university', pin: b => siteFor(b, 'university', .85), look: 'pin', hold: true, until: b => count(b, 'university') >= 1 },
    { say: T('点大学，挑一项来研究，比如「核心耐久」，或者解锁炮塔。', 'Tap the university and pick a topic, such as core endurance or the cannon.'), pin: b => first(b, 'university'), until: b => b.buildings.some(o => o.kind === 'university' && o.study) || Object.keys(b.studies).length > 0 },
    { say: T('「工坊」升级兵器、护甲和塔的弹药，所有士兵和塔一起变强。', 'The workshop forges weapons, armour and ammunition, for all troops and towers at once.'), point: 'workshop', until: b => count(b, 'workshop') >= 1 },
    { say: T('在工坊里研究「锋利兵器」。金币够就多点几项，它们会排队，一项接一项研究。', 'Study sharper weapons there. With gold to spare tap more topics: they wait in line and follow one after another.'), pin: b => first(b, 'workshop'), until: b => b.buildings.some(o => o.kind === 'workshop' && o.study) || (b.studies.weapon ?? 0) + (b.studies.armour ?? 0) > 0 },
    { say: T('大学里还有「战术」：学会包抄和伏击，就能给兵营换上这些打法。长枪阵最怕人从侧面和背后来。', 'The university also teaches tactics. Once your troops know how to flank and to lie in ambush, a camp can be told to. Pikes fear nothing more than a blow from the side.'), pin: b => first(b, 'university') },
    { say: T('哪里要漏，就点「民团」，再点那个缺口。一队民兵会从地道钻出来，当场堵住。', 'Where the line is about to break, call the militia and tap the gap. They climb out of a tunnel and plug it on the spot.'), point: 'order-militia', until: b => b.tally.commands >= 1 },
    { say: T('学会了全部本领！守住这 5 波，真正的大军在等你。', 'That is everything. Hold these five waves, and the real hordes await.') },
  ] },
]
