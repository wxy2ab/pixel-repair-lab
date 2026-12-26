// The hundred achievements: what each is called, what has to be done for it, and which reward it brings. `deeds.ts` judges them while a
// battle runs, `laurels.ts` adds up what takes several battles. What is written here is exactly what is judged there.
import { t, type RaceId } from '../types'
import type { Honour, Series } from './types'

type Pair = readonly [zh: string, en: string]
interface Row { name: Pair; how: Pair; reward: string; of?: number; hidden?: Pair }

const CAMPAIGN: readonly Row[] = [
  { name: ['第一天值夜', 'First Night on Duty'], how: ['完成第一课「第一座兵营」。', 'Finish the first lesson.'], reward: 'badge-boots' },
  { name: ['可以交班', 'Ready to Hand Over'], how: ['完成全部五课。', 'Finish all five lessons.'], of: 5, reward: 'title-stand-in' },
  { name: ['五枚手印', 'Five Handprints'], how: ['打完星环卫队的十场主线。', 'Win all ten story battles of the Ring Guard.'], of: 10, reward: 'banner-gate',
    hidden: ['灯座上的灰，有几块被人擦掉过。', 'In a few spots the dust on the lamp base has been rubbed away.'] },
  { name: ['终于听见', 'Heard at Last'], how: ['打完虫群的十场主线。', 'Win all ten story battles of the Swarm.'], of: 10, reward: 'banner-choir',
    hidden: ['隔着一扇关紧的门，什么也听不见。', 'Behind a door that is shut tight you cannot hear a thing.'] },
  { name: ['赠予', 'A Gift'], how: ['打完光辉族的十场主线。', 'Win all ten story battles of the Radiants.'], of: 10, reward: 'banner-gift',
    hidden: ['有张旧纸，谁也没翻过面。', 'There is an old piece of paper that nobody has ever turned over.'] },
  { name: ['住址已填', 'Address Filled In'], how: ['打完暗械的十场主线。', 'Win all ten story battles of the Dark Machines.'], of: 10, reward: 'banner-service',
    hidden: ['登记表上有一栏，空了一千年。', 'One box on the form has been empty for a thousand years.'] },
  { name: ['晚安爷爷', 'Good Night, Grandpa'], how: ['打完陨岩族的十场主线。', 'Win all ten story battles of the Meteor Kin.'], of: 10, reward: 'banner-hill',
    hidden: ['有座山今晚怎么也睡不着。', 'There is a hill that cannot get to sleep tonight.'] },
  { name: ['星门重明', 'The Gate Lights Up Again'], how: ['打完五族主线，一共 50 场。', 'Win all fifty story battles of the five peoples.'], of: 50, reward: 'lamp-five',
    hidden: ['五个灯座，一个都不能空着。', 'Five lamp bases, and not one of them may stay empty.'] },
  { name: ['遗失物管理员', 'Keeper of Lost Things'], how: ['完成十场支线。', 'Finish all ten side missions.'], of: 10, reward: 'letter-lost-and-found' },
  { name: ['战术教官', 'Tactics Instructor'], how: ['完成十场战术挑战。', 'Finish all ten tactical challenges.'], of: 10, reward: 'title-instructor' },
  { name: ['早饭多把椅子', 'More Chairs at Breakfast'], how: ['完成五场共同终章。', 'Finish all five missions of the finale.'], of: 5, reward: 'page-breakfast',
    hidden: ['天亮以后的事，等天亮再说。', 'What comes after dawn can wait until dawn.'] },
  { name: ['每一班都在', 'Every Shift Covered'], how: ['80 场任务全部完成。', 'Win all eighty missions.'], of: 80, reward: 'page-rota' },
  { name: ['初见星河', 'First Sight of the Star River'], how: ['在教学和五族主线里累计拿到 30 颗星。', 'Collect 30 stars in the lessons and the five stories.'], of: 30, reward: 'page-star-river' },
  { name: ['半本夜班簿', 'Half a Shift Book'], how: ['在教学和五族主线里累计拿到 90 颗星。', 'Collect 90 stars in the lessons and the five stories.'], of: 90, reward: 'badge-shift-book' },
  { name: ['一百六十五', 'One Hundred and Sixty-Five'], how: ['教学和五族主线全部三星，一共 165 颗。', 'Earn three stars in every lesson and every story battle, 165 in all.'], of: 165, reward: 'banner-165' },
  { name: ['守门人的勋章', 'The Gatekeeper’s Medal'], how: ['五族主线里的十场守门战全部三星。', 'Earn three stars in all ten battles of the story in which the gate has to be held.'], of: 30, reward: 'badge-gatekeeper' },
  { name: ['每件都送到', 'Every Parcel Delivered'], how: ['十场支线全部三星。', 'Earn three stars in all ten side missions.'], of: 30, reward: 'badge-receipt' },
  { name: ['十道难题', 'Ten Hard Questions'], how: ['十场战术挑战全部三星。', 'Earn three stars in all ten tactical challenges.'], of: 30, reward: 'title-examiner' },
  { name: ['全员到岗', 'Everybody at Their Post'], how: ['五场共同终章全部三星。', 'Earn three stars in all five missions of the finale.'], of: 15, reward: 'halo-five-posts' },
  { name: ['满天灯火', 'A Sky Full of Lamps'], how: ['80 场任务拿到全部 240 颗星。', 'Earn all 240 stars of the eighty missions.'], of: 240, reward: 'lamp-lighthouse' },
]
const RADAR: readonly Row[] = [
  { name: ['第一次回波', 'First Echo'], how: ['让雷达扫完一圈，并在报告里看到敌军的兵力。', 'Complete a radar sweep that reports enemy troops.'], reward: 'badge-echo' },
  { name: ['接受建议', 'Taking Advice'], how: ['采纳雷达的一项建造或换编建议，让它建议的队伍真正走出兵营。', 'Follow the radar’s advice on a camp, new or changed over, and have the squad it names march out.'], reward: 'badge-good-advice' },
  { name: ['换对了', 'The Right Change'], how: ['亲自按雷达的建议换编，再由换出来的士兵击败报告里它克制的敌兵。', 'Change a camp over yourself as the radar advises, then have its new soldiers defeat one of the enemies they were meant for.'], reward: 'badge-right-change' },
  { name: ['临阵变招', 'Change of Plan'], how: ['同一局里两次换编都见效，针对的是两种不同的敌军主力。', 'In one battle, make two changes of squads that both pay off, each against a different main force.'], of: 2, reward: 'title-quick-change' },
  { name: ['提前一拍', 'One Beat Ahead'], how: ['从预测里看到敌方兵营要出的队伍，赶在它出发之前换好克制它的编制。', 'See in a forecast what an enemy camp is about to send, and have a squad that beats it ready before it marches.'], reward: 'sweep-early' },
  { name: ['七秒一圈', 'Seven Seconds a Round'], how: ['完成快速扫描的研究，接着连续两圈都在七秒左右扫完。', 'Complete the study for fast sweeps, then two rounds in a row of about seven seconds each.'], reward: 'sweep-twin' },
  { name: ['影子露面', 'Shadow in the Open'], how: ['完成快速扫描的研究，再用扫描照出一名隐身的敌人。', 'Complete the study for fast sweeps, then light up a cloaked enemy with one.'], reward: 'badge-night-eye' },
  { name: ['找到主力', 'Main Force Found'], how: ['完成锁定主力的研究，再扫一圈，标出敌军的主力兵种。', 'Complete the study that marks targets, and let the next sweep pick out the enemy’s main force.'], reward: 'sweep-plain' },
  { name: ['集火点名', 'Called Out by Name'], how: ['在同一个兵种被锁定期间，击败十名这种敌人。', 'Defeat ten enemies of a marked class while the mark stays on it.'], of: 10, reward: 'title-roll-caller' },
  { name: ['雷达全开', 'Radar at Full Power'], how: ['同一局里完成全部三项雷达研究，再扫描一圈。', 'Complete all three radar studies in one battle, then one more sweep.'], reward: 'sweep-spokes' },
  { name: ['失而复联', 'Back on the Air'], how: ['雷达被敌军拆掉以后重建，并完成一次扫描。', 'Lose your radar to the enemy, build a new one and complete a sweep.'], reward: 'sweep-broken' },
  { name: ['读懂天敌', 'Natural Enemies'], how: ['一局里让三种不同的我方士兵，各自击败一名自己克制的敌人。', 'In one battle, have three different kinds of your soldiers each defeat somebody they are good against.'], of: 3, reward: 'page-natural-enemies' },
  { name: ['空袭预警', 'Air-Raid Warning'], how: ['报告里出现飞行兵以后换编、建兵营或架防空，靠这些对策击落五名飞行敌人。', 'Answer the fliers in a report with a change of squads, a new camp or flak, and bring down five of them with it.'], of: 5, reward: 'badge-sky-watch' },
  { name: ['这次我来', 'I’ll Take This One'], how: ['战斗中从副官手里接过换编，亲自换对一次，并赢下这一局。', 'Take the choice of squads back from the aide in mid-battle, make one right change yourself, and win.'], reward: 'title-my-shift' },
  { name: ['五种答案', 'Five Answers'], how: ['用五个种族各完成一次「换对了」。', 'Make “The Right Change” once with each of the five peoples.'], of: 5, reward: 'sweep-five' },
]
const GATE: readonly Row[] = [
  { name: ['十二盏小灯', 'Twelve Small Lamps'], how: ['一直守到星门充满、十二段灯全部亮起，提前攻下敌方核心不算。', 'Hold out until the gate is charged and all twelve of its small lamps are lit; breaking the enemy core before that does not count.'], reward: 'halo-twelve' },
  { name: ['一砖未失', 'Not One Brick Lost'], how: ['守到星门充满，我方没有一座建筑被毁。', 'Hold out until the gate is charged without losing a single building.'], reward: 'badge-every-brick' },
  { name: ['最后一点亮光', 'The Last Glimmer'], how: ['星门充满时核心还在，耐久只剩两成或更少。', 'Have the gate reach full charge while your core still stands with a fifth of its strength or less.'], reward: 'letter-last-glimmer' },
  { name: ['守门接力', 'The Gatekeepers’ Relay'], how: ['用五个种族各守到一次星门充满。', 'Hold a gate until it is charged with each of the five peoples.'], of: 5, reward: 'banner-relay' },
  { name: ['第一面旗', 'First Flag'], how: ['打下一处开局时不属于我方的资源点。', 'Capture a place that was not yours when the battle began.'], reward: 'badge-first-flag' },
  { name: ['三处一线', 'Three at Once'], how: ['同时拥有三处自己打下来的资源点。', 'Hold three places at once that you have captured yourself.'], of: 3, reward: 'banner-three' },
  { name: ['夺回来', 'Taken Back'], how: ['丢掉一处资源点以后，亲自派队夺回同一处。', 'Lose a place, then send a troop yourself and capture that same place again.'], reward: 'title-not-yours' },
  { name: ['长期驻守', 'The Long Watch'], how: ['连续守住同一处资源点两分钟，其间击退一次敌方争夺。', 'Hold one place for two minutes on end and beat off an enemy attempt on it in that time.'], reward: 'letter-two-minutes' },
  { name: ['修到四级', 'Built Up to Four'], how: ['把一处 1 级时打下来的资源点修到 4 级。', 'Capture a place at level 1 and build it up to level 4.'], reward: 'badge-builder' },
  { name: ['叫来援军', 'Help Arrives'], how: ['让资源点引来的中立援军上场，并击败一名敌方士兵。', 'Have neutral troops that a place has called in take the field and defeat an enemy soldier.'], reward: 'badge-lending-hand' },
  { name: ['阵地医生', 'Field Doctor'], how: ['占住纳米云，让它真正治好我方伤员的一些伤。', 'Hold a nano cloud and let it give wounded soldiers of yours some of their health back.'], reward: 'badge-field-medic' },
  { name: ['前线传送', 'Through the Front Gate'], how: ['打下前线传送门，让一队新兵从那里走上战场。', 'Capture a front gate and have a new squad step onto the field there.'], reward: 'badge-front-door' },
  { name: ['双重收益', 'Double Dividend'], how: ['同一局里，让两种自己打下来的资源点都真正派上用场。', 'In one battle, have two different kinds of places you have captured really do something for you.'], of: 2, reward: 'letter-double-entry' },
  { name: ['营救成功', 'All Three Home'], how: ['在支线「一颗小星回家」里把三名石童都送回家。', 'Bring all three stone children home in the side mission “A Small Star Comes Home”.'], of: 3, reward: 'letter-stone-children' },
  { name: ['环上足迹', 'Footprints Around the Ring'], how: ['亲自派队打下全部十二类资源点，可以分几局完成。', 'Capture all twelve kinds of places with troops you have sent yourself, over as many battles as it takes.'], of: 12, reward: 'page-footprints' },
]
const HUMAN: readonly Row[] = [
  { name: ['听我口令', 'On My Word'], how: ['让星环卫队的「齐射」打中敌军。', 'Hit an enemy with a volley of the Ring Guard.'], reward: 'paint-human-silver' },
  { name: ['再站起来', 'On Your Feet Again'], how: ['一局里让医疗机兵治疗五名不同的伤员。', 'Have medic mechs treat five different wounded soldiers in one battle.'], of: 5, reward: 'lamp-lantern' },
  { name: ['天罚落点', 'Judgement Falls'], how: ['天罚重炮一发炮弹炸中五名敌兵。', 'Hit five enemy soldiers with a single shell of a Judgement gun.'], of: 5, reward: 'halo-sentry' },
  { name: ['穹顶之下', 'Under the Dome'], how: ['一局里让应急穹顶挡下三次来袭，或者挡下一次足以致命的攻击。', 'In one battle, have emergency domes stop three attacks, or one that would have been deadly.'], of: 3, reward: 'page-gatehouse' },
  { name: ['封锁空域', 'No-Fly Zone'], how: ['导弹手在一局里击落两艘日轮舰。', 'Bring down two sunships with rocketeers in one battle.'], of: 2, reward: 'paint-human-amber' },
]
const SWARM: readonly Row[] = [
  { name: ['又来一窝', 'Another Clutch'], how: ['虫群的天赋「不灭」在一局里触发两次。', 'Have the Swarm’s gift, Undying, come into its own twice in one battle.'], of: 2, reward: 'paint-swarm-ochre' },
  { name: ['从地下问好', 'Greetings from Below'], how: ['潜地虫破土而出时打中敌方后排。', 'Have a burrower break out of the ground and hit somebody in the enemy’s back row.'], reward: 'lamp-egg' },
  { name: ['小心滚动', 'Mind the Rolling'], how: ['一只爆裂虫一次炸中三名敌兵。', 'Hit three enemy soldiers with one popper.'], of: 3, reward: 'halo-lullaby' },
  { name: ['一窝接一窝', 'Nest After Nest'], how: ['虫母在一场战斗里孵出十只小虫。', 'Have brood mothers hatch ten little ones in one battle.'], of: 10, reward: 'page-nest' },
  { name: ['头顶安静了', 'Quiet Overhead'], how: ['让毒蜂击败一门天罚重炮。', 'Defeat a Judgement gun with a wasp.'], reward: 'paint-swarm-violet' },
]
const RADIANT: readonly Row[] = [
  { name: ['谁的子弹', 'Whose Bullet Was That?'], how: ['镜盾卫把攻击弹回去，并让敌人受伤。', 'Have a mirror guard send a shot back and wound an enemy with it.'], reward: 'paint-radiant-dew' },
  { name: ['退后一步', 'One Step Back'], how: ['推波僧推一次，至少放倒三名敌人。', 'Knock at least three enemies off their feet with one push of a tide monk.'], of: 3, reward: 'lamp-prism' },
  { name: ['光又回来了', 'The Light Came Back'], how: ['光辉族士兵的光盾耗尽，恢复以后又挡下一次伤害。', 'Have a Radiant’s shield of light run out, come back, and stop another blow.'], reward: 'halo-corona' },
  { name: ['一线晨光', 'A Line of Dawn'], how: ['日轮舰一轮扫射打中五名不同的敌兵。', 'Hit five different enemy soldiers with one ray of a sunship.'], of: 5, reward: 'page-lanterns' },
  { name: ['灯还亮着', 'The Lamp Still Burns'], how: ['续灯人救起一名倒下的战友，之后由这名战友击败一名敌人。', 'Have a lamplighter bring back a fallen comrade, who then defeats an enemy.'], reward: 'paint-radiant-dusk' },
]
const DARK: readonly Row[] = [
  { name: ['征用成功', 'Requisitioned'], how: ['骇入机让一名敌人转到我方。', 'Bring an enemy over to your side with a hijacker.'], reward: 'paint-dark-coolant' },
  { name: ['临时同事', 'Temporary Colleague'], how: ['让一名倒戈的敌人击败原阵营的士兵。', 'Have somebody who has been brought over defeat a soldier of their old side.'], reward: 'lamp-gear' },
  { name: ['等我一下', 'Wait for Me'], how: ['静滞机定住一只巨型单位。', 'Hold a giant fast with a stasis engine.'], reward: 'halo-cogs' },
  { name: ['有去有回', 'There and Back'], how: ['影刃击败一名站在后排的远程兵，然后再活过五秒。', 'Have a shade defeat a ranged soldier of the enemy’s back row and stay alive for five more seconds.'], reward: 'page-dock' },
  { name: ['就地维修', 'Repairs on the Spot'], how: ['敌人倒下时，暗械的天赋「拆解」修好一台受损机械的一些伤。', 'When an enemy falls, have the machines’ gift, Dismantling, mend a damaged machine.'], reward: 'paint-dark-brass' },
]
const METEOR: readonly Row[] = [
  { name: ['滚过去', 'Rolling Through'], how: ['滚石一轮冲撞碰到五名不同的敌人，至少要练到一级。', 'Hit five different enemies in a single run of a rolling boulder, which takes one rank of training.'], of: 5, reward: 'paint-meteor-ash' },
  { name: ['山也会抬手', 'Even Mountains Raise a Hand'], how: ['唤岩师的石柱把一辆战车或一只巨兽抬离地面。', 'Lift a tank or a giant off the ground with the pillars of a stone caller.'], reward: 'lamp-ember' },
  { name: ['盾后的火', 'Fire Behind the Shield'], how: ['熔心僧的火绕过盾牌，烧伤举着盾的敌人。', 'Burn an enemy from behind the shield they are holding up, with the fire of an ember monk.'], reward: 'halo-strata' },
  { name: ['碎了也有用', 'Useful Even in Pieces'], how: ['陨岩族的天赋「崩裂」击败一名敌人。', 'Defeat an enemy with the Meteor Kin’s gift, Bursting hearts.'], reward: 'page-mountain' },
  { name: ['石头的亲戚', 'Relatives of the Stone'], how: ['裂晶怪分裂出的小晶怪上场并打伤敌人。', 'Have the little ones that come out of a splitter join in and wound an enemy.'], reward: 'paint-meteor-clay' },
]
const COMMAND: readonly Row[] = [
  { name: ['连环摔倒', 'Chain of Tumbles'], how: ['一次冲击撞出去的敌人撞倒别人，被撞的人又撞到下一个。', 'Send an enemy flying into somebody who then tumbles into yet another.'], of: 2, reward: 'title-first-push' },
  { name: ['飞出桥面', 'Off the Bridge'], how: ['把一名敌人打下悬崖。', 'Knock an enemy over the edge of the world.'], reward: 'badge-one-way' },
  { name: ['从深空回来', 'Back from Deep Space'], how: ['我方士兵被击飞后活着落地，爬起来，又打伤一名敌人。', 'Have a soldier of yours be sent flying, land alive, get up again and wound an enemy.'], reward: 'letter-caught' },
  { name: ['破盾时机', 'When the Shield Breaks'], how: ['打破敌人手里的盾，五秒内击败持盾的人。', 'Break the shield in an enemy’s hands and defeat its bearer within five seconds.'], reward: 'badge-broken-shield' },
  { name: ['守住背后', 'Watching Your Back'], how: ['敌方刺客摸进我方核心防区，还没伤到核心就被击败。', 'Defeat an enemy assassin who has slipped into the ring around your core, before the core has been touched.'], reward: 'title-eyes-behind' },
  { name: ['技艺初成', 'First Lessons Learned'], how: ['完成第一次兵种训练。', 'Complete the training of a unit for the first time.'], reward: 'badge-first-drill' },
  { name: ['登峰', 'The Summit'], how: ['把一种兵的绝活练到三级。', 'Drill the skill of one kind of unit up to rank 3.'], of: 3, reward: 'badge-summit' },
  { name: ['老兵新招', 'Old Hand, New Trick'], how: ['训练完成前就在场的士兵，用出升级后的绝活。', 'Have a soldier who was on the field before a drill was finished use the skill at its new rank.'], reward: 'title-old-hand' },
  { name: ['双线培养', 'Two at the Top'], how: ['同一局里把两种兵都练到三级。', 'Drill two different kinds of units up to rank 3 in one battle.'], of: 2, reward: 'badge-two-stars' },
  { name: ['核心六级', 'Core Level Six'], how: ['把核心升到最高的六级。', 'Raise your core to level 6, the highest there is.'], of: 6, reward: 'letter-inspection' },
  { name: ['四级兵营', 'A Level Four Camp'], how: ['把一座兵营升到四级，并由它派出一队兵。', 'Raise a camp to level 4 and have it send out a squad.'], reward: 'badge-extension' },
  { name: ['五族战术', 'Tactics of Five Peoples'], how: ['让五族共二十种主动战术都真正生效，可以分几局完成。', 'Have all twenty tactics of the five peoples take effect, over as many battles as it takes.'], of: 20, reward: 'halo-twenty-steps' },
  { name: ['亲自指挥', 'In Command'], how: ['完成一场教学以外的任务，整局没有把任何事交给副官。', 'Win a mission other than the lessons without handing anything over to the aide at any time.'], reward: 'banner-commander' },
  { name: ['扳回一城', 'Turned Around'], how: ['核心一度低于三成，最后还是攻下了敌方核心。', 'Take the enemy core after your own has been below 30%.'], reward: 'title-came-back' },
  { name: ['轮到我了', 'My Turn'], how: ['同一局里亲自换对一次兵、放中一次战术、派队打下一处资源点，并取胜。', 'In one battle, make a right change of squads, land a tactic and capture a place, all by your own orders, and win.'], reward: 'title-on-site' },
]
const FREE: readonly Row[] = [
  { name: ['换座星球', 'Another Planet'], how: ['在六张地图上各赢一场标准自由战。', 'Win a standard free battle on each of the six maps.'], of: 6, reward: 'badge-six-planets' },
  { name: ['五族统帅', 'Commander of Five Peoples'], how: ['用五个种族各赢一场标准自由战。', 'Win a standard free battle with each of the five peoples.'], of: 5, reward: 'title-five-peoples' },
  { name: ['看遍天空', 'Every Kind of Sky'], how: ['在九种天象下各赢一场任务，而且天象在这一局里真正出现过。', 'Win a mission under each of the nine skies, after the sky has shown what it can do.'], of: 9, reward: 'sweep-weather' },
  { name: ['全员点名', 'Roll Call'], how: ['亲自安排兵营，让五十种主力兵都上过场，可以分几局完成。', 'Set up camps yourself until all fifty main units have taken the field, over as many battles as it takes.'], of: 50, reward: 'title-every-name' },
  { name: ['实战课堂', 'Live Lessons'], how: ['让十五类主力兵各击败一次自己克制的敌人，可以分几局完成。', 'Have each of the fifteen classes defeat somebody it is good against, over as many battles as it takes.'], of: 15, reward: 'badge-classroom' },
  { name: ['五档试炼', 'Five Grades of Trial'], how: ['在五档难度上各赢一场标准自由战。', 'Win a standard free battle at each of the five difficulties.'], of: 5, reward: 'title-all-grades' },
  { name: ['第一轮守夜', 'First Round of the Night'], how: ['在无尽守门里守住五波。', 'Hold five waves of the endless watch.'], of: 5, reward: 'badge-first-round' },
  { name: ['远方来客', 'Guests from Afar'], how: ['在无尽守门里击退第十波的精英。', 'Beat the elites of the tenth wave of the endless watch.'], of: 10, reward: 'letter-guests' },
  { name: ['黎明之前', 'Before Dawn'], how: ['在无尽守门里守住第二十波。', 'Hold the twentieth wave of the endless watch.'], of: 20, reward: 'lamp-candle' },
  { name: ['五族轮值', 'Five Peoples on Rotation'], how: ['用五个种族各守住一次无尽守门的第十波。', 'Hold the tenth wave of the endless watch with each of the five peoples.'], of: 5, reward: 'halo-rota' },
]
const CHAPTERS: readonly (readonly [Series, readonly Row[]])[] = [['campaign', CAMPAIGN], ['radar', RADAR], ['gate', GATE], ['human', HUMAN], ['swarm', SWARM], ['radiant', RADIANT], ['dark', DARK], ['meteor', METEOR], ['command', COMMAND], ['free', FREE]]

export const HONOURS: readonly Honour[] = CHAPTERS.flatMap(([series, rows]) => rows.map(row => ({ series, row }))).map(({ series, row: { name, how, hidden, of, reward } }, k) => ({
  id: 'A' + String(k + 1).padStart(2, '0'), series, name: t(...name), how: t(...how), ...hidden && { hidden: t(...hidden) }, ...of !== undefined && { of }, reward,
}))
export const honourById: ReadonlyMap<string, Honour> = new Map(HONOURS.map(o => [o.id, o]))
/** The five series that belong to one people, and in the order of the list. */
export const isRace = (series: Series): series is RaceId => !['campaign', 'radar', 'gate', 'command', 'free'].includes(series)
