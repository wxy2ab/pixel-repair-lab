// What everybody is on the field for, and who beats whom. The rules below are what each kind is made for; how much of it
// comes true in a fight is measured by `scripts/tune-interstellar-defense.mjs` and kept in `counters.ts`.
import { t, type Armor, type Klass, type Text } from './types'

export const KLASSES: Readonly<Record<Klass, { name: Text; tip: Text }>> = {
  shield: { name: t('盾卫', 'Shield'), tip: t('正面挡下一切，背后和头顶是空门', 'Stops everything from the front, nothing from behind or above') },
  shooter: { name: t('射手', 'Shooter'), tip: t('便宜成群，中等射程', 'Cheap, many, middle range') },
  breaker: { name: t('破阵', 'Breaker'), tip: t('冲进人堆，把人撞飞', 'Storms into the crowd and sends people flying') },
  diver: { name: t('刺客', 'Assassin'), tip: t('绕开前排，专找后排下手', 'Goes around the front row and after whoever stands behind it') },
  burner: { name: t('烈焰', 'Burner'), tip: t('近距离烧一大片，火能绕过盾牌', 'Washes a whole crowd at close range, and gets around shields') },
  bomber: { name: t('自爆', 'Bomber'), tip: t('冲到跟前，同归于尽', 'Runs up to the enemy and goes off') },
  siege: { name: t('重炮', 'Siege'), tip: t('很贵、很脆，隔着大半个战场群伤', 'Dear and fragile, and blasts whole crowds from half a battlefield away') },
  sniper: { name: t('狙击', 'Sniper'), tip: t('一枪一个，专打要紧的目标', 'One shot, one target, and always the one that matters') },
  hunter: { name: t('猎甲', 'Hunter'), tip: t('导弹专克战车、巨兽和飞机', 'Missiles for armour, giants and fliers') },
  armour: { name: t('战车', 'Armour'), tip: t('小口径打不穿的铁壳', 'A hull that small arms do not get through') },
  giant: { name: t('巨兽', 'Giant'), tip: t('一个顶一队，谁也推不动', 'Worth a whole squad, and nobody pushes it around') },
  air: { name: t('飞行', 'Flier'), tip: t('从头顶打，地上的近战够不着', 'Strikes from above, out of reach of blades and fists') },
  control: { name: t('控场', 'Control'), tip: t('钉住、拽走、推开、关起来', 'Pins, pulls, pushes and locks people up') },
  support: { name: t('支援', 'Support'), tip: t('自己不打人，让别人倒不下', 'Hardly fights, but keeps everybody else on their feet') },
  summoner: { name: t('召唤', 'Summoner'), tip: t('源源不断放出小兵', 'Keeps sending out little ones') },
  small: { name: t('小家伙', 'Small fry'), tip: t('活不长，但是一来一大群', 'Short-lived, but there is always a crowd of them') },
}

/** What each kind does better or worse with its weapons, on top of what is written at the weapon itself. */
export const EDGE: Readonly<Partial<Record<Klass, Partial<Record<Armor | Klass | 'building' | 'halo', number>>>>> = {
  shooter: { heavy: .8, armour: .75, giant: .7, bomber: 1.4, small: 1.25 },
  breaker: { siege: 1.3, shooter: 1.15, giant: .7 },
  diver: { siege: 1.7, sniper: 1.6, support: 1.5, control: 1.3, summoner: 1.3, armour: .65, giant: .55 },
  burner: { bomber: 2.4, small: 1.5, light: 1.2, armour: .8, giant: .75 },
  sniper: { siege: 1.6, support: 1.4, control: 1.4, hunter: 1.3, giant: 1.35, building: .25 },
  hunter: { armour: 1.8, giant: 1.8, air: 1.7, light: .55, heavy: .9 },
  bomber: { shield: 1.35, armour: 1.3, building: 2, giant: .7 },
  siege: { building: 1.3, giant: .7, armour: .85 },
  armour: { shooter: 1.2, building: 1.2 },
  air: { siege: 1.35, sniper: 1.2, bomber: 1.2 },
}
/** Whom each kind goes for first: a target that is wanted twice as much may be twice as far away. */
export const WANTS: Readonly<Partial<Record<Klass, Partial<Record<Klass, number>>>>> = {
  shooter: { bomber: 2.2, air: 1.4, diver: 1.4 },
  burner: { bomber: 2, summoner: 1.4 },
  sniper: { siege: 9, sniper: 6, support: 6, control: 5, summoner: 3.5, giant: 3, hunter: 2.4, armour: 2, breaker: 1.4, shield: .6, bomber: .7, small: .4 },
  diver: { siege: 9, sniper: 8, support: 7, control: 6, summoner: 5, hunter: 2.4, shooter: 2, shield: .35, armour: .4, giant: .4, small: .5 },
  hunter: { giant: 3.4, armour: 3.4, air: 2.8, siege: 1.6, bomber: .5, small: .3 },
  air: { siege: 3.4, sniper: 2.2, support: 2.2, control: 1.8, bomber: 1.4 },
  control: { giant: 3, armour: 2.2, breaker: 1.8, shield: 1.2 },
  armour: { shooter: 1.2 },
}

/** Who is meant to beat whom. Nobody beats everybody, and everybody has somebody to be afraid of: each kind wins against
 * two to six others and loses to about as many. `scripts/tune-interstellar-defense.mjs web` sees to it that all of these come true in whole battles. */
export const WEB: Readonly<Partial<Record<Klass, readonly Klass[]>>> = {
  shield: ['shooter', 'sniper', 'breaker', 'diver', 'hunter'],
  shooter: ['air', 'bomber', 'hunter', 'summoner', 'burner'],
  breaker: ['shooter', 'sniper', 'siege', 'support'],
  diver: ['siege', 'sniper', 'support', 'control', 'summoner', 'hunter'],
  burner: ['bomber', 'summoner', 'shield', 'diver'],
  bomber: ['shield', 'hunter', 'control', 'sniper', 'summoner'],
  siege: ['shooter', 'shield', 'burner', 'hunter', 'summoner', 'bomber'],
  sniper: ['siege', 'support', 'control', 'giant', 'summoner'],
  hunter: ['armour', 'giant', 'air'],
  armour: ['shooter', 'burner', 'diver', 'sniper'],
  giant: ['breaker', 'shooter', 'shield', 'armour'],
  air: ['siege', 'breaker', 'diver', 'burner', 'bomber'],
  control: ['giant', 'armour', 'breaker', 'shield'],
  support: ['shooter', 'burner'],
  summoner: ['hunter', 'giant', 'control'],
}
/** Found by the balance checks: how much harder a kind hits another one so that the web holds. Little ones count as their summoner. */
export const LEAN: Readonly<Partial<Record<Klass, Partial<Record<Klass, number>>>>> = {
// lean:begin
  shield: { shooter: 2.61, breaker: 3.08, diver: 2.36, burner: 0.49, bomber: 0.88, siege: 0.54, sniper: 1.61, hunter: 1.84, armour: 0.94, giant: 0.3, air: 1.6, control: 0.34, support: 1.33, summoner: 1.04 },
  shooter: { shield: 0.38, breaker: 0.67, diver: 1.05, burner: 3.3, bomber: 3.3, siege: 1.19, sniper: 0.78, hunter: 0.95, armour: 0.95, giant: 0.38, air: 0.86, control: 0.95, support: 0.32, summoner: 3.3 },
  breaker: { shield: 0.33, shooter: 1.48, burner: 0.69, bomber: 1.05, siege: 2.25, sniper: 1.59, hunter: 0.49, giant: 0.3, air: 0.44, control: 0.3, support: 1.93, summoner: 0.87 },
  diver: { shield: 0.42, shooter: 0.75, burner: 0.3, bomber: 2, siege: 0.95, sniper: 0.68, hunter: 0.65, armour: 0.43, giant: 0.96, air: 0.48, control: 1.43, support: 0.96, summoner: 1.3 },
  burner: { shield: 2.58, shooter: 0.3, breaker: 1.75, diver: 3.3, bomber: 2.81, siege: 0.73, sniper: 0.77, hunter: 0.52, armour: 0.59, giant: 1.27, air: 0.4, control: 0.81, support: 0.3, summoner: 1.63 },
  bomber: { shield: 1.14, shooter: 0.3, breaker: 0.95, diver: 0.42, burner: 0.4, siege: 1.11, sniper: 0.84, hunter: 0.86, armour: 0.76, giant: 0.85, air: 1.43, control: 2.14, summoner: 0.76 },
  siege: { shield: 1.85, shooter: 0.86, breaker: 0.45, diver: 1.05, burner: 1.38, bomber: 0.9, sniper: 0.34, hunter: 0.8, armour: 0.71, giant: 0.76, air: 2.51, control: 0.3, support: 0.3, summoner: 1.85 },
  sniper: { shield: 0.63, shooter: 1.28, breaker: 0.62, diver: 1.46, burner: 1.3, bomber: 1.19, siege: 2.96, hunter: 0.36, armour: 0.3, giant: 0.92, air: 1.97, control: 0.94, support: 2.68, summoner: 1.13 },
  hunter: { shield: 0.55, shooter: 1.05, breaker: 2.05, diver: 1.54, burner: 1.94, bomber: 1.15, siege: 2, sniper: 2.79, armour: 3.3, giant: 2.04, air: 0.56, control: 1.24, support: 1.6, summoner: 0.34 },
  armour: { shield: 1.07, shooter: 1.05, diver: 2.36, burner: 1.7, bomber: 1.32, siege: 1.4, sniper: 3.3, hunter: 0.3, giant: 0.3, control: 0.4, support: 0.88 },
  giant: { shield: 3.3, shooter: 2.6, breaker: 3.3, diver: 1.04, burner: 0.79, bomber: 1.17, siege: 1.32, sniper: 1.09, hunter: 0.49, armour: 3.3, air: 1.07, control: 0.52, support: 1.48, summoner: 0.46 },
  air: { shield: 0.63, shooter: 1.16, breaker: 2.82, diver: 2.08, burner: 2.5, bomber: 0.69, siege: 0.4, sniper: 0.51, hunter: 1.77, giant: 0.93, control: 0.9, support: 0.85, summoner: 0.3 },
  control: { shield: 3.02, shooter: 1.05, breaker: 3.3, diver: 0.7, burner: 1.24, bomber: 0.47, siege: 3.3, sniper: 1.07, hunter: 0.8, armour: 2.45, giant: 1.94, air: 1.12, support: 1.06, summoner: 0.48 },
  support: { shield: 0.75, shooter: 3.12, breaker: 0.51, diver: 1.03, burner: 3.3, siege: 3.3, sniper: 0.38, hunter: 0.62, armour: 1.13, giant: 0.67, air: 1.18, control: 0.94, summoner: 0.65 },
  summoner: { shield: 0.96, shooter: 0.3, breaker: 1.15, diver: 0.77, burner: 0.61, bomber: 1.33, siege: 0.66, sniper: 0.89, hunter: 2.94, giant: 2.91, air: 3.3, control: 2.38, support: 1.53 },
// lean:end
}

/** Why one kind beats another. The radar and the unit cards tell the player in these words, and only where the measured table bears them out. */
export const WHY: Readonly<Partial<Record<Klass, Partial<Record<Klass, Text>>>>> = {
  shooter: {
    bomber: t('隔着老远就把它打爆', 'They burst it long before it arrives'), air: t('抬枪就打，它没处躲', 'They simply shoot it out of the sky'),
    diver: t('没近身就被集火放倒', 'It falls to massed fire before it gets close'), summoner: t('小兵一露头就被扫掉', 'They sweep the little ones away as they appear'), burner: t('射程比火焰远一倍', 'They reach twice as far as the flames'), control: t('乱枪一打，它的把戏就断了', 'A hail of bullets, and the trick falls apart'),
    hunter: t('一枚导弹换一个步兵，亏本', 'A missile for every rifleman is a bad bargain'), sniper: t('人多枪多，压得它抬不起头', 'A hail of bullets keeps its head down'),
  },
  shield: {
    shooter: t('子弹全挡在盾上', 'All bullets end in the shields'), air: t('盾牌举过头顶，打不透', 'Shields held high stop what comes from above'), support: t('顶着火力推到后排', 'They push on until they reach the back row'), sniper: t('狙击弹打在盾面上', 'The sniper hits nothing but shields'), breaker: t('撞在盾墙上，自己先晕了', 'Whoever charges a wall of shields reels himself'),
    diver: t('盾卫守在后排前面', 'Shields stand between them and the back row'), hunter: t('导弹打在盾上，不划算', 'Missiles are wasted on shields'), armour: t('盾墙顶住车头，炮弹也打不穿', 'The wall of shields holds it up, and its shells do not get through'),
  },
  breaker: {
    shooter: t('冲进去就散了', 'The row falls apart when they storm in'), bomber: t('一头撞开，让它在远处炸', 'Knocked away before they go off'), sniper: t('冲到跟前就赢了', 'Up close the sniper is lost'),
    support: t('冲散后排，没人顾得上治疗', 'They scatter the back row, and nobody heals any more'), siege: t('炮口压不低，冲到跟前就赢了', 'Up close the gun is helpless'), control: t('来不及施法就被撞倒', 'Knocked over before the spell is done'), hunter: t('导弹还没装好就冲到了', 'They arrive before the next missile is loaded'),
    burner: t('顶着火冲过去就撞翻了', 'They run straight through the flames'), diver: t('半空中就被撞飞', 'Knocked away in the middle of the leap'), summoner: t('一路撞开小兵，直到母体跟前', 'They plough through the little ones up to the mother'), armour: t('一头撞翻一辆', 'Head first, and over it goes'),
  },
  diver: {
    siege: t('越过前排，直接扑倒炮兵', 'They go around the front and jump the gunners'), giant: t('跳到背上，它够不着', 'Once they are on its back it cannot reach them'), sniper: t('贴了身，狙击手就没用了', 'Up close a sniper is useless'), support: t('先拔掉治疗的', 'They take out the healers first'),
    control: t('趁它施法直接打断', 'They cut the spell short'), summoner: t('直接找母体下手', 'They go straight for the mother'), hunter: t('导弹追不上贴身的人', 'Missiles cannot follow somebody that close'), bomber: t('身手快，炸开之前就跳走了', 'Quick enough to be gone before it goes off'), shooter: t('从背后切入', 'They strike from behind'),
  },
  burner: {
    bomber: t('一口火，在半路上全点着', 'One breath sets them all off on the way'), summoner: t('小兵成片烧光', 'The little ones burn by the dozen'), shield: t('火绕过盾面，烧到后面的人', 'Fire goes around the shield'),
    diver: t('扑进来正好烧成一片', 'Whoever jumps in lands in the fire'), breaker: t('冲过来的路上就着了火', 'They burn while they charge'), shooter: t('烧到跟前，一片全着', 'Once it is close the whole row burns'), hunter: t('贴上去烧，导弹来不及装', 'Up close there is no time to load a missile'), control: t('不等施法，先烧起来', 'It burns before the spell is cast'), sniper: t('火一烧过来，瞄都瞄不稳', 'Nobody aims well while he is on fire'), giant: t('块头再大也怕一直烧', 'However big it is, the fire keeps burning'),
  },
  bomber: {
    shield: t('一炸，整面盾墙都飞了', 'One blast, and the whole wall of shields is gone'), hunter: t('导弹打不过来这么多', 'Too many for so few missiles'), siege: t('一只炸掉一门炮', 'One of them for one gun'),
    control: t('控得住一只，控不住一群', 'It can hold one, but not a pack'), sniper: t('一枪只能打掉一只', 'One shot only ever stops one of them'), shooter: t('扎堆站着，最怕挨炸', 'People in a tight row fear nothing more'), armour: t('钻到车底下炸', 'It goes off under the hull'), summoner: t('一炸清掉一大群小兵', 'One blast clears a whole crowd of little ones'), breaker: t('撞上来正好引爆', 'Whoever rams it sets it off'), support: t('混进后排一起炸', 'They get among the healers before they go off'), diver: t('一扑上来就炸了', 'Whoever jumps at it is blown away'), giant: t('钻到脚底下炸', 'They go off right under its feet'),
  },
  siege: {
    shooter: t('射程远得多，一炮掀翻一排', 'It outranges them by far and turns over a row with each shell'), shield: t('炮弹从头顶落下，盾挡不住', 'Shells come from above, where there is no shield'), burner: t('还没靠近就先挨炸', 'They are blown up long before they arrive'),
    hunter: t('站着不动最好炸', 'They stand still, and that is all it takes'), summoner: t('一炮清一片小兵', 'One shell clears all the little ones'), control: t('射程够不着它', 'It stands far beyond their reach'), bomber: t('一炮引爆一群', 'One shell sets a whole pack off'), support: t('一炮全军重伤，治不过来', 'One shell wounds more than anybody can heal'), armour: t('炮弹从车顶砸下来', 'Shells come down on the roof'), giant: t('块头大，发发都中', 'It is too big to miss'),
  },
  sniper: {
    siege: t('一枪敲掉一门炮', 'One shot, one gun'), support: t('先敲掉治疗的', 'The healers go first'), control: t('不等它施法就开枪', 'It shoots before the spell is cast'), giant: t('专打弱点', 'It knows the weak spots'), summoner: t('越过小兵，直接打母体', 'It shoots the mother over the heads of the little ones'),
    hunter: t('射程更远，一枪一个', 'Longer reach, one shot each'), armour: t('穿甲弹打得穿铁壳', 'The bullet goes through the hull'), sniper: t('先开枪的那个赢', 'Whoever shoots first wins'), air: t('一枪一架', 'One shot, one flier'),
  },
  hunter: {
    armour: t('导弹专破装甲', 'Missiles are made for armour'), control: t('没走进施法距离，导弹先到', 'The missile is there before the spell'), giant: t('块头越大越好打', 'The bigger they are, the easier to hit'), air: t('导弹会拐弯，躲不掉', 'Missiles turn, there is no getting away'),
  },
  armour: {
    shooter: t('小口径打不穿', 'Small arms do not get through'), burner: t('火烧不透铁壳', 'Flames do not get through the hull'), diver: t('刀砍不动铁壳，碾过去就是了', 'Blades do nothing to a hull that simply drives on'), bomber: t('小爆炸掀不动它', 'A small blast does not move it'), breaker: t('撞不动它，反被它推开', 'It does not budge, they do'), siege: t('开得快，炮弹追不上', 'It drives faster than the shells can follow'),
    sniper: t('装填太慢，战车早冲到跟前了', 'It reloads too slowly to stop something that fast'), support: t('碾过前排，直奔后排', 'It rolls through the front row to the back'), air: t('炮塔一抬就能打', 'Its turret turns up in no time'), shield: t('连人带盾推开', 'It pushes them aside, shields and all'), summoner: t('小兵挡不住履带', 'The little ones do not stop its tracks'), control: t('开得快，圈不住', 'It is out of the trap before it closes'),
  },
  giant: {
    breaker: t('撞上去的反倒弹开', 'Whoever runs into it bounces off'), shooter: t('子弹像挠痒痒', 'Bullets only tickle it'), shield: t('一脚踢散盾墙', 'One kick, and the wall of shields is gone'), bomber: t('皮太厚，炸不动', 'Its hide is too thick for a small blast'), armour: t('一脚踢翻一辆', 'One kick turns a tank over'), burner: t('皮太厚，烧不动', 'Its hide is too thick to burn'), diver: t('一挥手全扫开', 'One sweep of the arm, and they are gone'), air: t('个子高，伸手就够着', 'It is tall enough to reach them'), support: t('一脚踩进后排', 'One step, and it stands in the back row'),
  },
  air: {
    siege: t('炮口抬不起来，只能挨打', 'The gun cannot be raised that high'), breaker: t('够不着天上', 'They cannot reach the sky'), diver: t('刀够不着天上', 'Their blades do not reach the sky'), burner: t('飞得比火焰高', 'It flies above the flames'), bomber: t('够不着天上', 'They cannot reach the sky'),
    giant: t('巨兽的拳头够不着天上', 'Its fists do not reach the sky'), sniper: t('飞到头顶，来不及瞄', 'It is overhead before anybody has aimed'), support: t('越过前排，专打治疗的', 'It flies over the front row to the healers'), control: t('地上的把戏够不着天上', 'Tricks on the ground do not reach the sky'), summoner: t('小兵够不着天上', 'The little ones cannot reach the sky'), shield: t('从头顶打，盾挡不住', 'It strikes from above, where there is no shield'), armour: t('专打最薄的车顶', 'It strikes the roof, where the hull is thinnest'),
  },
  control: {
    giant: t('再大的个子也动不了', 'However big it is, it cannot move'), breaker: t('冲到一半就被拦停', 'The charge is stopped halfway'), armour: t('困住它，慢慢打', 'It is held in place and taken apart'), shield: t('盾墙被拆得七零八落', 'It takes the wall of shields to pieces'), air: t('把它从天上拽下来', 'It pulls them out of the sky'), shooter: t('打乱队形，火力就散了', 'Their fire is scattered along with their ranks'), hunter: t('没等开火就被控住', 'Held before the missile is away'),
  },
  summoner: {
    hunter: t('导弹打小兵，亏大了', 'Missiles are wasted on little ones'), giant: t('一群小的缠住它', 'The little ones keep it busy'), control: t('控得住一只，控不住一群', 'It can hold one, but not a crowd'), bomber: t('小兵先把它们引爆了', 'The little ones set them off too early'), sniper: t('一枪只能打一只小的', 'One shot only ever takes one of the little ones'), shield: t('一群小的绕到盾后面', 'The little ones get behind the shields'), breaker: t('撞飞一只，又来三只', 'Three more for each one they knock away'), armour: t('小兵糊满一车', 'The little ones swarm all over it'), shooter: t('子弹全打在小兵身上', 'The little ones take the bullets'),
  },
  support: { shooter: t('掉的血马上补回来', 'Wounds close as fast as they are struck'), armour: t('打坏一个，拉起来一个', 'Whoever falls is on his feet again'), burner: t('烧伤马上治好', 'Burns heal at once'), shield: t('盾卫打得轻，伤口当场就好', 'Shields strike lightly, and that heals on the spot'), summoner: t('小伤口当场就好', 'Small wounds heal on the spot'), giant: t('打一下，补一下', 'Whatever it strikes down is patched up again'), hunter: t('导弹打得慢，补得快', 'Missiles are slow, healing is quick'), air: t('天上打下来的伤，转眼就补好', 'Whatever comes from above is healed at once'), siege: t('震出来的伤，一轮就治好', 'What the blast has done is healed in one go'), control: t('刚中招就被拉起来', 'Whoever is caught is back on his feet at once') },
}
