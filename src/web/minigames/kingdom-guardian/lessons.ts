// The old campaigner who stands by the player in the first ten levels: a few short steps each, one new idea at a time. Six of the
// ten are about formations, for they are what the game is about. A step goes on by itself as soon as the player has done what it
// asks for. The horde waits while the first steps are being tried out.
import type { Battle } from './engine'
import { nearestOn, type Point } from './ground'
import { foresee, handsFor } from './maneuvers'
import { ROPES, type Grand } from './tactics'
import { isTower, type BuildKind } from './tech'
import type { Text } from './types'

const T = (zh: string, en: string): Text => ({ zh, en })
/** What the player has seen and done so far, for steps that cannot be read off the battle: names of events, `order-…` and `ring-…` with their kind, `aimed` once a command has been drawn to a place of the player's own choice, and `inspect` once a block of the horde has been tapped. */
export interface Seen { ghosts: Set<string>; events: Set<string>; walked: number; panned: boolean }
export const nothingSeen = (): Seen => ({ ghosts: new Set(), events: new Set(), walked: 0, panned: false })
export interface Step {
  say: Text
  /** When this holds the lesson goes on. Without it the player taps a button. */
  until?(b: Battle, seen: Seen): boolean
  /** The button to point at: a kind of building, `wall-…` or `mine-…`, `order-…` for a command, `stance-…` for a tactic and `form-…` for a formation in the panel of a camp, `call` or `speed`. */
  point?: string | ((b: Battle) => string | undefined)
  /** A place in the field to point at. */
  pin?(b: Battle): Point | null
  /** Where the camera should turn. */
  look?: 'gate' | 'core' | 'hero' | 'pin'
  /** The horde does not come before this step is done. */
  hold?: boolean
  /** The step is about what the scouts report: their card is there and lit up. */
  scouts?: boolean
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
const highest = (b: Battle, ...kinds: BuildKind[]) => b.buildings.reduce((m, o) => (!kinds.length || kinds.includes(o.kind) ? Math.max(m, o.level) : m), 0)
const first = (b: Battle, ...kinds: BuildKind[]) => b.buildings.find(o => kinds.includes(o.kind)) ?? null
const onRoad = (b: Battle, along: number): Point => { const r = b.roads[0], i = Math.floor(r.n * along); return { x: r.x[i], z: r.z[i] } }

/** The block of the horde that has come furthest, to look at. */
const front = (b: Battle): Point | null => (b.crowd.count[0] ? b.squads.list.filter(q => !q.side && q.count && !q.air).sort((p, q) => p.rem - q.rem)[0] ?? null : null)
/** The block that is being fought right now. */
const fight = (b: Battle): Point | null => b.squads.list.filter(q => !q.side && q.count > 4 && !q.air && b.clock - q.fray < 1.2).sort((p, q) => q.count - p.count)[0] ?? null
/** Lights a command up again as soon as it could be given once more, for whoever did not bring it off the first time. */
const again = (k: Grand) => (b: Battle) => (b.readiness(k) >= 1 && b.crowd.count[0] > 7 ? `order-${k}` : undefined)
/** Points at the first of these that does not stand yet. */
const missing = (...kinds: BuildKind[]) => (b: Battle) => kinds.find(k => !count(b, k))
const all = (...kinds: BuildKind[]) => (b: Battle) => kinds.every(k => count(b, k) > 0)
const spot = (...kinds: BuildKind[]) => (b: Battle) => { const k = missing(...kinds)(b); return k ? siteFor(b, k, .72 - kinds.indexOf(k) * .06) : null }
const did = (...events: string[]) => (_: Battle, s: Seen) => events.some(e => s.events.has(e))
/** The giant that has come furthest, as long as it stands. */
const giant = (b: Battle): Point | null => { const q = b.squads.list.filter(q => !q.side && q.count && handsFor(q) && b.entered(q) && q.trapped < b.clock).sort((p, q) => p.rem - q.rem)[0]; return q ? b.squads.centre(q) : null }
/** Whether there are enough of ours near a giant to pull it down. */
const roped = (b: Battle, g: Point) => { const o = foresee(b, 'snake', g.x, g.z); return !o.why && !!o.need && o.heads >= o.need }
/** A camp of this kind that is not drawn up in this shape yet, or whichever comes first. */
const campOf = (b: Battle, kind: BuildKind) => b.buildings.find(o => o.kind === kind && o.camp) ?? null

export const LESSONS: Lesson[] = [
  { aim: T('立起兵营，看懂两军怎么交手', 'Raise a camp and see how two blocks fight'), steps: [
    { say: T('敌军会从远处涌出来，沿着地上的箭头冲向魔法水晶。拖动画面，看看他们走哪条路。', 'The horde pours in from afar and follows the arrows on the ground to your magic crystal. Drag the view to see its road.'), look: 'gate', roads: true, hold: true, until: (_, s) => s.panned },
    { say: T('选「兵营」，放在路边闪光的位置。蓝色轮廓表示不挡路，小兵不会理它。', 'Pick the barracks and place it at the bright spot by the road. A blue outline is off the road, and small foes will ignore it.'), point: 'barracks', pin: spot('barracks'), look: 'pin', roads: true, hold: true, until: all('barracks') },
    { say: T('再造一座「箭塔」，让它的射程盖住同一段路，给士兵撑腰。', 'Add an arrow tower that covers the same stretch of road, to back your soldiers.'), point: 'arrow', pin: b => siteFor(b, 'arrow', .72), roads: true, hold: true, until: all('arrow') },
    { say: T('敌军来了。凑近看：只有前排在交手，里层的人挤成一团，谁也够不着。人多不一定赢，这就是以少胜多的窍门。', 'Here they come. Look closely: only the front ranks fight, while those inside are packed together and reach nobody. Numbers alone do not win. That is how few can beat many.'), pin: fight, look: 'pin', until: b => b.tally.byTroops >= 14 },
    { say: T('点兵营，升到 2 级。每批人更多，出得也更快。', 'Tap the barracks and raise it to level 2: bigger batches, and sooner.'), pin: b => campOf(b, 'barracks'), until: b => highest(b, 'barracks') >= 2 },
    { say: T('再点兵营，把打法从「冲锋」换成「守塔」。士兵改在塔下列阵，敌人进了火力圈才打，能少倒下很多人。', 'Tap the barracks again and change its tactics from charge to hold. The soldiers draw up under the tower, fight only what comes into its fire, and far fewer of them fall.'), point: 'stance-hold', pin: b => campOf(b, 'barracks'), until: b => b.buildings.some(o => o.camp && b.stanceOf(o) === 'hold') },
    { say: T('冲锋打得远，守塔省人。继续造、继续升，撑过第 5 波。觉得慢可以点右上角加速。', 'Charging fights further out, holding saves lives. Keep building and upgrading until the fifth wave is over. The button at the top right speeds things up.'), point: 'speed' },
  ] },
  { aim: T('用锥形冲锋把敌阵劈成两半', 'Split a block in two with a wedge'), steps: [
    { say: T('先造一座「勇士营」。勇士力气最大，冲锋时由他们打头。', 'Start with a warrior camp. Nobody is stronger, so they lead every charge.'), point: 'warriors', pin: spot('warriors'), look: 'pin', hold: true, until: all('warriors') },
    { say: T('再造一座「兵营」，跟在后面往里凿。', 'Then a barracks, to drive in behind them.'), point: 'barracks', pin: spot('barracks'), hold: true, until: all('barracks') },
    { say: T('敌人排着密密的方阵过来了。等他们走近，点「锥形」：附近的队伍自己拼成一个大锥，冲向最合适的敌阵。', 'They come in one dense square. Once they are near, tap “Wedge”: the troops nearby form up by themselves and charge the best target.'), point: 'order-wedge', until: did('order-wedge') },
    { say: T('他们会列好锥形，等敌阵走近了一起冲，从中间把人推开。没劈开也不要紧，军令歇好了再冲一次。', 'They form up, wait until the block is near and charge as one, to push it apart down the middle. If it does not split, charge again as soon as the command is ready.'), point: again('wedge'), pin: front, until: (b, s) => s.events.has('split') || b.tally.commands >= 4 },
    { say: T('敌阵一断成两半，两半都被夹在中间，同时挨好几个方向的打。这样比迎头硬撞省人多了。', 'Once a block is cut in two, each half is struck from several sides at once. That costs far fewer of yours than meeting it head on.') },
    { say: T('也可以自己挑目标：按住「锥形」，往战场上拖，拖到想打的敌阵上松手。', 'You can pick the target yourself: press “Wedge”, drag onto the field and let go over the block you want.'), point: 'order-wedge', until: did('aimed') },
    { say: T('后两波有盾阵，正面砍不动。锥形冲锋专破盾墙，等它走近就冲上去！', 'The last two waves bring a wall of shields that nobody hacks through. A wedge breaks it open, so charge when it is near!'), point: b => (b.wave >= 4 ? 'order-wedge' : undefined), until: did('shieldbreak') },
    { say: T('盾一碎，后面的人就好打了。继续守住！', 'Without their shields they are easy prey. Hold on!') },
  ] },
  { aim: T('用长蛇围住敌阵，让里层使不上劲', 'Shut a block in with a snake'), steps: [
    { say: T('长枪兵把枪尖对着正前方，迎头撞上去要吃大亏。造一座「勇士营」和一座「兵营」，勇士的斧头专砍枪杆。', 'Pikemen point their pikes straight ahead, and whoever runs into them pays for it. Build a warrior camp and a barracks: axes hew the shafts.'), point: missing('warriors', 'barracks'), pin: spot('warriors', 'barracks'), look: 'pin', hold: true, until: all('warriors', 'barracks') },
    { say: T('等枪阵走近，点「长蛇」：队伍绕着敌阵盘成一圈，枪尖顾不了四面。', 'When they are near, tap “Snake”: your troops wind round the block, and pikes cannot point everywhere.'), point: 'order-snake', until: did('order-snake') },
    { say: T('让他们绕过去，把口子合上……没围住就等军令歇好，再来一次。', 'Let them get round and close the ring… If it does not close, try again as soon as the command is ready.'), point: again('snake'), pin: front, until: (b, s) => s.events.has('ring-snake') || b.tally.commands >= 4 },
    { say: T('口子一合上，里层的敌人就够不着你，外层每一个都要同时对付好几个人。上方兵力条里灰色那段，就是被困住、动不了手的敌人。', 'Once the ring is closed, those inside cannot reach you, and each of those outside has several of yours at him. The grey part of the bar at the top shows how many of them can do nothing.') },
    { say: T('敌阵头上的徽章就是他们的胆气，边框烧完，整队会溃逃或投降。围住一队，打到他们崩溃为止。', 'The badge above a block shows its courage. When its rim has burnt down the whole block runs or gives up. Surround one and keep at it until it breaks.'), until: (b, s) => s.events.has('rout') || s.events.has('yield') || b.wave >= 4 },
    { say: T('遇上厚厚的方阵，先用「锥形」劈开，再用「长蛇」围住一半。一招接一招就是「连环」，军令也会歇得更快。', 'Against a thick square, split it with a wedge and then wind a snake round one half. One feat right after another makes a chain, and your commands are ready again sooner.'), point: b => (b.readiness('wedge') >= 1 ? 'order-wedge' : 'order-snake'), until: b => b.tally.chain >= 2 },
    { say: T('记住：枪阵用长蛇，方阵先劈后围。守住这五波！', 'Remember: a snake for pikes, and split a square before you surround it. Hold out for five waves!') },
  ] },
  { aim: T('张开飞翼，等大军撞进来', 'Open the wings and let the flood run in'), steps: [
    { say: T('这一关敌军像潮水一样多。先造两座兵营，「兵营」「勇士营」都行。', 'They come like a flood this time. Build two camps first, barracks or warriors.'), point: b => (count(b, 'barracks') ? 'warriors' : 'barracks'), pin: b => siteFor(b, count(b, 'barracks') ? 'warriors' : 'barracks', count(b, 'barracks', 'warriors') ? .64 : .72), look: 'pin', hold: true, until: b => count(b, 'barracks', 'warriors') >= 2 },
    { say: T('趁他们还没到，点「飞翼」：队伍展开成 V 字，开口朝着敌人，两翼跑在前面。', 'Before they arrive tap “Wing”: your troops open into a V towards them, its wings reaching ahead.'), point: 'order-vee', until: did('order-vee') },
    { say: T('别急，让他们自己撞进来。扑空了就等军令歇好，再张一次。', 'Steady. Let them run into it. If they miss it, open the wings again as soon as the command is ready.'), point: again('vee'), pin: front, until: (b, s) => s.events.has('ring-vee') || b.tally.commands >= 4 },
    { say: T('两翼一合拢，就是三面夹击。飞翼要提前张好，等敌人来撞；长蛇是追上去围。来得早用飞翼，来得晚用长蛇。', 'When the wings close, they are struck from three sides. A wing has to be open before they come, while a snake goes after them. Early: wing. Late: snake.') },
    { say: T('疾行幼魔跑得快，专钻空子。水晶旁边留一座「箭塔」。', 'Runners are quick and find every gap. Keep an arrow tower by the crystal.'), point: 'arrow', pin: b => siteFor(b, 'arrow', .84), until: all('arrow') },
    { say: T('人越多，翼展得越宽。继续练兵、升级，守住五波！', 'The more you are, the wider the wings. Keep training and upgrading for five waves!') },
  ] },
  { aim: T('摆却月阵，以少挡多', 'Make a stand in a half moon'), steps: [
    { say: T('造一座「兵营」，再在路边造一座「火焰塔」。火焰塔够不远，但一喷就是一片。', 'Build a barracks, and a flame tower right by the road. Its reach is short, but it burns whole rows.'), point: missing('barracks', 'flame'), pin: spot('barracks', 'flame'), look: 'pin', hold: true, until: all('barracks', 'flame') },
    { say: T('骑兵冲起来又快又狠，围也围不上。点「却月」：队伍退到一处，弧形朝外站稳。', 'Riders come fast and hard, and nothing gets round them. Tap “Moon”: your troops fall back to one spot and stand firm in a bow drawn outwards.'), point: 'order-moon', until: did('order-moon') },
    { say: T('看，敌人越多，弧前就越挤，能动手的只有那么几个。圈里的人反倒越打越狠。', 'Look: the more of them, the bigger the crush before the bow, and only a few can strike. Those inside fight all the harder.'), pin: front, until: (b, s) => s.events.has('ring-moon') && b.tally.slain >= 24 },
    { say: T('守在哪里，自己挑：按住「却月」拖到火焰塔旁边，在火力里死守最划算。', 'Choose the spot yourself: drag “Moon” to the flame tower. A stand is worth most under fire.'), point: 'order-moon', pin: b => first(b, 'flame'), until: did('aimed') },
    { say: T('骑兵用却月，步兵用锥形和长蛇。守住五波！', 'Half moon for riders, wedge and snake for foot soldiers. Hold out for five waves!') },
  ] },
  { aim: T('练三才小队：一盾、一刀、一击', 'Bands of three: shield, blade, and one blow'), steps: [
    { say: T('这回士兵学会了「三才小队」：三人一组，一人举盾挡在前面，一人主攻逼出破绽，一人绕到背后一击破敌。造一座「兵营」看看。', 'Your soldiers have learnt to fight in bands of three: one holds the shield, one forces a gap, and one gets behind and strikes home. Build a barracks and watch.'), point: 'barracks', pin: spot('barracks'), look: 'pin', hold: true, until: all('barracks') },
    { say: T('点开兵营，在「阵形」里选「长蛇阵」。小队能拼成任何阵形，方的、长的、V 字的都行。', 'Open the barracks and choose the long snake as its formation. Bands can make up any shape: square, long or V.'), point: 'form-snake', pin: b => campOf(b, 'barracks'), hold: true, until: b => b.buildings.some(o => !!o.form) },
    { say: T('凑近看：盾牌架住兵器，旁边那人趁空一刀。亮一下，就是「破绽一击」。', 'Look closely: the shield catches the weapon, and the man beside it takes his chance. That flash is an opening struck.'), pin: fight, look: 'pin', until: b => b.tally.crits >= 6 },
    { say: T('重甲蛮兵的大锤不怕盾牌，小队也吃力。造一座「炮塔」，再用「却月」把他们拖在炮口下。', 'Brutes swing hammers that do not care about shields. Build a cannon, and hold them before it with a half moon.'), point: missing('cannon'), pin: b => (count(b, 'cannon') ? null : siteFor(b, 'cannon', .74)), until: all('cannon') },
    { say: T('小队也有短处：站得近，一颗炮弹会炸到一整组。遇上爆弹和巨兽，把阵形换成「疏阵」。', 'Bands have a weakness: they stand close, and one shell catches all three. Against powder and giants go into open order.') },
    { say: T('小队加军阵，威力更大。守住五波！', 'Bands and manoeuvres together are stronger still. Hold out for five waves!') },
  ] },
  { aim: T('看清兵器，用克星去打', 'See what they carry and answer it'), steps: [
    { say: T('兵器有相克。看这张「斥候来报」：下一波是什么兵、摆什么阵、怕什么，上面都写着。第一波是长枪兵，怕斧头：造一座「勇士营」。', 'Weapons answer each other. The report of the scouts, lit up here, says who comes next, in what formation, and what they fear. First come pikemen, who fear axes: build a warrior camp.'), scouts: true, point: 'warriors', pin: spot('warriors'), look: 'pin', hold: true, until: all('warriors') },
    { say: T('枪尖都朝前，别正面撞。点「长蛇」绕上去，让勇士砍断枪杆。', 'All points face forward, so do not meet them head on. Tap “Snake”, get round them, and let the warriors hew the shafts.'), point: b => (b.crowd.count[0] ? 'order-snake' : undefined), pin: front, until: b => (b.tally.kinds.pikeman ?? 0) >= 24 },
    { say: T('第二波有飞斧手，斧头能劈翻没盾的人。造一座「兵营」，把阵形换成「龟甲阵」，盾牌遮住头顶推上去。', 'The second wave brings axe throwers, who fell anybody without a shield. Build a barracks and set its formation to the tortoise: it walks up under a roof of shields.'), point: b => missing('barracks')(b) ?? 'form-turtle', pin: b => campOf(b, 'barracks') ?? siteFor(b, 'barracks', .66), until: b => b.buildings.some(o => o.form === 'turtle') || b.wave >= 3 },
    { say: T('第三波有骑兵。点「却月」站稳了，把他们拦停。正冲起来的骑兵，长蛇围不住。', 'Riders come with the third wave. Stand firm in a half moon and bring them to a halt. No ring holds riders at a gallop.'), point: b => (b.wave >= 3 ? 'order-moon' : undefined), until: (b, s) => s.events.has('order-moon') || b.wave >= 4 },
    { say: T('第四波是盾阵。造一座「骑士营」，骑士冲劲最大，用「锥形」把盾墙凿开。', 'The fourth wave is a wall of shields. Build a knight stable: nobody charges harder. Break the wall with a wedge.'), point: b => missing('knights')(b) ?? (b.wave >= 4 ? 'order-wedge' : undefined), pin: b => (count(b, 'knights') ? null : siteFor(b, 'knights', .8)), until: did('shieldbreak') },
    { say: T('最后一波什么都有。点一下敌阵，就能看到它是什么兵、怕什么。', 'The last wave has a bit of everything. Tap a block of the horde to see what it is and what it fears.'), until: did('inspect') },
    { say: T('看清兵器，换对阵形，挨个对付。', 'Read their weapons, pick the right formation, and take them one by one.') },
  ] },
  { aim: T('筑墙挡路，对付巨兽和战车', 'Walls, giants and siege engines'), steps: [
    { say: T('点地面，英雄就会跑过去，键盘上按 WASD 也行。先让他走几步。', 'Tap the ground and the hero runs there. WASD works too. Take a few steps.'), look: 'hero', hold: true, until: (_, s) => s.walked > 5 },
    { say: T('打开「英雄」栏，选木墙，在路中间点一下，英雄会去把路堵上。敌军不会绕开，会整队撞上来。', 'Open the hero tab, pick the wooden wall and tap the middle of the road. The horde does not go around it. It runs straight into it.'), point: 'wall-wood', pin: b => onRoad(b, .52), look: 'pin', roads: true, hold: true, until: b => b.walls.length >= 2 },
    { say: T('墙后造一座「炮塔」和一座「兵营」。敌人挤在墙前，正好挨打。', 'Put a cannon and a barracks behind it. A crowd before a wall is a fine target.'), point: missing('cannon', 'barracks'), pin: spot('cannon', 'barracks'), hold: true, until: all('cannon', 'barracks') },
    { say: T('来了，让他们撞上去！墙塌了就再补一段，石墙更结实。', 'Here they come. Let them run into it! Put up another one when it falls. Stone is sturdier.'), until: did('slam') },
    { say: T(`食人魔一棒扫倒一片，别迎头上。它走近了，就把「长蛇」拖到它身上：士兵围成一圈甩出绳钩，${ROPES.hands.ogre} 个人就能把它拽倒。趁它躺着，一拥而上！`, `An ogre sweeps a whole row off its feet, so do not meet it head on. When it is near, drag “Snake” onto it: your soldiers throw ropes from all sides, and ${ROPES.hands.ogre} of them pull it down. Rush in while it lies there!`), point: b => { const g = giant(b); return g && b.readiness('snake') >= 1 && roped(b, g) ? 'order-snake' : undefined }, pin: giant, until: (b, s) => s.events.has('topple') || (b.tally.kinds.ogre ?? 0) >= 3 || b.wave >= 5 },
    { say: T('冲木车后面躲着人，车不烂他们就伤不到。炮塔、爆破雷和「锥形」冲锋都能把车撞烂。', 'Nobody behind a ram can be hurt until it is wrecked. Cannons, blast mines and a wedge all do the job.'), point: b => (b.mines.length ? 'order-wedge' : 'mine-blast'), pin: b => (b.mines.length ? null : onRoad(b, .46)), until: did('wreck') },
    { say: T('车一毁，躲着的人就露出来了。守住五波！', 'With the engine gone its crew is in the open. Hold out for five waves!') },
  ] },
  { aim: T('守住天空', 'Guard the sky'), steps: [
    { say: T('飞兵不走路，直线飞向水晶，地面上的军阵够不着他们。', 'Flyers ignore the road and head straight for the crystal, out of reach of any formation on the ground.'), look: 'core', hold: true },
    { say: T('「箭塔」「魔法塔」「圣光塔」都能打天上。在水晶附近造两座。', 'Arrow, magic and holy towers can all hit flyers. Build two near the crystal.'), point: 'arrow', pin: b => siteFor(b, 'arrow', .84), hold: true, until: b => count(b, 'arrow', 'magic', 'holy') >= 2 },
    { say: T('地上的敌人照样要挡，造一座「兵营」或「弓箭营」。弓箭手也射得到飞兵。', 'The ones on the ground still have to be met. Build a barracks or an archery range. Archers reach flyers as well.'), point: 'archers', pin: spot('archers'), hold: true, until: b => count(b, 'barracks', 'archers') >= 1 },
    { say: T('打开「空军」栏造一座飞鹰兵营。飞鹰先在营里备好，天上来了敌人才放出去。', 'Open the air tab and build an eagle roost. Eagles wait inside and only rise when something flies in.'), point: 'eagles', pin: b => (count(b, 'eagles') ? null : siteFor(b, 'eagles', .86)), until: all('eagles') },
    { say: T('点「集火」：够得着的塔全都转向最要紧的一群，伤害加五成。', 'Tap “Focus”: every tower in reach turns on the most pressing target and hits half as hard again.'), point: 'order-focus', until: did('order-focus') },
    { say: T('天上靠塔和飞鹰，地上靠军阵。守住五波！', 'Towers and eagles for the sky, formations for the ground. Hold out for five waves!') },
  ] },
  { aim: T('劈、围、打，一口气连起来', 'Split, surround, break: one long chain'), steps: [
    { say: T('先立两座兵营，再造一座「大学」。这一关军令全开。', 'Raise two camps and a university. All commands are open here.'), point: b => (count(b, 'barracks', 'warriors', 'knights') < 2 ? (count(b, 'warriors') ? 'barracks' : 'warriors') : 'university'), pin: b => (count(b, 'barracks', 'warriors', 'knights') < 2 ? siteFor(b, 'barracks', count(b, 'barracks', 'warriors', 'knights') ? .62 : .72) : siteFor(b, 'university', .86)), look: 'pin', hold: true, until: b => count(b, 'barracks', 'warriors', 'knights') >= 2 && count(b, 'university') >= 1 },
    { say: T('点大学，学「阵法操演」：所有阵形冲得更猛，也站得更稳。', 'Tap the university and study the drill square: every formation hits harder and stands firmer.'), pin: b => first(b, 'university'), hold: true, until: b => b.buildings.some(o => o.kind === 'university' && o.study) || Object.keys(b.studies).length > 3 },
    { say: T('敌军来了：先「擂鼓」，再「锥形」劈开，紧接着「长蛇」围住一半。接得上，就是三连环！', 'Here they come: beat the drums, split them with a wedge, then wind a snake round one half right away. Keep it going for a chain of three!'), point: b => (b.crowd.count[0] ? (b.wait.wedge > 0 && b.readiness('snake') >= 1 ? 'order-snake' : 'order-wedge') : undefined), until: b => b.tally.chain >= 3 },
    { say: T('每三环，全军士气大振。连环接得越长、招式越不重样，军令歇得越快。', 'Every third link fires up the whole army. The longer the chain and the more varied its feats, the sooner your commands are ready.') },
    { say: T('哪里要漏，就点「民团」。一队民兵会从地道钻出来，当场堵住，也能抄敌人的后路。', 'Where the line is about to break, tap “Militia”. They climb out of a tunnel and plug the gap, or take the horde from behind.'), point: 'order-militia', until: did('order-militia') },
    { say: T('点开一座兵营，把打法换成「包抄」。不用你下令，他们自己就会从两侧夹上去。', 'Open a camp and set its tactics to flank. Without any command they will close in from both sides.'), point: 'stance-flank', pin: b => campOf(b, 'warriors') ?? campOf(b, 'barracks'), until: b => b.buildings.some(o => o.camp && b.stanceOf(o) === 'flank') },
    { say: T('学会了全部本领！守住这五波，真正的大军在等你。', 'That is everything. Hold these five waves, and the real hordes await.') },
  ] },
]
