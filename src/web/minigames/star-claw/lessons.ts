// The five lessons, step by step. Each battle goes on while they run; every step points at the thing to press.
import { buying, camps, nearestSite, type Tip } from './coach'
import type { Battle } from './engine'
import { t, type BuildDef, type Side, type Text } from './types'

const nameOf = (battle: Battle, side: Side, role: BuildDef['role']) => battle.sides[side].race.builds.find(b => b.role === role)!.name
const has = (role: BuildDef['role']) => (battle: Battle, side: Side) => battle.structs.some(s => s.side === side && s.def?.role === role)
const say = (zh: string, en: string) => { const text: Text = t(zh, en); return () => text }
const ownSite = (battle: Battle, side: Side) => battle.contest.held(side)[0]

export const LESSON_STEPS: Readonly<Record<number, readonly Tip[]>> = {
  1: [
    { text: (battle, side) => { const { zh, en } = nameOf(battle, side, 'infantry'); return t(`点「建造」，选${zh}，再点「自动摆放」。`, `Press Build, pick the ${en}, then “Place it for me”.`) }, mark: buying('infantry'), done: (battle, side) => camps(battle, side).length > 0, hold: true },
    { text: (battle, side) => { const { zh, en } = nameOf(battle, side, 'veterans'); return t(`兵会自己走、自己开火，不用你管。再造一座${zh}，两种兵搭配更强。`, `Troops march and fire by themselves. Add a ${en}: two kinds together are stronger.`) }, mark: buying('veterans'), done: has('veterans') },
    { text: say('接着升级，比再造同一种划算。点一座兵营，再点「升到 2 级」：出兵更快，士兵也换上新装备。', 'Now upgrade: it pays more than another camp of the same kind. Tap one, then “Upgrade to 2”: it sends troops faster and in better gear.'), mark: (_, __, { struct }) => struct?.def?.troops ? 'upgrade' : 'camps', done: (battle, side) => camps(battle, side).some(s => s.level > 1) },
    { text: say('上面这条是双方兵力。嫌慢就点速度，最快 3 倍。', 'The bar on top compares both armies. Too slow? The speed button goes up to 3×.'), mark: () => 'speed' },
    { text: say('接着造、接着升，把对面压回去。攻下红色核心就赢！', 'Keep building and upgrading, and push them back. Take the red core to win!'), mark: () => undefined },
  ],
  2: [
    { text: (battle, side) => { const { zh, en } = nearestSite(battle, side)?.def.name ?? t('资源点', 'place'); return t(`大军只管往前打，路边的资源点要你点名才会去抢。先点发亮的${zh}。`, `The army only marches on; places by the road need your word. Tap the glowing ${en}.`) }, mark: (battle, side) => 'site:' + nearestSite(battle, side)?.index, at: nearestSite, done: (battle, side, screen) => !!screen?.site || battle.contest.raids.some(raid => raid.side === side) },
    { text: say('守军只有二十多兵力，派 50 就够。新出的兵先集结，凑够了自己出发。', 'Its guards have just over twenty strength, so 50 will do. New troops gather first and leave once there are enough.'), mark: (battle, side, { site }) => site ? 'send' : 'site:' + nearestSite(battle, side)?.index, at: nearestSite, done: (battle, side) => battle.contest.raids.some(raid => raid.side === side) || !!ownSite(battle, side) },
    { text: say('集结的时候前线会缺新兵，再造一座兵营补上。', 'While they gather, the front gets fewer troops. Build another camp to make up for it.'), mark: buying('veterans'), done: (battle, side) => camps(battle, side).length > 1 },
    { text: say('队伍到了先打守军。圈里只剩自己人时，大约 8 秒占下。', 'Once there, they fight the guards. With nobody else in the ring it takes about 8 seconds to capture.'), mark: () => undefined, done: (battle, side) => !!ownSite(battle, side) },
    { text: say('占下了！每处资源点的好处都不一样：晶矿、加成、援军。点开就能看到。', 'It is yours! Every place gives something else: crystals, boosts, reinforcements. Tap one to see.'), mark: () => undefined },
    { text: say('抢得越多，兵越多。趁现在攻下敌方核心！', 'The more you hold, the bigger your army. Now take the enemy core!'), mark: () => undefined },
  ],
  3: [
    { text: say('点自己的核心，升到 2 级：收入更高、基地更大，还能造新建筑。', 'Tap your core and upgrade it to 2: more income, a bigger base and new buildings.'), mark: (_, __, { struct }) => struct?.kind === 'core' ? 'upgrade' : 'core', done: (battle, side) => battle.sides[side].core.level > 1 },
    { text: (battle, side) => { const { zh, en } = nameOf(battle, side, 'missile'); return t(`敌人会飞。造一座${zh}，它专打天上的。`, `The enemy has wings. Build a ${en}, it is made for them.`) }, mark: buying('missile'), done: has('missile') },
    { text: (battle, side) => { const { zh, en } = nameOf(battle, side, 'arms'); return t(`再造一座${zh}，研发就在里面做。`, `Now build a ${en}: that is where research happens.`) }, mark: buying('arms'), done: has('arms') },
    { text: say('点开它，选一项研发。做完就一直有效，全军一起变强。', 'Tap it and pick a project. It stays for good and makes the whole army stronger.'), mark: (_, __, { struct }) => struct?.def?.research ? 'research' : 'halls', done: (battle, side) => battle.sides[side].done.size > 0 || battle.structs.some(s => s.side === side && !!s.project) },
    { text: say('炮塔隔着半张地图也打得到前线，不怕离得远。', 'Towers reach the front across half the field, so distance does not matter.'), mark: () => undefined },
    { text: say('核心、兵营、炮塔、研发都有了。压过去！', 'Core, camps, towers, research: all set. Push!'), mark: () => undefined },
  ],
  4: [
    { text: say('点一座兵营，把任务改成「争夺专用」。它的兵留在基地待命，不上前线。', 'Tap a camp and switch its task to “Places only”. Its troops wait in the base instead of joining the front.'), mark: (_, __, { struct }) => struct?.def?.troops ? 'special' : 'camps', done: (battle, side) => battle.contest.dedicated(side) },
    { text: say('晶矿旁边的小旗就是待命的兵。攒到 40 再出手。', 'The little flag next to your crystals counts them. Wait until there are 40.'), mark: () => undefined, done: (battle, side) => battle.contest.reserve[side] >= 40 || battle.contest.hunts[side].length > 0 },
    { text: say('点一处资源点，再点「争夺」。专用部队全体出动，占下为止。', 'Tap a place, then “Go for it”. All of them set out and fight until it is taken.'), mark: (battle, side, { site }) => site ? 'hunt' : 'site:' + nearestSite(battle, side)?.index, at: nearestSite, done: (battle, side) => battle.contest.hunts[side].length > 0 || !!ownSite(battle, side) },
    { text: say('占下以后点「加固」：炮塔、产出和驻军上限一起涨。', 'Once it is yours, fortify it: more turrets, better yields and more room for troops.'), mark: (battle, side, { site }) => { const own = ownSite(battle, side); return !own ? undefined : site?.owner === side ? 'fortify' : 'site:' + own.index }, at: ownSite, done: (battle, side) => battle.contest.held(side).some(site => site.level > 1) },
    { text: say('多余的兵会住进去驻守，敌人来抢就冲出来。缺了人，专用兵营自动补。', 'Spare troops move in and come out when the enemy attacks. Your dedicated camps fill the gaps by themselves.'), mark: () => undefined },
    { text: say('让专用部队一处接一处地抢，大军趁机压过去！', 'Send them from place to place while the main army pushes on!'), mark: () => undefined },
  ],
  5: [
    { text: (battle, side) => { const { zh, en } = battle.sides[side].race.tactics[0].name; return t(`发亮的四个是战术，会自己充能。${zh}已经充满，点一下，它自己找敌人最密的地方。`, `The four that glow are tactics; they charge by themselves. ${en} is ready: press it and it finds the thickest crowd.`) }, mark: () => 'tactics', done: (battle, side) => battle.sides[side].stats.tactics > 0 },
    { text: say('想自己选落点，就按住战术，拖到战场上松手。', 'To choose the spot yourself, hold a tactic, drag it onto the field and let go.'), mark: () => 'tactics' },
    { text: say('忙不过来就用上面的「托管」。建造、资源点、战术可以分开交给 AI。先把「建造」交出去试试。', 'Too much at once? The AI on top can take over building, places and tactics, one by one. Try handing it the base.'), mark: () => 'steward', done: (_, __, screen) => !!screen?.helped },
    { text: say('发亮的两个按钮：眼睛是「视角」，能贴着前线看；无人机是「飞行观察」，绕战场飞一圈再回来。', 'Two buttons glow: the eye takes you close to the front, and the drone flies around the whole field and back.'), mark: () => 'views' },
    { text: (battle, side) => { const { zh, en } = battle.sides[side].race.resort.name; return t(`还有最后一招「${zh}」：充能要 3 分钟，被压到绝境时才能放，一局一次。`, `One last trick: ${en}. It takes 3 minutes to charge, works only on the brink of defeat, and only once.`) }, mark: () => undefined },
    { text: say('全学会了。造满、升满、抢满，攻下敌方核心！', 'That is all of it. Build, upgrade, grab every place, and take the enemy core!'), mark: () => undefined },
  ],
}
/** What a lesson has ready before it begins. */
export function prepareLesson(n: number, battle: Battle, side: Side) {
  if (n === 5) battle.sides[side].tactics[0].charge = 1
}
