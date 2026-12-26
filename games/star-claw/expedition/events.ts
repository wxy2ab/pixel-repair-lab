// What happens at the quiet stops. Every choice is a trade, and what it does is said before one makes it.
import type { GlyphName } from '../../../src/web/minigames/star-claw/glyphs'
import { t, type SkyId, type Text } from '../../../src/web/minigames/star-claw/types'
import type { School } from './boosts'
import type { Gains } from './gains'

export type EventKind = 'planet' | 'repair' | 'ruins' | 'neutral'
/** Something that lasts for the next few battles. */
export interface Perk { name: Text; left: number; own?: Gains; foe?: Gains }
export interface Deal {
  /** Share of the core that is mended or lost, for good stronger, crystals in the hold, spare cores. */
  wear?: number; hull?: number; cargo?: number; spare?: number
  /** One boost out of a school, or out of all; a choice of three, rare ones when `draw` is 2. */
  boost?: School | 'any'; draw?: 1 | 2
  perk?: Perk
}
/** A quiet stop that turns into a battle. */
export interface Brawl { title: Text; tip: Text; foe?: Gains; mine?: Gains; sky?: SkyId; places?: number; own?: true; gentle?: true; eco?: number }
export interface Option {
  name: Text; deal?: Deal; say: Text
  /** Chance of `deal`; otherwise it is `slip`. */
  odds?: number; slip?: Deal; sorry?: Text
  brawl?: Brawl
}
export interface Happening { id: string; kind: EventKind; name: Text; tale: Text; options: readonly Option[] }
export const QUIET: Record<EventKind, { name: Text; tip: Text; glyph: GlyphName }> = {
  planet: { name: t('资源星', 'Resource world'), tip: t('有晶矿，也有别的东西可以带走', 'Crystals, and other things worth taking along'), glyph: 'ore' },
  repair: { name: t('维修站', 'Repair station'), tip: t('修核心，或者把它改得更结实', 'Mend the core, or make it stronger'), glyph: 'heart' },
  ruins: { name: t('科技遗迹', 'Tech ruins'), tip: t('旧日的技术，代价写在门上', 'Technology of old; the price is written on the door'), glyph: 'relics' },
  neutral: { name: t('中立势力', 'Neutral forces'), tip: t('可以谈，也可以打', 'They talk, and they fight'), glyph: 'mercs' },
}
export const EVENTS: readonly Happening[] = [
  { id: 'thincrust', kind: 'planet', name: t('薄壳晶原', 'Thin Crust'), tale: t('一脚踩下去，地面咯吱作响，裂缝里全是晶光。勘测员说底下还有更大的，就是不知道撑不撑得住。', 'The ground creaks under every step and light shines from the cracks. There is more below, says the surveyor, if the crust holds.'), options: [
    { name: t('只捡露在外面的', 'Take what lies bare'), deal: { cargo: 70 }, say: t('半天工夫，货舱多了几筐晶矿。', 'Half a day later there are a few more baskets in the hold.') },
    { name: t('往深处钻', 'Drill deeper'), odds: .6, deal: { cargo: 170 }, say: t('钻头捅穿了晶洞，整整装了三船。', 'The drill broke into a cave of crystal: three full loads.'), slip: { cargo: 40, wear: -.14 }, sorry: t('地壳塌了一片，核心跟着陷下去，费了好大劲才拔出来。', 'The crust gave way and the core sank with it. Pulling it out cost some plates.') },
    { name: t('抄下这里的开采法', 'Copy how it is mined here'), deal: { boost: 'mine' }, say: t('老矿工留下的图纸，比晶矿值钱。', 'The plans the old miners left are worth more than crystals.') } ] },
  { id: 'tanker', kind: 'planet', name: t('搁浅的油船', 'Stranded Tanker'), tale: t('一艘老油船斜插在沙地里，船壳比我们的核心还厚。油舱是满的。', 'An old tanker sticks out of the sand, its hull thicker than our core. The tanks are full.'), options: [
    { name: t('把油抽干，换成晶矿', 'Drain it and trade the fuel'), deal: { cargo: 100 }, say: t('路过的商船当场付了款。', 'A passing trader paid on the spot.') },
    { name: t('切下船壳，焊到核心上', 'Weld its hull onto the core'), deal: { hull: .15 }, say: t('焊缝不好看，但是真的厚。', 'The seams are ugly, but thick.') },
    { name: t('灌满自己的油箱', 'Fill our own tanks'), deal: { perk: { name: t('满箱燃料', 'Full tanks'), left: 3, own: { mods: { speed: .12, haste: .08 } } } }, say: t('引擎的声音都变了，一路轰着往前。', 'The engines sound different now.') } ] },
  { id: 'strike', kind: 'planet', name: t('机器人罢工', 'Robots on Strike'), tale: t('矿场的机器人全坐在地上，举着牌子：「零件，或者自由」。矿主早就跑了。', 'All the robots of the mine sit on the ground with a sign: spare parts or freedom. The owner is long gone.'), options: [
    { name: t('给它们换零件', 'Give them parts'), deal: { cargo: -40, perk: { name: t('随军矿机', 'Robots in tow'), left: 3, own: { eco: .16 } } }, say: t('它们收起牌子，扛着钻头上了我们的船。', 'They put the sign away, shoulder their drills and come aboard.') },
    { name: t('把矿场的存货搬走', 'Clear out the stores'), deal: { cargo: 90 }, say: t('机器人看着我们搬，没拦。', 'The robots watch and do not stop us.') },
    { name: t('送它们自由，请它们搭把手', 'Set them free and ask a favour'), deal: { wear: .16 }, say: t('自由的第一天，它们选择帮我们补核心。', 'On their first day of freedom they choose to patch our core.') } ] },
  { id: 'icebox', kind: 'planet', name: t('冻住的仓库', 'Frozen Depot'), tale: t('整座仓库封在冰里，隔着冰能看见成排的晶矿箱。用炸药最快，几个星区外都听得见。', 'A whole depot under ice, rows of crates behind it. Explosives are quick, and heard several sectors away.'), options: [
    { name: t('炸开', 'Blow it open'), deal: { cargo: 150, perk: { name: t('动静太大', 'Too loud'), left: 1, foe: { gold: 260 } } }, say: t('箱子搬完了，远处也亮起了灯。', 'The crates are ours. Far away, somebody has switched on the lights.') },
    { name: t('慢慢化冰', 'Let it thaw'), deal: { cargo: 80 }, say: t('等了两天，搬走一半，另一半还冻着。', 'After two days half of it is free. The other half stays frozen.') } ] },
  { id: 'drydock', kind: 'repair', name: t('空着的船坞', 'An Empty Dock'), tale: t('船坞的主人在喝茶，工具挂得整整齐齐。「先付钱，后动手。」', 'The owner of the dock is having tea, the tools hang in a row. “Pay first, then I start.”'), options: [
    { name: t('大修', 'Full overhaul'), deal: { cargo: -60, wear: .5 }, say: t('叮叮当当一整夜，核心亮得能照人。', 'A night of hammering, and the core shines like a mirror.') },
    { name: t('自己动手', 'Do it ourselves'), deal: { wear: .25 }, say: t('借了工具，补了最大的几条缝。', 'We borrow the tools and close the widest cracks.') },
    { name: t('加厚装甲', 'Thicker plates'), deal: { cargo: -50, hull: .22 }, say: t('核心胖了一圈，结实了不止一圈。', 'The core has put on weight, all of it steel.') } ] },
  { id: 'oldhand', kind: 'repair', name: t('退休的炮匠', 'The Retired Gunsmith'), tale: t('老人围着核心转了两圈，敲了敲：「修，还是改？一天只干一样。」', 'The old hand walks around the core twice and knocks on it. “Mend or improve? One thing a day.”'), options: [
    { name: t('修核心', 'Mend the core'), deal: { wear: .32 }, say: t('每条裂缝都补过，还顺手上了漆。', 'Every crack is closed, and painted over.') },
    { name: t('改炮塔', 'Improve the towers'), deal: { boost: 'wall' }, say: t('炮塔的准星换成了老人自己磨的。', 'The towers now have sights ground by hand.') },
    { name: t('改枪械', 'Improve the guns'), deal: { boost: 'fire' }, say: t('每支枪都拆开重装了一遍，手感完全两样。', 'Every gun was taken apart and put together again. They feel different now.') } ] },
  { id: 'moss', kind: 'repair', name: t('会补缝的苔藓', 'Mending Moss'), tale: t('站里没有人，只有一种发蓝光的苔藓，专往裂缝里长，长到哪儿补到哪儿。它也吃晶矿。', 'Nobody is here but a blue glowing moss that grows into cracks and closes them. It also eats crystals.'), options: [
    { name: t('让它长满核心', 'Let it cover the core'), deal: { wear: .45, perk: { name: t('苔藓开饭', 'Hungry moss'), left: 2, own: { eco: -.1 } } }, say: t('裂缝不见了，仓库里的晶矿也开始变少。', 'The cracks are gone, and so are some of the crystals.') },
    { name: t('刮一点带走', 'Scrape off a little'), deal: { wear: .2, cargo: 20 }, say: t('够补几条缝，罐子里还剩一点能卖。', 'Enough for a few cracks, and some left to sell.') } ] },
  { id: 'twincore', kind: 'repair', name: t('另一座核心', 'Another Core'), tale: t('站台上停着一座报废的核心，和我们的同一型号。能修好它，就等于多一条命。', 'A scrapped core stands on the platform, the same model as ours. Repaired, it would be a second life.'), options: [
    { name: t('修好它，带上路', 'Repair it and take it along'), deal: { cargo: -130, spare: 1 }, say: t('备用核心已经挂在船尾。但愿用不上。', 'The spare core hangs at the stern. May we never need it.') },
    { name: t('拆它的装甲补自己', 'Use its plates for ours'), deal: { wear: .36 }, say: t('同一型号，严丝合缝。', 'The same model: every plate fits.') } ] },
  { id: 'archive', kind: 'ruins', name: t('沉睡档案馆', 'The Sleeping Archive'), tale: t('书架通到看不见的高处。管理员是一盏灯，亮一下表示可以借，灭一下表示不许碰。', 'Shelves reach up out of sight. The keeper is a lamp: one blink for yes, dark for do not touch.'), options: [
    { name: t('借一卷走', 'Borrow a scroll'), deal: { boost: 'any' }, say: t('灯亮了一下。我们记得归还日期是三百年后。', 'The lamp blinks once. It is due back in three hundred years.') },
    { name: t('撬开锁着的那一架', 'Force the locked shelf'), odds: .55, deal: { draw: 2 }, say: t('锁开了，灯没有灭。', 'The lock gives way, and the lamp stays on.'), slip: { wear: -.16 }, sorry: t('灯灭了。整座档案馆开始往下沉，我们擦着门框逃出来。', 'The lamp goes dark and the archive begins to sink. We scrape past the door frame on the way out.') },
    { name: t('擦擦灯，留点油', 'Clean the lamp and leave some oil'), deal: { wear: .1, cargo: 40 }, say: t('灯亮了很久，照出角落里一箱没人要的晶矿。', 'The lamp shines for a long time and shows us a forgotten crate in the corner.') } ] },
  { id: 'firecontrol', kind: 'ruins', name: t('还在瞄准的塔', 'Still Taking Aim'), tale: t('一座旧日火控塔缓缓转动，追着每一颗路过的星。它没有炮弹了，但从不瞄错。', 'A fire control tower of old turns slowly after every passing star. It has no shells left, and it never misses.'), options: [
    { name: t('拆下它的芯片', 'Take out its chip'), deal: { boost: 'fire' }, say: t('塔停下来，枪口有了眼睛。', 'The tower stops. Our guns can see now.') },
    { name: t('请它替我们瞄准几次', 'Ask it to aim for us'), deal: { perk: { name: t('旧塔指路', 'The tower points the way'), left: 2, own: { charge: .65, ready: [{ role: 'siege', level: 2 }] } } }, say: t('它转向下一站的方向，发出一声很轻的「嘀」。', 'It turns towards our next stop and gives a very soft beep.') } ] },
  { id: 'askingdoor', kind: 'ruins', name: t('会提问的门', 'The Door That Asks'), tale: t('门上亮起一行字：「你们要去哪里？」答对的人据说带走了好东西，答错的人门也记住了。', 'A line lights up on the door: where are you going? They say the right answer is well paid, and that the door remembers wrong ones.'), options: [
    { name: t('如实回答', 'Tell the truth'), odds: .5, deal: { draw: 2 }, say: t('门想了想，开了。', 'The door thinks about it, and opens.'), slip: { perk: { name: t('门说了出去', 'The door talked'), left: 2, foe: { gold: 180, mods: { damage: .06 } } } }, sorry: t('门没开，倒把答案广播了出去。前面的人知道我们要来了。', 'The door stays shut and broadcasts the answer. They know we are coming.') },
    { name: t('反问它', 'Ask it back'), deal: { boost: 'mind' }, say: t('它愣了很久，把整套推演方法都告诉了我们。', 'It is silent for long, then teaches us the whole method.') },
    { name: t('从窗户进去', 'Use the window'), deal: { cargo: 90, wear: -.06 }, say: t('窗框刮掉几块装甲，屋里只有晶矿。', 'The window frame costs a few plates. Inside there is only crystal.') } ] },
  { id: 'warmreactor', kind: 'ruins', name: t('还温着的反应堆', 'A Warm Reactor'), tale: t('熄灭了几千年的反应堆，摸上去还是温的。插头的形状居然对得上。', 'A reactor that went out thousands of years ago, still warm to the touch. The plug even fits.'), options: [
    { name: t('接到核心上', 'Plug the core in'), deal: { hull: .26, wear: -.1 }, say: t('核心震了一下，掉了几块漆，心跳却更有力了。', 'The core shudders and loses some paint, but its pulse is stronger.') },
    { name: t('把燃料棒分给前线', 'Hand the fuel rods to the troops'), deal: { perk: { name: t('余温弹药', 'Warm ammunition'), left: 3, own: { mods: { haste: .14 } } } }, say: t('枪管热得发亮，扣一下响两声。', 'The barrels glow, and one pull now sounds like two.') } ] },
  { id: 'hirelings', kind: 'neutral', name: t('佣兵开价', 'Swords for Hire'), tale: t('一队佣兵横在航道中间，领头的递来价目表，背面还印着优惠。', 'A band of mercenaries blocks the lane. Their leader hands over a price list, with a discount on the back.'), options: [
    { name: t('雇他们打三场', 'Hire them for three battles'), deal: { cargo: -70, perk: { name: t('佣兵随行', 'Mercenaries along'), left: 3, own: { ready: [{ role: 'infantry', level: 2 }, { role: 'veterans' }] } } }, say: t('他们收了钱，自带帐篷，自己找地方扎营。', 'They take the money, bring their own tents and set up camp.') },
    { name: t('按规矩打一架', 'Settle it by the rules'), say: t('他们收起价目表，掏出了家伙。', 'They put the list away and draw.'), brawl: { title: t('佣兵拦路', 'The Toll'), tip: t('他们兵多钱少，开局就有两座兵营', 'Plenty of hands and little money; two camps stand from the start'), foe: { ready: [{ role: 'infantry', level: 2 }, { role: 'veterans' }] }, eco: .86 } },
    { name: t('付过路费', 'Pay the toll'), deal: { cargo: -25, wear: .05 }, say: t('他们让开航道，还送了一桶补漆。', 'They clear the lane and throw in a bucket of paint.') } ] },
  { id: 'smugglers', kind: 'neutral', name: t('走私船', 'Smugglers'), tale: t('船上堆满没有标签的箱子。船长说：「别问从哪儿来的，问多少钱。」', 'The ship is full of crates without labels. “Do not ask where it is from,” says the captain. “Ask how much.”'), options: [
    { name: t('买一箱图纸', 'Buy a crate of plans'), deal: { cargo: -80, draw: 1 }, say: t('箱子打开，里面是三份能用的图纸，只让挑一份。', 'Three good plans in the crate. We may keep one.') },
    { name: t('全部扣下', 'Seize the lot'), deal: { cargo: 130, perk: { name: t('走私船报信', 'Word gets around'), left: 1, foe: { ready: [{ role: 'wings', level: 2 }], gold: 80 } } }, say: t('船长笑着挥手告别。这笑容让人不太放心。', 'The captain waves goodbye with a smile we do not like.') },
    { name: t('看一眼就走', 'Just look'), deal: { cargo: 25 }, say: t('船长塞过来一小袋晶矿：「今天谁也没见过谁。」', 'The captain hands us a small bag. “We have never met.”') } ] },
  { id: 'refugees', kind: 'neutral', name: t('逃难的船队', 'A Fleet of Refugees'), tale: t('几十艘小船跟在后面，灯都不敢开。孩子们隔着舷窗数我们的炮塔。', 'Dozens of small ships follow us with their lights off. The children count our towers through the portholes.'), options: [
    { name: t('分给他们晶矿', 'Share our crystals'), deal: { cargo: -50, perk: { name: t('志愿兵', 'Volunteers'), left: 4, own: { mods: { muster: .14 } } } }, say: t('第二天，排队报名的人站满了甲板。', 'The next day, the deck is full of people who want to sign up.') },
    { name: t('请他们帮忙修船', 'Ask them to help with repairs'), deal: { wear: .2 }, say: t('原来里面有一半是船厂的工人。', 'Half of them turn out to be shipyard workers.') },
    { name: t('护送他们一程', 'Escort them'), say: t('追兵比我们早到了一步。', 'The pursuers were quicker than us.'), brawl: { title: t('护航', 'The Escort'), tip: t('追兵急着交差，来得早，家底薄', 'The pursuers are in a hurry: here early, with little behind them'), foe: { gold: 340 }, eco: .84 } } ] },
  { id: 'sentries', kind: 'neutral', name: t('醒着的哨卫', 'Sentries Awake'), tale: t('一片旧日哨站还在执勤，炮口跟着我们慢慢转。它们只认电量，不认人。', 'Outposts of old, still on duty, their guns turning after us. They know no friends, only charge.'), options: [
    { name: t('给它们充电', 'Charge them up'), deal: { cargo: -60, perk: { name: t('哨卫结盟', 'Sentries allied'), left: 3, own: { places: 1 } } }, say: t('炮口齐刷刷转向外面。前面几站的哨卫也会认得我们。', 'All guns turn outwards. Their like further on will know us too.') },
    { name: t('绕路', 'Go around'), deal: { wear: -.05, cargo: 40 }, say: t('绕远了，蹭掉几块装甲，路上倒捡到些晶矿。', 'A long way round, some scratches, and a few crystals picked up along it.') },
    { name: t('闯过去', 'Push through'), say: t('另一支舰队也在打这片哨站的主意。', 'Another fleet has its eye on these outposts as well.'), brawl: { title: t('哨站群', 'The Outposts'), tip: t('资源点守军多六成，占住 3 处共 75 秒就算赢，攻下核心也行', '60% more guards at every place. Hold 3 of them for 75 s to win, or take the core'), sky: 'relics', places: 3 } } ] },
  { id: 'rivals', kind: 'neutral', name: t('另一支远征队', 'Another Expedition'), tale: t('对面的旗子和我们一模一样，路线也一样，只是反着走。领队提议比一场，点到为止。', 'The same flag as ours, the same route, only the other way round. Their leader suggests a friendly match.'), options: [
    { name: t('比一场', 'A friendly match'), say: t('双方退开，各自摆好阵势。', 'Both sides step back and line up.'), brawl: { title: t('友谊赛', 'The Friendly'), tip: t('同族对决。点到为止：输了不丢核心，赢了照样有强化', 'Your own people. A loss costs nothing, a win still brings a boost'), own: true, gentle: true } },
    { name: t('交换航行日志', 'Swap logbooks'), deal: { perk: { name: t('知己知彼', 'Forewarned'), left: 2, foe: { eco: -.12 } } }, say: t('他们刚从前面过来，把敌军的补给线标得清清楚楚。', 'They have just come from there and marked every supply line of the enemy.') },
    { name: t('交换备件', 'Swap parts'), deal: { wear: .18 }, say: t('他们缺灯泡，我们缺装甲板，皆大欢喜。', 'They need lamps, we need plates. Everybody is happy.') } ] },
]
export const eventById = new Map(EVENTS.map(o => [o.id, o]))
