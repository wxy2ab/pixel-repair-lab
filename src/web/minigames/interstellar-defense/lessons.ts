// The five lessons, step by step. Every step points at the thing to press, and the battle waits for it as long as it can be done right away.
import { affords, buying, camps, has, nameOf, nearestSite, type Tip } from './coach'
import { unitById } from './content'
import { WEAK } from './crowd'
import type { Battle } from './engine'
import { t, type Side, type Text } from './types'

const say = (zh: string, en: string) => { const text: Text = t(zh, en); return () => text }
const ownSite = (battle: Battle, side: Side) => battle.contest.held(side)[0]
const drilling = (battle: Battle, side: Side) => battle.sides[side].stats.drills > 0 || battle.structs.some(s => s.side === side && s.kind === 'camp' && !!s.project)

export const LESSON_STEPS: Readonly<Record<number, readonly Tip[]>> = {
  1: [
    { text: (battle, side) => { const { zh, en } = nameOf(battle, side, 'line'); return t(`点「建造」，选${zh}，再点「自动摆放」。`, `Press Build, pick the ${en}, then “Place it for me”.`) }, mark: buying('line'), done: (battle, side) => camps(battle, side).length > 0, hold: true },
    { text: (battle, side) => { const { zh, en } = nameOf(battle, side, 'assault'); return t(`兵会自己走、自己开火，不用你管。再造一座${zh}，枪手在后，锤子在前。`, `Troops march and fight by themselves. Add an ${en}: rifles behind, hammers in front.`) }, mark: buying('assault'), done: has('assault'), hold: affords('assault') },
    { text: say('接着升级，比再造同一种划算。点一座兵营，再点「升到 2 级」：出兵更快，士兵也换上新装备。', 'Now upgrade: it pays more than another camp of the same kind. Tap one, then “Upgrade to 2”: it sends troops faster and in better gear.'), mark: (_, __, { struct }) => struct?.def?.crews ? 'upgrade' : 'camps', done: (battle, side) => camps(battle, side).some(s => s.level > 1), hold: (battle, side) => camps(battle, side).some(s => battle.sides[side].gold >= (battle.upgradePrice(s) ?? Infinity)) },
    { text: say('上面这条是双方兵力。嫌慢就点速度，最快 3 倍。', 'The bar on top compares both armies. Too slow? The speed button goes up to 3×.'), mark: () => 'speed' },
    { text: say('接着造、接着升，把对面压回去。攻下红色核心就赢！', 'Keep building and upgrading, and push them back. Take the red core to win!'), mark: () => undefined },
  ],
  2: [
    { text: say('敌军全在天上，火箭锤兵的锤子够不着。先在「研发」里造一座雷达。', 'The enemy is all in the air, out of reach of the rocket hammers. First put up a radar, under Research.'), mark: buying('radar'), done: has('radar'), hold: true },
    { text: say('雷达一圈圈扫描，十几秒一次。角上那块牌子会写出敌军都是什么兵。', 'The radar sweeps round and round, once every dozen seconds or so. The panel in the corner says what the enemy has.'), mark: () => 'radar', done: (battle, side) => !!battle.sides[side].report?.seen.length },
    { text: say('点开雷达报告，看看「怎么应对」。', 'Open the radar report and look at “How to answer”.'), mark: () => 'radar', done: (_, __, screen) => !!screen?.intel, hold: true },
    { text: (_, __) => { const { zh, en } = unitById.get('rocketeer')!.name; return t(`它建议突击营改出猎甲队：${zh}的导弹会拐弯，专打飞的。点「照办」。`, `It wants the assault camp to send ${en}s: their missiles bend after anything that flies. Press “Do it”.`) }, mark: (_, __, { intel }) => intel ? 'answers' : 'radar', done: (battle, side) => battle.sides[side].stats.retools > 0 || camps(battle, side).some(s => s.def!.crews![s.crew].id === 'rockets'), hold: true },
    { text: (battle, side) => { const { zh, en } = nameOf(battle, side, 'line'); return t(`敌军的地面兵也在路上了。再造一座${zh}：导弹手管天上，步枪手管地上。`, `Its ground troops are on their way too. Add a ${en}: missiles for the sky, rifles for the ground.`) }, mark: buying('line'), done: has('line'), hold: affords('line') },
    { text: say(`换装要几秒钟，之后就出新兵。雷达还照出了敌军的弱点：克制他们的兵每一击多打 ${Math.round((WEAK - 1) * 100)}%，打中会溅出金色火花。`, `The camp takes a few seconds to change its gear. The radar has also laid bare where the enemy is weak: whoever beats him hits ${Math.round((WEAK - 1) * 100)}% harder, and golden sparks fly.`), mark: () => undefined },
    { text: say('没有哪种兵什么都能打。看清对面，再决定出什么。攻下红色核心就赢！', 'No kind of soldier beats everything. Look at the enemy first, then decide whom to send. Take the red core to win!'), mark: () => undefined },
  ],
  3: [
    { text: (battle, side) => { const { zh, en } = nearestSite(battle, side)?.def.name ?? t('资源点', 'place'); return t(`大军只管往前打，路边的资源点要你点名才会去抢。先点发亮的${zh}。`, `The army only marches on; places by the road need your word. Tap the glowing ${en}.`) }, mark: (battle, side) => 'site:' + nearestSite(battle, side)?.index, at: nearestSite, done: (battle, side, screen) => !!screen?.site || battle.contest.raids.some(raid => raid.side === side), hold: true },
    { text: say('守军只有二十多兵力，派 50 就够。新出的兵先集结，凑够了自己出发。', 'Its guards have just over twenty strength, so 50 will do. New troops gather first and leave once there are enough.'), mark: (battle, side, { site }) => site ? 'send' : 'site:' + nearestSite(battle, side)?.index, at: nearestSite, done: (battle, side) => battle.contest.raids.some(raid => raid.side === side) || !!ownSite(battle, side), hold: true },
    { text: say('集结的时候前线会缺新兵，再造一座兵营补上。', 'While they gather, the front gets fewer troops. Build another camp to make up for it.'), mark: buying('assault'), done: (battle, side) => camps(battle, side).length > 1, hold: affords('assault') },
    { text: say('队伍到了先打守军。圈里只剩自己人时，大约 8 秒占下。', 'Once there, they fight the guards. With nobody else in the ring it takes about 8 seconds to capture.'), mark: () => undefined, done: (battle, side) => !!ownSite(battle, side) },
    { text: say('占下了！资源点各有各的好处：晶矿、加成、援军。升级叫「加固」，炮塔和产出一起涨。', 'It is yours! Places give crystals, boosts or reinforcements. Fortify one to get more turrets and better yields.'), mark: (battle, side, { site }) => { const own = ownSite(battle, side); return !own ? undefined : site?.owner === side ? 'fortify' : 'site:' + own.index }, at: ownSite, done: (battle, side) => battle.contest.held(side).some(site => site.level > 1) },
    { text: say('敌人来抢，驻军会冲出来。抢得越多，兵越多。趁现在攻下敌方核心！', 'Its garrison comes out when the enemy attacks. The more you hold, the bigger your army. Now take the enemy core!'), mark: () => undefined },
  ],
  4: [
    { text: say('点自己的核心，升到 2 级：收入更高、基地更大，还能造新建筑。', 'Tap your core and upgrade it to 2: more income, a bigger base and new buildings.'), mark: (_, __, { struct }) => struct?.kind === 'core' ? 'upgrade' : 'core', done: (battle, side) => battle.sides[side].core.level > 1, hold: (battle, side) => battle.sides[side].gold >= (battle.upgradePrice(battle.sides[side].core) ?? Infinity) },
    { text: (battle, side) => { const { zh, en } = nameOf(battle, side, 'rapid'); return t(`造一座${zh}。炮塔隔着半张地图也打得到前线，还能凌空打掉飞来的炮弹。`, `Put up a ${en}. Towers reach the front across half the field, and this one even shoots shells out of the air.`) }, mark: buying('rapid'), done: has('rapid'), hold: affords('rapid') },
    { text: say('每种兵都有绝活。点一座兵营，在「练兵」里选一个练起来。', 'Every kind of soldier has a trick of its own. Tap a camp and pick one under “Drills”.'), mark: (_, __, { struct }) => struct?.def?.crews ? 'drills' : 'camps', done: drilling, hold: (battle, side) => camps(battle, side).some(s => battle.projects(s).some(project => battle.sides[side].gold >= project.cost)) },
    { text: say('练成以后，场上的老兵也立刻学会。枪手会打枪榴弹，锤兵会蹬着火箭跳进人堆。', 'Once drilled, the veterans in the field know it at once: rifles fire grenades, hammers rocket into the crowd.'), mark: () => undefined },
    { text: (battle, side) => { const { zh, en } = nameOf(battle, side, 'arms'); return t(`想让全军一起变强，就造${zh}，在里面研发。`, `To make the whole army stronger, build a ${en} and start a project there.`) }, mark: buying('arms'), done: has('arms'), hold: affords('arms') },
    { text: say('核心、炮塔、练兵、研发都有了。压过去！', 'Core, towers, drills, research: all set. Push!'), mark: () => undefined },
  ],
  5: [
    { text: (battle, side) => { const { zh, en } = battle.sides[side].race.tactics[0].name; return t(`底下发亮的四个是战术，会自己充能。${zh}已经充满，点一下，它自己找敌人最密的地方。`, `The four that glow are tactics; they charge by themselves. ${en} is ready: press it and it finds the thickest crowd.`) }, mark: () => 'tactics', done: (battle, side) => battle.sides[side].stats.tactics > 0, hold: true },
    { text: say('想自己选落点，就按住战术，拖到战场上松手。', 'To choose the spot yourself, hold a tactic, drag it onto the field and let go.'), mark: () => 'tactics' },
    { text: say('点一座兵营，把任务改成「争夺专用」。它的兵留在基地待命，专等你派去抢资源点。', 'Tap a camp and switch its task to “Places only”. Its troops wait in the base until you send them after a place.'), mark: (_, __, { struct }) => struct?.def?.crews ? 'special' : 'camps', done: (battle, side) => battle.contest.dedicated(side), hold: true },
    { text: say('忙不过来就用上面的「托管」。建造、换编、资源点、战术可以分开交给副官。先把「换编」交出去试试。', 'Too much at once? The aide on top can take over building, squads, places and tactics, one by one. Try handing over the squads.'), mark: () => 'steward', done: (_, __, screen) => !!screen?.helped, hold: true },
    { text: say('发亮的两个按钮：眼睛是「视角」，能贴着前线看；无人机是「飞行观察」，绕战场飞一圈再回来。', 'Two buttons glow: the eye takes you close to the front, and the drone flies around the whole field and back.'), mark: () => 'views' },
    { text: say('全学会了。看雷达、换编制、抢资源点，攻下敌方核心！', 'That is all of it. Watch the radar, answer the enemy, grab the places, and take the enemy core!'), mark: () => undefined },
  ],
}
/** What a lesson has ready before it begins. */
export function prepareLesson(n: number, battle: Battle, side: Side) {
  if (n === 5) battle.sides[side].tactics[0].charge = 1
}
