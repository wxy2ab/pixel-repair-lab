// The newcomers. From level 24 on every level sends at least one kind of enemy nobody has met before, and each of them knows
// one trick: it rolls, hides, steals, gets up again or drags its friends along. Unlike the rivals of rivals.ts they are not
// trained against a tower. They ask for another order of doing things: who to hit first, where, and with what in hand.
// What a trick does in battle is in trickArts.ts, how it looks in trickVfx.ts, and which host sends whom from which level on in
// TRICK_POSTS and TRICK_UNLOCK below.
import type { HostKind } from './hosts'
import type { Role } from './threat'
import { tx, type EnemyDef, type Text } from './types'

export type Trick =
  /** Goes up when it falls: soldiers and heroes within r take `hurt` times its own blow, its friends `share` of its health. Held by a
   * soldier it lights the fuse itself. */
  | { kind: 'powder'; fuse: number; r: number; hurt: number; share: number }
  /** Faster for every one of its kind within r. */
  | { kind: 'pack'; r: number; step: number; most: number }
  /** Gathers speed over `rise` seconds up to `top` times its own, and bowls soldiers over. Whatever stops it makes it start again.
   * With `grow` it also puts on that share of its health each second, up to `most`; a heavy blow knocks some of it off. */
  | { kind: 'roll'; rise: number; top: number; stun: number; grow?: number; most?: number }
  /** A spell (or a heavy blow, one that costs more than `at` of its health) makes it run. What a heavy blow has beyond that is halved. */
  | { kind: 'spur'; by: 'magic' | 'heavy'; mul: number; t: number; at?: number }
  /** Covers `reach` metres in one go every so often. On foot it leaps over everything; in the air it darts and single shots miss. */
  | { kind: 'leap'; every: number; reach: number; dur: number }
  /** Whoever walks within r of the lantern is out of sight for towers further away than `sight`. */
  | { kind: 'fog'; r: number; sight: number }
  /** Closes for t seconds after every lost `step` of its health. Blows are cut to `cut`, fire and poison to `seep`. */
  | { kind: 'shut'; step: number; t: number; cut: number; seep: number }
  /** Lifts gold from towers within r, `most` times. */
  | { kind: 'thief'; r: number; cd: number; most: number }
  /** The first shot hits a dummy with `share` of its health instead. It is out of sight for `hide` seconds and runs. */
  | { kind: 'decoy'; hide: number; pace: number; share: number; life: number }
  /** Splits off images that burst at a touch. */
  | { kind: 'mirage'; count: number; life: number }
  /** Aimed shots and blows from ahead are cut to this. `cone` is the cosine of half the angle that counts as ahead. */
  | { kind: 'front'; cut: number; cone: number }
  /** Steps out of one aimed shot (or swallows one spell), then is open for cd seconds. */
  | { kind: 'dodge'; by: 'shot' | 'magic'; cd: number }
  /** Passes through stages as it loses health: at each one another speed and armour. `hold` is what is left of stuns and snares. */
  | { kind: 'shed'; at: number[]; speed: number[]; armor?: number[]; hold?: number }
  /** Lays an egg every cd seconds. */
  | { kind: 'brood'; egg: string; cd: number; most: number }
  | { kind: 'hatch'; into: string; count: number; t: number }
  /** They come in pairs, and one gets up again while the other stands. */
  | { kind: 'twin'; t: number; hp: number }
  /** Chained to up to `most` of its kind within r, who share its wounds. */
  | { kind: 'chained'; r: number; most: number; daze: number }
  /** What falls from the sky within r is cut to `cut`, and to `own` for itself. */
  | { kind: 'umbrella'; r: number; cut: number; own: number }
  /** Loses this share of its health every second. */
  | { kind: 'melt'; rate: number }
  /** Butts a soldier aside every cd seconds and hits walls `siege` times as hard. */
  | { kind: 'ram'; cd: number; stun: number; siege: number }
  /** Gains from every comrade who falls within r, `most` times. */
  | { kind: 'mourn'; r: number; most: number; pace?: number; might?: number; cut?: number; grow?: number; heal?: number }
  /** Once below `at` of its health it is back where and how it was `back` seconds ago. */
  | { kind: 'rewind'; at: number; back: number }
  /** Leaves a stone in the road where it falls. */
  | { kind: 'stele'; t: number }
  /** One of them holds the flag; those within r are faster and tougher. It is passed on over `pass` metres. */
  | { kind: 'flag'; r: number; mul: number; cut: number; pass: number }
  /** Its trail speeds up whoever walks on it. */
  | { kind: 'slime'; mul: number; life: number }
  /** Those who fall within r come back once as ghosts. */
  | { kind: 'raise'; r: number; cd: number; most: number; hp: number }
  /** Sets its crew down after `at` of the road. */
  | { kind: 'barge'; at: number; crew: string; count: number }
  | { kind: 'queen'; bee: string; start: number; cd: number; most: number }
  | { kind: 'worker' }
  /** Comes down to fight soldiers within r. */
  | { kind: 'swoop'; r: number; stay: number }
  /** This share of every spell that hits it heals those within r. */
  | { kind: 'glow'; r: number; share: number }
  /** Whoever strikes it up close takes this share of the blow, `most` of his health at the utmost. */
  | { kind: 'thorns'; share: number; most: number }
  /** Slows make it faster. */
  | { kind: 'skate'; mul: number }
  /** Towers that cast within r fire at this rate. */
  | { kind: 'hush'; r: number; rate: number }
  /** The nearest tower within r fires at this rate, or sees only this far. */
  | { kind: 'stitch'; r: number; rate: number }
  | { kind: 'stare'; r: number; sight: number }
  /** By turns nearly proof against weapons and against spells. */
  | { kind: 'phase'; t: number; cut: number }
  /** Eats a small comrade within r every cd seconds. */
  | { kind: 'devour'; r: number; cd: number; heal: number; most: number }
  /** Pulls a soldier within r off his feet. */
  | { kind: 'hook'; r: number; cd: number; stun: number; hurt: number }
  /** Shells, bombs and rockets aimed within r go for it, and it takes this share of them. */
  | { kind: 'magnet'; r: number; own: number }
  /** When it falls, those within r get back this share of their health. */
  | { kind: 'scape'; r: number; heal: number }
  /** Spins a cocoon when it is badly hurt or this far along. */
  | { kind: 'cocoon'; hp: number; at: number; t: number; cut: number; into: string }
  /** Takes this share of the blows meant for a boss or an officer within r. */
  | { kind: 'guard'; r: number; share: number }
  /** Nothing on the ground touches it until somebody brings it down. */
  | { kind: 'stilts'; stun: number }
  /** Sheds gold for every tenth of its health. */
  | { kind: 'loot' }
  /** Gets up `count` times with this share of its health. */
  | { kind: 'lives'; count: number; hp: number }
  /** Takes this many hits, however hard they are. Fire and poison count as one every half second. */
  | { kind: 'bell'; hits: number }
  /** Stops a tower within r. */
  | { kind: 'wreck'; r: number; cd: number; t: number }
  /** Falls as an egg and takes wing again after t seconds, twice at most. */
  | { kind: 'phoenix'; t: number; egg: number; hp: number; most: number }
  /** Follows the first of its flight; without him it scatters. */
  | { kind: 'flock'; mul: number; lost: number; t: number }
  /** Below `at` of its health it trades places with an unhurt comrade behind it. */
  | { kind: 'swap'; at: number; reach: number; cd: number }
  /** Every so many spells it splits off a small one. */
  | { kind: 'split'; spells: number; into: string; most: number }
  /** Light hits harden it by `step`; one that costs more than `crack` of its health undoes that. */
  | { kind: 'anvil'; step: number; most: number; crack: number }
  /** Soldiers and heroes within r lose this share of their health every second. */
  | { kind: 'plague'; r: number; rate: number }
  /** Gives plates that stop one hit each to so many comrades within r. */
  | { kind: 'rivet'; r: number; cd: number; count: number }
  /** Rolls in its shield until somebody stops it. */
  | { kind: 'wheel'; mul: number; cut: number; again: number }
  | { kind: 'gust'; t: number; fast: number; slack: number }
  /** One in `of` climbs over soldiers and walls. */
  | { kind: 'climb'; of: number }
  /** Hands its speed on when it falls. */
  | { kind: 'baton'; reach: number; mul: number; t: number; heal: number }
  /** Puts out fires and magic fields. */
  | { kind: 'nullify'; cd: number }
  | { kind: 'sweep'; r: number; share: number }
  /** What a blow takes beyond `at` of its health comes off over t seconds. */
  | { kind: 'echo'; at: number; t: number }
  /** Stops one blow that announces itself for everybody within r. */
  | { kind: 'star'; r: number; cd: number; cut: number }
  /** Stands in for somebody and is gone after so many seconds. */
  | { kind: 'sham'; life: number }

export const TRICK_ORDER = ['powderimp', 'hyena', 'boulderer', 'spurox', 'leaper', 'fogbearer', 'shutshell', 'coinsnatcher', 'strawcloak', 'towershield',
  'drunkfist', 'platebearer', 'eggmother', 'bladetwin', 'chainmate', 'parasol', 'snowroll', 'waxrunner', 'ramcrew', 'avenger', 'hourmummy', 'stelebearer',
  'flagheir', 'slimesnail', 'chariot', 'soulbanner', 'airbarge', 'hivequeen', 'nestdoll', 'swooper', 'phantom', 'lumenjelly', 'briarback', 'frostskater', 'hushstone',
  'twofold', 'gorger', 'billhook', 'dragonfly', 'lodecrab', 'scapegoat', 'silkworm', 'bodyguard', 'dreadowl', 'stiltman', 'mimic', 'ninecat', 'bellmonk',
  'wrecker', 'emberchick', 'shadestitcher', 'spelltoad', 'warwagon', 'stormpetrel', 'mountebank', 'cloudray', 'forceborrower', 'anvilbrute', 'plaguedoctor',
  'bonepicker', 'rivetsmith', 'cloudsheep', 'shieldroller', 'sailcart', 'armyant', 'vulture', 'twinhead', 'relayrunner', 'nullhound', 'halberdier', 'echomonk',
  'astralguard'] as const
export type TrickKind = typeof TRICK_ORDER[number]
export const isTrick = (kind: string): kind is TrickKind => Object.hasOwn(TRICK_UNLOCK, kind)
/** Those who only come along with one of them: what hatches, jumps out or stands in for somebody. */
export type TrickHelper = 'grublet' | 'broodegg' | 'strawman' | 'mirage' | 'bee' | 'silkmoth' | 'nestdoll2' | 'nestdoll3' | 'rayling' | 'cloudling'

type More = Partial<EnemyDef>
const one = (id: string, name: Text, hp: number, speed: number, armor: number, mr: number, bounty: number, lives: number,
  dmg: [number, number], height: number, trick: Trick | undefined, blurb: Text, more: More = {}): EnemyDef =>
  ({ id, name, model: id as EnemyDef['model'], scale: 1, hp, speed, armor, mr, bounty, lives, dmg, interval: 1.1, height, blurb, ...(trick && { trick }), traits: [], ...more })
const AIR: More = { flying: true, traits: ['air'] }

export const TRICKS: Record<TrickKind | TrickHelper, EnemyDef> = {
  powderimp: one('powderimp', tx('火药桶小鬼', 'Powder Imp'), 30, 1.45, 0, 0, 4, 1, [3, 5], .95, { kind: 'powder', fuse: .9, r: 1.6, hurt: 4, share: .6 },
    tx('背着火药桶，倒下就炸，1.6 米内不分敌我。被士兵拦住就自己点火。',
      'Carries a keg that goes off when it falls and spares nobody within 1.6 m. Stopped by a soldier, it lights the fuse itself.'), { traits: ['swarm'] }),
  hyena: one('hyena', tx('群猎鬣狗', 'Pack Hyena'), 44, 1.7, 0, 0, 5, 1, [3, 5], .75, { kind: 'pack', r: 3, step: .07, most: .5 },
    tx('身边每多一只同类就快 7%，最多快一半。', 'Each of its kind nearby makes it 7% faster, up to half as fast again.'), { traits: ['fast'] }),
  boulderer: one('boulderer', tx('滚石怪', 'Boulder Roller'), 420, .62, .3, 0, 26, 3, [14, 22], 1.4, { kind: 'roll', rise: 6, top: 2.6, stun: 1.2 },
    tx('越滚越快，六秒后快到 2.6 倍，把拦路的士兵撞飞。', 'Rolls ever faster, up to 2.6 times after six seconds, and bowls over the soldiers in its way.'), { traits: ['tank'] }),
  spurox: one('spurox', tx('惊雷牛', 'Storm Ox'), 300, .85, .2, .25, 21, 2, [12, 18], 1.34, { kind: 'spur', by: 'magic', mul: 1.9, t: 1 },
    tx('每挨一发法术就受惊猛冲一秒。', 'Every spell that hits it sends it bolting for a second.'), { traits: ['tank'] }),
  leaper: one('leaper', tx('沼泽跳蛙', 'Bog Leaper'), 62, 1.2, 0, 0, 6, 1, [3, 6], .62, { kind: 'leap', every: 1.7, reach: 2.8, dur: .55 },
    tx('每隔 1.7 秒跳出 2.8 米。跳在半空时士兵拦不住，地上的爆炸也碰不到。', 'Leaps 2.8 m every 1.7 s. In mid-air no soldier stops it and no blast on the ground reaches it.'), { traits: ['fast'] }),
  fogbearer: one('fogbearer', tx('雾灯鬼', 'Fog Lantern Ghoul'), 150, .95, 0, .3, 14, 1, [4, 7], 1.55, { kind: 'fog', r: 3, sight: 4.2 },
    tx('灯里的雾罩住 3 米内的同伴，4.2 米以外的塔看不见他们。', 'The fog from its lantern hides everyone within 3 m from towers more than 4.2 m away.'), { escort: true }),
  shutshell: one('shutshell', tx('合甲龟', 'Shutter Turtle'), 380, .75, .35, .1, 22, 2, [9, 14], 1.15, { kind: 'shut', step: .25, t: 2.4, cut: .12, seep: .6 },
    tx('每掉四分之一生命就合上壳歇 2.4 秒，期间只受一成多的伤害。', 'After every quarter of its health it snaps shut for 2.4 s and takes barely an eighth of the damage.'), { traits: ['tank'] }),
  coinsnatcher: one('coinsnatcher', tx('窃金贼', 'Coin Snatcher'), 95, 1.9, 0, 0, 10, 1, [2, 4], .95, { kind: 'thief', r: 3.6, cd: 3, most: 3 },
    tx('路过防御塔就顺走金币，最多偷三回。让他跑掉，钱就没了。', 'Lifts gold from the towers he passes, three times at most. If he gets away, so does the money.'), { traits: ['fast'] }),
  strawcloak: one('strawcloak', tx('稻草刀客', 'Straw-Cloak Swordsman'), 120, 1.15, 0, 0, 9, 1, [7, 11], 1.2, { kind: 'decoy', hide: 1.5, pace: 1.7, share: .35, life: 3 },
    tx('第一次挨打时留下一个草人，自己隐身 1.5 秒溜到前面。', 'At the first hit he leaves a straw man behind, vanishes for 1.5 s and slips ahead.')),
  towershield: one('towershield', tx('塔盾老兵', 'Tower-Shield Veteran'), 150, .9, .2, 0, 11, 1, [6, 10], 1.35, { kind: 'front', cut: .3, cone: .3 },
    tx('正面瞄准他的攻击只剩三成，背后没有遮挡。', 'Only 30% of whatever is aimed at him from the front gets through. His back is bare.')),
  drunkfist: one('drunkfist', tx('醉拳师', 'Drunken Boxer'), 105, 1.05, 0, 0, 9, 1, [6, 10], 1.15, { kind: 'dodge', by: 'shot', cd: 1 },
    tx('晃身躲开一发瞄准他的攻击，随后一秒站不稳。', 'Sways out of the way of one aimed shot, then stumbles for a second.')),
  platebearer: one('platebearer', tx('卸甲重卫', 'Plated Warden'), 230, .62, .75, 0, 19, 2, [9, 14], 1.5, { kind: 'shed', at: [.75, .5, .25], speed: [.62, .8, 1.02, 1.3], armor: [.75, .5, .25, 0] },
    tx('每掉四分之一生命就甩掉一层甲，护甲变薄，脚步变快。', 'Every quarter of its health it throws off a layer of plate: less armor, quicker steps.'), { traits: ['armored', 'tank'] }),
  eggmother: one('eggmother', tx('负卵虫母', 'Brood Beetle'), 340, .6, .2, 0, 18, 2, [8, 12], 1.1, { kind: 'brood', egg: 'broodegg', cd: 4.5, most: 8 },
    tx('边走边下蛋，每颗蛋三秒后孵出两只幼虫。', 'Lays eggs as she walks. After three seconds each hatches two grubs.'), { traits: ['tank'] }),
  bladetwin: one('bladetwin', tx('双生剑客', 'Twin Blade'), 118, 1.1, .1, 0, 9, 1, [7, 11], 1.2, { kind: 'twin', t: 4, hp: .5 },
    tx('两人一对。倒下的那个 4 秒后会站起来，除非另一个也倒了。', 'They come in pairs. The one who falls gets up after 4 s, unless the other falls too.')),
  chainmate: one('chainmate', tx('铁索囚徒', 'Chained Convict'), 66, .95, 0, 0, 5, 1, [4, 6], 1.05, { kind: 'chained', r: 2.4, most: 3, daze: .6 },
    tx('铁索把走在一起的囚徒连成一串，瞄准一个，最多四个人分担。', 'Chains link convicts who walk together: aim at one, and up to four share the blow.')),
  parasol: one('parasol', tx('铁伞卫', 'Iron Parasol Guard'), 200, .85, .4, 0, 16, 2, [7, 11], 1.5, { kind: 'umbrella', r: 2, cut: .35, own: .25 },
    tx('撑伞护住 2 米内的同伴，炮弹、炸弹、火箭和英雄从天上砸下来的技能只剩三成半。', 'Shelters everyone within 2 m: only 35% of shells, bombs, rockets and whatever a hero calls down from the sky gets through.'), { traits: ['armored'] }),
  snowroll: one('snowroll', tx('雪球怪', 'Snowball Imp'), 300, .7, 0, 0, 20, 2, [9, 14], .88, { kind: 'roll', rise: 9, top: 1.9, stun: 1, grow: .05, most: .6 },
    tx('雪球越滚越大也越快，每秒多 5% 生命，最多多六成。', 'The snowball grows and gathers speed as it rolls: 5% more health a second, 60% at most.'), { traits: ['tank'] }),
  waxrunner: one('waxrunner', tx('蜡人信使', 'Wax Courier'), 92, 2.4, 0, 0, 6, 1, [2, 4], 1.15, { kind: 'melt', rate: .04 },
    tx('跑得飞快，可头顶的火苗每秒烧掉他 4% 的蜡。', 'Very fast, but the flame on his head burns away 4% of his wax every second.'), { traits: ['fast'] }),
  ramcrew: one('ramcrew', tx('撞城槌', 'Battering Ram'), 520, .6, .3, 0, 32, 3, [20, 30], 1.35, { kind: 'ram', cd: 2.2, stun: 1.6, siege: 4 },
    tx('撞城墙一下顶四下，每 2.2 秒把拦路的士兵顶翻。', 'Hits walls four times as hard, and every 2.2 s it butts a soldier out of the way.'), { traits: ['tank'], interval: 1.6 }),
  avenger: one('avenger', tx('誓仇剑士', 'Oathbound Avenger'), 125, 1.05, .1, 0, 10, 1, [7, 11], 1.3, { kind: 'mourn', r: 4, most: 8, pace: .07, might: .1, cut: .05 },
    tx('4 米内每倒下一个同伴，他就更快、更狠、更耐打，最多记八笔。', 'Every comrade who falls within 4 m makes him faster, stronger and tougher, eight times at most.')),
  hourmummy: one('hourmummy', tx('沙漏木乃伊', 'Hourglass Mummy'), 130, 1, 0, .2, 10, 1, [6, 9], 1.4, { kind: 'rewind', at: .35, back: 4 },
    tx('伤到只剩三成半就倒转沙漏，回到 4 秒前的样子和位置，只有一次。', 'Below 35% health it turns its hourglass once and is back where and how it was 4 s ago.')),
  stelebearer: one('stelebearer', tx('负碑力士', 'Stele Bearer'), 560, .55, .25, 0, 30, 3, [16, 24], 1.82, { kind: 'stele', t: 5 },
    tx('又硬又慢。他一倒，背上的石碑就砸在路中间，把后面的同伴堵住 5 秒。', 'Tough and slow. When he falls, the slab on his back crashes into the road and blocks those behind him for 5 s.'), { traits: ['tank'], interval: 1.5 }),
  flagheir: one('flagheir', tx('接旗兵', 'Colour Guard'), 105, 1, 0, 0, 8, 1, [5, 8], 1.15, { kind: 'flag', r: 3, mul: 1.25, cut: .2, pass: 5 },
    tx('举旗的人让 3 米内的同伴快两成半、少受两成伤害。他倒下，旁边的人接过旗。', 'Whoever holds the flag makes those within 3 m 25% faster and 20% tougher. When he falls, the next man takes it up.')),
  slimesnail: one('slimesnail', tx('黏液蜗牛', 'Slime Snail'), 330, .55, 0, 0, 20, 2, [8, 12], 1.15, { kind: 'slime', mul: 1.35, life: 7 },
    tx('爬过的路又湿又滑，后面的同伴踩上去快三成半，7 秒后才干。', 'Leaves a slippery trail for 7 s. Whoever follows on it is 35% faster.'), { traits: ['tank'] }),
  chariot: one('chariot', tx('三马战车', 'Three-Horse Chariot'), 360, 1.9, .1, 0, 22, 2, [12, 18], 1.4, { kind: 'shed', at: [.75, .5, .25], speed: [1.9, 1.45, 1, .55] },
    tx('三匹马拉着冲，每掉四分之一生命倒一匹，车就慢一截。', 'Three horses pull it at full gallop. Every quarter of its health costs one, and the cart slows down.'), { traits: ['fast', 'tank'] }),
  soulbanner: one('soulbanner', tx('招魂旗手', 'Soul Banner-Bearer'), 150, .95, 0, .25, 15, 1, [5, 8], 1.9, { kind: 'raise', r: 3.6, cd: .5, most: 8, hp: .35 },
    tx('3.6 米内倒下的同伴会变成游魂再走一遭，生命只有三成半。', 'Those who fall within 3.6 m of it walk on as ghosts with 35% of their health.'), { escort: true }),
  airbarge: one('airbarge', tx('运兵飞艇', 'Troop Airship'), 420, .9, .25, 0, 26, 3, [0, 0], 1.7, { kind: 'barge', at: .5, crew: 'raider', count: 5 },
    tx('载着五名士兵飞过半条路再放下来。提前打落它，兵就在原地下船。', 'Carries five men over half of the road and sets them down. Shoot it down early and they get out right there.'), { ...AIR, spawnOnDeath: { kind: 'raider', count: 5 } }),
  hivequeen: one('hivequeen', tx('蜂后', 'Hive Queen'), 330, .95, 0, 0, 20, 2, [0, 0], .85, { kind: 'queen', bee: 'bee', start: 4, cd: 3.2, most: 7 },
    tx('工蜂不断从她身边冒出来。她一死，工蜂全掉下来。', 'New workers keep appearing around her. When she dies, they all drop.'), AIR),
  nestdoll: one('nestdoll', tx('套娃兵', 'Nesting Doll'), 90, .85, 0, 0, 6, 1, [5, 8], 1.2, undefined,
    tx('打碎一个，里面跳出小一号、快一截的，一共三层。', 'Break it and a smaller, faster one jumps out. There are three.'), { spawnOnDeath: { kind: 'nestdoll2', count: 1 }, traits: ['splitter'] }),
  swooper: one('swooper', tx('掠地隼', 'Swooping Raptor'), 130, 1.5, .2, 0, 11, 1, [9, 13], .8, { kind: 'swoop', r: 2.6, stay: 1.6 },
    tx('见到 2.6 米内的士兵就落地扑上去，落地后和步兵没两样。', 'Dives on soldiers within 2.6 m. On the ground it is a foot soldier like any other.'), { flying: true, traits: ['air', 'fast'] }),
  phantom: one('phantom', tx('分身刺客', 'Mirage Assassin'), 95, 1.3, 0, 0, 10, 1, [6, 9], 1.15, { kind: 'mirage', count: 2, life: 8 },
    tx('第一次被打中时化出两个幻影，一碰就碎。', 'At the first hit it splits off two images that burst at a touch.')),
  lumenjelly: one('lumenjelly', tx('幽光水母', 'Lumen Jelly'), 120, 1, 0, 0, 9, 1, [0, 0], 1, { kind: 'glow', r: 3.2, share: .5 },
    tx('打中它的法术有一半化成光，给附近同伴回血。', 'Half of every spell that hits it turns into light and heals those around it.'), AIR),
  briarback: one('briarback', tx('荆甲刺猬', 'Briar Hedgehog'), 360, .75, .2, 0, 22, 2, [10, 15], 1.1, { kind: 'thorns', share: .45, most: .12 },
    tx('贴身打它的人，自己也要挨四成半。', 'Whoever strikes it up close takes 45% of the blow himself.'), { traits: ['tank'] }),
  frostskater: one('frostskater', tx('冰刀客', 'Ice Skater'), 70, 1.7, 0, 0, 7, 1, [4, 6], 1.15, { kind: 'skate', mul: 1.45 },
    tx('减速对他不起作用，反而让他滑得快四成半。', 'Slows do not slow him down: they make him glide 45% faster.'), { traits: ['fast'] }),
  hushstone: one('hushstone', tx('禁咒碑', 'Hushing Obelisk'), 460, .5, .2, .5, 26, 2, [12, 18], 1.95, { kind: 'hush', r: 4.2, rate: .55 },
    tx('4.2 米内的法术塔出手慢将近一半。', 'Magic towers within 4.2 m fire little more than half as fast.'), { traits: ['tank', 'magicResist'] }),
  twofold: one('twofold', tx('两仪道人', 'Twofold Taoist'), 150, 1, 0, 0, 12, 1, [6, 10], 1.4, { kind: 'phase', t: 4, cut: .2 },
    tx('每 4 秒换一次：身上泛金光时兵器只伤两成，泛紫光时法术只伤两成。', 'Every 4 s he changes: golden, weapons do only a fifth to him; violet, spells do.')),
  gorger: one('gorger', tx('饕餮巨汉', 'Gorger'), 480, .6, .1, 0, 30, 3, [18, 26], 1.75, { kind: 'devour', r: 2, cd: 4, heal: .16, most: 5 },
    tx('每 4 秒吞掉身边一个小兵，回一截血，个头也长一圈。', 'Every 4 s it swallows a small comrade beside it, heals and grows.'), { traits: ['tank'], interval: 1.5 }),
  billhook: one('billhook', tx('钩镰手', 'Billhook Man'), 125, 1, .15, 0, 10, 1, [7, 11], 1.4, { kind: 'hook', r: 2.4, cd: 3.4, stun: 1.1, hurt: 1.4 },
    tx('每 3.4 秒把 2.4 米内的一名士兵钩倒，让被他拦住的同伴脱身。', 'Every 3.4 s he pulls a soldier within 2.4 m off his feet and frees whoever that soldier was holding.')),
  dragonfly: one('dragonfly', tx('蜻蜓骑手', 'Dragonfly Rider'), 84, 1.5, 0, 0, 8, 1, [0, 0], .7, { kind: 'leap', every: 1.5, reach: 3, dur: .4 },
    tx('停一停，再一下子窜出 3 米。窜的时候，瞄准它的攻击都会落空。', 'Hovers, then darts 3 m in a blink. Shots aimed at it miss while it darts.'), { flying: true, traits: ['air', 'fast'] }),
  lodecrab: one('lodecrab', tx('磁石蟹', 'Lodestone Crab'), 420, .6, .45, 0, 26, 2, [12, 18], 1, { kind: 'magnet', r: 3.8, own: .4 },
    tx('射向 3.8 米内的炮弹、炸弹和火箭都会拐向它，打在它身上只剩四成。', 'Shells, bombs and rockets aimed within 3.8 m of it swerve towards it, and it takes only 40% of them.'), { traits: ['armored', 'tank'] }),
  scapegoat: one('scapegoat', tx('替罪羊', 'Scapegoat'), 110, 1.1, 0, 0, 9, 1, [4, 6], .95, { kind: 'scape', r: 3, heal: .3 },
    tx('它一倒，3 米内的同伴全都回三成血，身上的火和毒也没了。', 'When it falls, everyone within 3 m gets back 30% of their health and sheds fire and poison.')),
  silkworm: one('silkworm', tx('天蚕', 'Silkworm'), 260, .6, 0, 0, 16, 2, [6, 9], .6, { kind: 'cocoon', hp: .5, at: .45, t: 3.6, cut: .3, into: 'silkmoth' },
    tx('伤到一半或走了小半条路就结茧，3.6 秒后飞出一只天蚕蛾。', 'Half beaten, or nearly halfway along, it spins a cocoon, and after 3.6 s a moth flies out.'), { traits: ['tank'] }),
  bodyguard: one('bodyguard', tx('护主死士', 'Sworn Bodyguard'), 300, .85, .3, 0, 20, 2, [10, 15], 1.5, { kind: 'guard', r: 3, share: .4 },
    tx('3 米内的首领和军官挨打时，他替他们受四成。', 'Takes 40% of every blow aimed at a boss or an officer within 3 m.'), { traits: ['tank', 'guardian'] }),
  dreadowl: one('dreadowl', tx('摄魂枭', 'Dread Owl'), 230, 1, 0, 0, 16, 2, [0, 0], .95, { kind: 'stare', r: 5.5, sight: .68 },
    tx('盯住最近的一座塔，让它的射程短三成。', 'Stares at the nearest tower and cuts its range by a third.'), AIR),
  stiltman: one('stiltman', tx('高跷兵', 'Stilt Walker'), 95, 1.25, 0, 0, 8, 1, [6, 9], 2.35, { kind: 'stilts', stun: .9 },
    tx('踩着高跷，地上的爆炸、震波、火海和地雷都从脚下过去。', 'On stilts, so blasts, tremors, burning ground and mines pass beneath him.')),
  mimic: one('mimic', tx('宝箱怪', 'Mimic'), 280, 1.45, .3, .1, 0, 0, [6, 9], .85, { kind: 'loot' },
    tx('挨打就往外掉金币，跑掉了也不扣命。', 'Sheds gold whenever it is hurt, and costs no life if it gets away.')),
  ninecat: one('ninecat', tx('九命猫妖', 'Nine-Lives Cat'), 52, 1.7, 0, .1, 9, 1, [4, 7], .97, { kind: 'lives', count: 3, hp: .7 },
    tx('倒下马上爬起来，要打倒四次才算完。', 'Gets straight up again. You have to beat it four times.'), { traits: ['fast'] }),
  bellmonk: one('bellmonk', tx('金钟僧', 'Bell Monk'), 250, .8, 0, 0, 20, 2, [9, 13], 1.3, { kind: 'bell', hits: 10 },
    tx('身外的金钟能挡十下，不管轻重。', 'The bell around him takes ten hits, however heavy.'), { traits: ['tank'] }),
  wrecker: one('wrecker', tx('拆塔匠', 'Tower Wrecker'), 165, 1, .3, 0, 13, 2, [9, 13], 1.35, { kind: 'wreck', r: 3.9, cd: 6, t: 2.2 },
    tx('走到防御塔 3 米内就拧上一扳手，让它停 2.2 秒。', 'Gives any tower within 3 m a twist of his wrench and stops it for 2.2 s.'), { traits: ['disabler'] }),
  emberchick: one('emberchick', tx('雏凤', 'Phoenix Chick'), 110, 1.2, 0, .1, 10, 1, [0, 0], .65, { kind: 'phoenix', t: 4, egg: .35, hp: .6, most: 2 },
    tx('被打落会变成一颗蛋，4 秒后重新飞起来。', 'Shot down, it turns into an egg and takes wing again after 4 s.'), AIR),
  shadestitcher: one('shadestitcher', tx('缝影人', 'Shade Stitcher'), 120, 1.05, 0, 0, 10, 1, [5, 8], 1.45, { kind: 'stitch', r: 5, rate: .6 },
    tx('用线缝住最近一座塔的影子，那座塔出手慢四成。', 'Stitches down the shadow of the nearest tower, which then fires 40% slower.')),
  spelltoad: one('spelltoad', tx('吞咒蟾', 'Spell Toad'), 190, .85, 0, .2, 13, 1, [8, 12], 1.03, { kind: 'dodge', by: 'magic', cd: 2.6 },
    tx('每 2.6 秒吞下一道塔发出的法术，一点伤都不受。', 'Every 2.6 s it swallows a tower’s spell whole and feels nothing.')),
  warwagon: one('warwagon', tx('弩车楼', 'War Wagon'), 680, .5, .35, 0, 38, 3, [18, 26], 2, undefined,
    tx('一路用大弩射士兵，打烂了还会跳出两名弩手。', 'Shoots soldiers as it rolls along. When it breaks, two crossbowmen jump out.'),
    { traits: ['tank', 'ranged'], ranged: { range: 4.6, dmg: [12, 18], cd: 1.7, roll: true }, spawnOnDeath: { kind: 'crossbow', count: 2 }, interval: 1.6 }),
  stormpetrel: one('stormpetrel', tx('风暴海燕', 'Storm Petrel'), 22, 1.5, 0, 0, 2, 1, [0, 0], .4, { kind: 'flock', mul: 1.35, lost: .55, t: 3 },
    tx('跟着头燕飞得快三成半。头燕一落，剩下的乱上 3 秒，再选一只新的。', 'Behind their leader they fly 35% faster. When he falls they scatter for 3 s before another takes his place.'), { flying: true, traits: ['air', 'swarm'] }),
  mountebank: one('mountebank', tx('换位戏子', 'Mountebank'), 115, 1.35, 0, 0, 10, 1, [5, 8], 1.25, { kind: 'swap', at: .5, reach: 9, cd: 6 },
    tx('伤到一半就和身后没受伤的同伴换个位置。', 'Half beaten, he trades places with an unhurt comrade further back.')),
  cloudray: one('cloudray', tx('云鳐', 'Cloud Ray'), 220, 1, 0, 0, 16, 2, [0, 0], .45, { kind: 'split', spells: 3, into: 'rayling', most: 4 },
    tx('每挨三道法术就分出一只小云鳐，最多四只。', 'Every third spell that hits it makes a small ray, four at most.'), AIR),
  forceborrower: one('forceborrower', tx('借力行者', 'Force Borrower'), 135, 1, 0, 0, 11, 1, [7, 11], 1.25, { kind: 'spur', by: 'heavy', mul: 1.9, t: 1.4, at: .14 },
    tx('挨了重击，一半力道化成脚力，快跑 1.4 秒。', 'Half the force of a heavy blow goes into his legs, and he runs for 1.4 s.')),
  anvilbrute: one('anvilbrute', tx('铁砧巨人', 'Anvil Brute'), 520, .6, .2, 0, 32, 3, [18, 26], 1.73, { kind: 'anvil', step: .03, most: .6, crack: .05 },
    tx('小打小闹只会把它越敲越硬，最多减伤六成。', 'Light hits only harden it, up to 60% less damage.'), { traits: ['tank'], interval: 1.5 }),
  plaguedoctor: one('plaguedoctor', tx('瘟疫医生', 'Plague Doctor'), 140, .95, 0, .2, 14, 1, [4, 7], 1.4, { kind: 'plague', r: 2.6, rate: .035 },
    tx('2.6 米内的士兵和英雄不停掉血。', 'Soldiers and heroes within 2.6 m keep losing health.'), { escort: true }),
  bonepicker: one('bonepicker', tx('拾骨者', 'Bone Picker'), 300, .7, .1, 0, 20, 2, [11, 16], 1.45, { kind: 'mourn', r: 4, most: 10, grow: .08 },
    tx('4 米内每倒下一个同伴，它就多 8% 生命，最多十次。', 'Gains 8% health for every comrade who falls within 4 m, ten times at most.'), { traits: ['tank'] }),
  rivetsmith: one('rivetsmith', tx('铆钉匠', 'Rivet Smith'), 130, .95, .3, 0, 14, 1, [6, 9], 1.1, { kind: 'rivet', r: 3.4, cd: 3.5, count: 3 },
    tx('每 3.5 秒给三个同伴钉上一块钢片，能挡下一次攻击，不管多重。', 'Every 3.5 s he rivets a plate onto three comrades. Each stops one hit, however heavy.'), { escort: true }),
  cloudsheep: one('cloudsheep', tx('云绵羊', 'Cloud Sheep'), 100, 1, 0, 0, 8, 1, [0, 0], .8, undefined,
    tx('打散了会变成三朵小云，接着往前飘。', 'Breaks into three little clouds that drift on.'), { flying: true, traits: ['air', 'splitter'], spawnOnDeath: { kind: 'cloudling', count: 3 } }),
  shieldroller: one('shieldroller', tx('滚盾兵', 'Shield Roller'), 110, 1.1, .2, 0, 10, 1, [7, 10], 1.15, { kind: 'wheel', mul: 1.6, cut: .6, again: 3 },
    tx('缩在盾里滚着走，快六成、少受四成伤害，减速和眩晕都不管用。', 'Rolls along inside his shield, 60% faster, taking 40% less and shrugging off slows and stuns.'), { traits: ['fast'] }),
  sailcart: one('sailcart', tx('风帆车', 'Sail Cart'), 330, 1.1, .1, 0, 22, 2, [11, 16], 2.1, { kind: 'gust', t: 3, fast: 2, slack: .5 },
    tx('3 秒顺风飞跑，3 秒没风慢走。', 'Three seconds with the wind at double speed, three without at half.'), { traits: ['fast', 'tank'] }),
  armyant: one('armyant', tx('行军蚁', 'Army Ant'), 13, 1.4, .25, 0, 1, 1, [2, 3], .47, { kind: 'climb', of: 3 },
    tx('每三只里有一只从士兵和城墙头顶爬过去。', 'One in three climbs straight over soldiers and walls.'), { traits: ['swarm'] }),
  vulture: one('vulture', tx('食腐秃鹫', 'Carrion Vulture'), 150, 1.1, 0, 0, 12, 1, [0, 0], .8, { kind: 'mourn', r: 5, most: 99, heal: .15 },
    tx('5 米内有同伴倒下，它就回一成半的血。', 'Heals 15% whenever a comrade falls within 5 m.'), AIR),
  twinhead: one('twinhead', tx('双头巨人', 'Two-Headed Giant'), 620, .65, .15, 0, 36, 3, [20, 30], 1.95, { kind: 'shed', at: [.5], speed: [.65, 1], hold: .5 },
    tx('两个头轮流醒着，眩晕、定身和减速只剩一半。打掉一个，另一个就吓得跑起来。', 'One head is always awake: stuns, snares and slows are only half as good. Knock one out and the other starts to run.'), { traits: ['tank'], slowResist: .5, interval: 1.5 }),
  relayrunner: one('relayrunner', tx('接力跑者', 'Relay Runner'), 60, 1.7, 0, 0, 6, 1, [4, 6], 1.1, { kind: 'baton', reach: 6, mul: 1.5, t: 4, heal: .25 },
    tx('倒下时把接力棒扔给 6 米内的同伴，那人回一口血，快跑 4 秒。', 'When he falls he throws the baton to a comrade within 6 m, who catches his breath and sprints for 4 s.'), { traits: ['fast'] }),
  nullhound: one('nullhound', tx('破法犬', 'Nullhound'), 78, 1.6, 0, .4, 8, 1, [5, 8], .89, { kind: 'nullify', cd: 3 },
    tx('跑过的地方，火海、毒池和法阵都会熄灭。', 'Puts out burning ground, poison pools and magic fields wherever it runs.'), { traits: ['fast', 'magicResist'] }),
  halberdier: one('halberdier', tx('斩马戟卫', 'Horse-Cutter Halberdier'), 360, .8, .35, 0, 24, 2, [13, 19], 1.65, { kind: 'sweep', r: 1.7, share: .8 },
    tx('一戟横扫，身边 1.7 米内的士兵全挨上。', 'Every swing hits all the soldiers within 1.7 m.'), { traits: ['tank'] }),
  echomonk: one('echomonk', tx('回声武僧', 'Echo Monk'), 340, .85, 0, 0, 24, 2, [12, 17], 1.56, { kind: 'echo', at: .06, t: 5 },
    tx('重击不会马上发作，多出来的伤害摊在 5 秒里慢慢掉。', 'A heavy blow does not hurt at once; most of it comes off over 5 s.'), { traits: ['tank'] }),
  astralguard: one('astralguard', tx('星陨近卫', 'Starfall Guard'), 380, .85, .4, .2, 28, 3, [15, 22], 1.67, { kind: 'star', r: 2.8, cd: 8, cut: .1 },
    tx('每 8 秒，星环替 2.8 米内的人挡下一次看得见预兆的大招。', 'Every 8 s his ring of stars stops one great blow that announces itself, for everyone within 2.8 m.'), { traits: ['tank', 'armored'] }),

  grublet: one('grublet', tx('幼虫', 'Grublet'), 10, 1.5, 0, 0, 1, 1, [1, 2], .3, undefined, tx('刚孵出来的幼虫，又软又快，扫一下就没了。', 'Fresh out of the egg: soft and quick, gone at one sweep.'), { traits: ['swarm', 'fast'] }),
  broodegg: one('broodegg', tx('虫卵', 'Beetle Egg'), 30, 0, 0, 0, 0, 0, [0, 0], .4, { kind: 'hatch', into: 'grublet', count: 2, t: 3 },
    tx('负卵虫母下在路上的蛋，三秒后孵化。', 'Laid in the road by a brood beetle. It hatches after three seconds.'), { model: 'eggmother', sham: true }),
  strawman: one('strawman', tx('草人', 'Straw Man'), 40, 0, 0, 0, 0, 0, [0, 0], 1.15, { kind: 'sham', life: 3 },
    tx('稻草刀客留下的替身，站一会儿就散架。', 'Left behind by a straw-cloak swordsman. It falls apart on its own.'), { model: 'strawcloak', sham: true }),
  mirage: one('mirage', tx('幻影', 'Mirage'), 1, 1.3, 0, 0, 0, 0, [0, 0], 1.15, { kind: 'sham', life: 8 },
    tx('分身刺客化出来的影子，一碰就碎，伤不到人。', 'An image of a mirage assassin. It bursts at a touch and hurts nobody.'), { model: 'phantom', sham: true }),
  bee: one('bee', tx('工蜂', 'Worker Bee'), 12, 1.7, 0, 0, 1, 0, [0, 0], .4, { kind: 'worker' },
    tx('绕着蜂后飞。蜂后一死，它就掉下来。', 'Flies around its queen and drops when she dies.'), { flying: true, traits: ['air', 'swarm'] }),
  silkmoth: one('silkmoth', tx('天蚕蛾', 'Silk Moth'), 170, 1.25, 0, 0, 16, 2, [0, 0], .6, undefined,
    tx('从茧里飞出来的蛾子，只有防空打得到。', 'What comes out of the cocoon. Only anti-air reaches it.'), AIR),
  nestdoll2: one('nestdoll2', tx('中号套娃', 'Middle Doll'), 55, 1.15, 0, 0, 3, 1, [4, 6], .94, undefined,
    tx('从大套娃里跳出来的，里面还有一个。', 'Out of the big doll, and there is one more inside.'), { model: 'nestdoll', scale: .78, spawnOnDeath: { kind: 'nestdoll3', count: 1 }, traits: ['splitter'] }),
  nestdoll3: one('nestdoll3', tx('小号套娃', 'Little Doll'), 30, 1.6, 0, 0, 2, 1, [2, 4], .7, undefined,
    tx('最里面的一个，跑得最快。', 'The innermost doll, and the fastest.'), { model: 'nestdoll', scale: .58, traits: ['fast'] }),
  rayling: one('rayling', tx('小云鳐', 'Rayling'), 45, 1.35, 0, 0, 2, 1, [0, 0], .25, undefined,
    tx('从云鳐身上分出来的一小片云。', 'A scrap of cloud that split off a cloud ray.'), { ...AIR, model: 'cloudray', scale: .5 }),
  cloudling: one('cloudling', tx('小云朵', 'Cloudling'), 26, 1.35, 0, 0, 2, 1, [0, 0], .45, undefined,
    tx('云绵羊散开变成的小云，轻飘飘的，一打就没。', 'What a cloud sheep breaks into: light, and gone at one blow.'), { ...AIR, model: 'cloudsheep', scale: .5 }),
}

/** First campaign level where each of them marches. Every one belongs to a host that fights on that level. */
export const TRICK_UNLOCK: Record<TrickKind, number> = {
  powderimp: 24, hyena: 24, boulderer: 27, spurox: 29, leaper: 29, fogbearer: 30, shutshell: 31, coinsnatcher: 32, strawcloak: 33, towershield: 34,
  drunkfist: 35, platebearer: 35, eggmother: 36, bladetwin: 37, chainmate: 38, parasol: 38, snowroll: 39, waxrunner: 39, ramcrew: 40, avenger: 40,
  hourmummy: 42, stelebearer: 42, flagheir: 43, slimesnail: 43, chariot: 45, soulbanner: 45, airbarge: 46, hivequeen: 47, nestdoll: 47, swooper: 48,
  phantom: 48, lumenjelly: 49, briarback: 50, frostskater: 51, hushstone: 51, twofold: 52, gorger: 52, billhook: 53, dragonfly: 53, lodecrab: 54,
  scapegoat: 55, silkworm: 55, bodyguard: 56, dreadowl: 56, stiltman: 58, mimic: 58, ninecat: 59, bellmonk: 59, wrecker: 60, emberchick: 60,
  shadestitcher: 62, spelltoad: 62, warwagon: 64, stormpetrel: 64, mountebank: 65, cloudray: 65, forceborrower: 66, anvilbrute: 67, plaguedoctor: 67,
  bonepicker: 68, rivetsmith: 69, cloudsheep: 70, shieldroller: 71, sailcart: 72, armyant: 73, vulture: 74, twinhead: 75, relayrunner: 76, nullhound: 77,
  halberdier: 78, echomonk: 79, astralguard: 80,
}

/** Whose banner each of them marches under, what he does in the column, and how many of him there are in one wave at most:
 * some are a crowd, and of others one is plenty. The chest on legs serves nobody. */
export const TRICK_POSTS: Record<TrickKind, { host?: HostKind; role: Role; most: number }> = {
  shutshell: { host: 'iron', role: 'heavy', most: 9 }, platebearer: { host: 'iron', role: 'heavy', most: 11 }, parasol: { host: 'iron', role: 'body', most: 5 },
  lodecrab: { host: 'iron', role: 'heavy', most: 3 }, wrecker: { host: 'iron', role: 'body', most: 5 }, rivetsmith: { host: 'iron', role: 'escort', most: 3 },
  shieldroller: { host: 'iron', role: 'fast', most: 18 }, astralguard: { host: 'iron', role: 'heavy', most: 3 },
  spurox: { host: 'spellbane', role: 'heavy', most: 10 }, hushstone: { host: 'spellbane', role: 'heavy', most: 3 }, spelltoad: { host: 'spellbane', role: 'body', most: 14 },
  nullhound: { host: 'spellbane', role: 'fast', most: 18 },
  boulderer: { host: 'colossus', role: 'heavy', most: 8 }, snowroll: { host: 'colossus', role: 'heavy', most: 9 }, ramcrew: { host: 'colossus', role: 'heavy', most: 5 },
  stelebearer: { host: 'colossus', role: 'heavy', most: 4 }, gorger: { host: 'colossus', role: 'heavy', most: 4 }, anvilbrute: { host: 'colossus', role: 'heavy', most: 6 },
  twinhead: { host: 'colossus', role: 'heavy', most: 6 },
  drunkfist: { host: 'softhand', role: 'body', most: 28 }, bladetwin: { host: 'softhand', role: 'body', most: 22 }, avenger: { host: 'softhand', role: 'body', most: 20 },
  twofold: { host: 'softhand', role: 'body', most: 16 }, bodyguard: { host: 'softhand', role: 'heavy', most: 4 }, bellmonk: { host: 'softhand', role: 'heavy', most: 7 },
  forceborrower: { host: 'softhand', role: 'body', most: 20 }, echomonk: { host: 'softhand', role: 'heavy', most: 8 },
  powderimp: { host: 'swarm', role: 'swarm', most: 48 }, eggmother: { host: 'swarm', role: 'heavy', most: 5 }, chainmate: { host: 'swarm', role: 'body', most: 44 },
  slimesnail: { host: 'swarm', role: 'heavy', most: 3 }, nestdoll: { host: 'swarm', role: 'body', most: 24 }, scapegoat: { host: 'swarm', role: 'body', most: 9 },
  silkworm: { host: 'swarm', role: 'heavy', most: 7 }, bonepicker: { host: 'swarm', role: 'heavy', most: 4 }, armyant: { host: 'swarm', role: 'swarm', most: 110 },
  hyena: { host: 'gale', role: 'fast', most: 40 }, leaper: { host: 'gale', role: 'fast', most: 28 }, coinsnatcher: { host: 'gale', role: 'fast', most: 4 },
  waxrunner: { host: 'gale', role: 'fast', most: 24 }, chariot: { host: 'gale', role: 'heavy', most: 7 }, frostskater: { host: 'gale', role: 'fast', most: 28 },
  ninecat: { host: 'gale', role: 'fast', most: 20 }, mountebank: { host: 'gale', role: 'body', most: 12 }, sailcart: { host: 'gale', role: 'heavy', most: 7 },
  relayrunner: { host: 'gale', role: 'fast', most: 28 },
  fogbearer: { host: 'shade', role: 'escort', most: 3 }, strawcloak: { host: 'shade', role: 'body', most: 20 }, hourmummy: { host: 'shade', role: 'body', most: 20 },
  soulbanner: { host: 'shade', role: 'escort', most: 2 }, phantom: { host: 'shade', role: 'body', most: 20 }, shadestitcher: { host: 'shade', role: 'body', most: 5 },
  towershield: { host: 'pike', role: 'body', most: 24 }, flagheir: { host: 'pike', role: 'body', most: 12 }, briarback: { host: 'pike', role: 'heavy', most: 9 },
  billhook: { host: 'pike', role: 'body', most: 9 }, stiltman: { host: 'pike', role: 'body', most: 28 }, warwagon: { host: 'pike', role: 'heavy', most: 4 },
  plaguedoctor: { host: 'pike', role: 'escort', most: 3 }, halberdier: { host: 'pike', role: 'heavy', most: 8 },
  airbarge: { host: 'ironwing', role: 'heavy', most: 5 }, swooper: { host: 'ironwing', role: 'fast', most: 18 }, dreadowl: { host: 'ironwing', role: 'heavy', most: 4 },
  emberchick: { host: 'ironwing', role: 'body', most: 14 }, stormpetrel: { host: 'ironwing', role: 'swarm', most: 44 }, vulture: { host: 'ironwing', role: 'body', most: 7 },
  hivequeen: { host: 'moth', role: 'heavy', most: 5 }, lumenjelly: { host: 'moth', role: 'body', most: 9 }, dragonfly: { host: 'moth', role: 'fast', most: 24 },
  cloudray: { host: 'moth', role: 'heavy', most: 8 }, cloudsheep: { host: 'moth', role: 'body', most: 18 },
  mimic: { role: 'body', most: 2 },
}

/** Strength of one of them in goblin grunts, the currency waves are budgeted in. */
export const TRICK_THREAT: Record<TrickKind | TrickHelper, number> = {
  powderimp: 1.2, hyena: 1.6, boulderer: 13, spurox: 10, leaper: 2.4, fogbearer: 5, shutshell: 12.5, coinsnatcher: 3.4, strawcloak: 3.8, towershield: 5,
  drunkfist: 3.4, platebearer: 9, eggmother: 13, bladetwin: 4.4, chainmate: 2, parasol: 6.8, snowroll: 11, waxrunner: 2.4, ramcrew: 17, avenger: 4,
  hourmummy: 4.6, stelebearer: 17, flagheir: 3.2, slimesnail: 10, chariot: 11.5, soulbanner: 6, airbarge: 19, hivequeen: 15, nestdoll: 4.6, swooper: 5,
  phantom: 3.8, lumenjelly: 4.6, briarback: 12, frostskater: 2.8, hushstone: 15, twofold: 6, gorger: 17, billhook: 4.2, dragonfly: 3.6, lodecrab: 15,
  scapegoat: 3.6, silkworm: 11, bodyguard: 10.5, dreadowl: 9, stiltman: 3.2, mimic: 5, ninecat: 4.4, bellmonk: 11, wrecker: 5.8, emberchick: 6,
  shadestitcher: 4.4, spelltoad: 6.4, warwagon: 26, stormpetrel: 1, mountebank: 4.2, cloudray: 9.5, forceborrower: 4.8, anvilbrute: 18, plaguedoctor: 5,
  bonepicker: 11.5, rivetsmith: 5, cloudsheep: 5.6, shieldroller: 4.4, sailcart: 11.5, armyant: .5, vulture: 5.4, twinhead: 21, relayrunner: 2.6, nullhound: 3.4,
  halberdier: 13, echomonk: 11.5, astralguard: 16,
  grublet: .35, broodegg: .8, strawman: .5, mirage: .1, bee: .5, silkmoth: 7, nestdoll2: 1.9, nestdoll3: 1.1, rayling: 1.7, cloudling: 1,
}

/** How much health somebody really has to be beaten out of, for every point the table gives him: who gets up again, who brings
 * others along, who lets only half of it through. Waves are measured with it, so a cat with four lives counts as four cats. */
export const GIRTH: Partial<Record<string, number>> = {
  nestdoll: 1.9, ninecat: 2.7, bladetwin: 1.4, hivequeen: 1.6, airbarge: 1.7, silkworm: 1.35, emberchick: 1.8, eggmother: 1.5, cloudsheep: 1.7, cloudray: 1.3, warwagon: 1.3,
  snowroll: 1.3, bonepicker: 1.4, bellmonk: 1.3, shutshell: 1.2, strawcloak: 1.3, twofold: 1.5, towershield: 1.35, drunkfist: 1.15, anvilbrute: 1.3, gorger: 1.3,
  avenger: 1.15, shieldroller: 1.25, dragonfly: 1.15, leaper: 1.15, hourmummy: 1.3, vulture: 1.2, lodecrab: 1.1, soulbanner: 1.3,
}

export interface TrickFile {
  /** The name of the trick, called out when it is first shown. */
  art: Text
  /** What to do about it. */
  counter: Text
}
export const TRICK_FILES: Record<TrickKind, TrickFile> = {
  powderimp: { art: tx('同归于尽', 'Going out together'), counter: tx('趁它挤在自己人堆里就打，一炸一串。别让士兵围着它。', 'Shoot it while it is packed among its own and one blast sets off the next. Keep soldiers away from it.') },
  hyena: { art: tx('成群结胆', 'Brave in a pack'), counter: tx('先打散狗群，落单的跑不快。路障能把它们隔成几段。', 'Break up the pack, since a lone hyena is slow. A barricade splits them into small groups.') },
  boulderer: { art: tx('越滚越快', 'Gathering speed'), counter: tx('眩晕、定身和城墙都会让它从头滚起，越早打断越好。英雄顶得住它。', 'A stun, a snare or a wall makes it start all over, the earlier the better. A hero can stop it, too.') },
  spurox: { art: tx('受惊狂奔', 'Stampede'), counter: tx('箭、弩和炮惊不动它。', 'Arrows, bolts and shells do not scare it.') },
  leaper: { art: tx('蛙跳', 'Leapfrog'), counter: tx('定身和眩晕让它跳不起来。箭和法球在空中照样打得中它。', 'Snared or stunned it cannot jump. Arrows and orbs hit it in the air as well.') },
  fogbearer: { art: tx('雾灯', 'Fog lantern'), counter: tx('灯太亮，它自己藏不住：先打提灯的。贴着路的塔和士兵不受影响。', 'Its own lantern gives it away, so shoot the bearer first. Towers beside the road and soldiers see through the fog.') },
  shutshell: { art: tx('闭门谢客', 'Closed for the day'), counter: tx('灼烧和毒能渗进壳里。一口气打得够狠，它就来不及合。', 'Burns and poison seep in. Hit it hard enough in one go and it has no time to close.') },
  coinsnatcher: { art: tx('顺手牵羊', 'Light fingers'), counter: tx('打倒他，偷走的钱全数奉还。他跑得快，但没穿甲。', 'Bring him down and all of it comes back. He is quick but wears no armor.') },
  strawcloak: { art: tx('金蝉脱壳', 'Straw man'), counter: tx('往前再摆一座塔，等他现身。被士兵缠住的时候，他用不出这一招。', 'Keep a tower further on for the moment he shows himself. While a soldier holds him he cannot do it.') },
  towershield: { art: tx('正面不破', 'Never from the front'), counter: tx('把塔放在弯道后面，从背后打他。士兵拦住他时，他的盾只对着士兵。爆炸不管正反。', 'Place towers past the bend and shoot him in the back. Held by a soldier, he turns his shield to that soldier. Blasts do not care which way he faces.') },
  drunkfist: { art: tx('醉步', 'Drunken step'), counter: tx('连着打：头一发落空，后面的都能中。爆炸他躲不掉。', 'Keep shooting: the first one misses, the next ones land. He cannot dodge a blast.') },
  platebearer: { art: tx('轻装上阵', 'Travelling light'), counter: tx('先用法术敲开厚甲。路的后段留好减速和士兵，掉光了甲它跑得飞快。', 'Crack the thick plate with magic. Keep slows and soldiers further on, because without its plates it runs.') },
  eggmother: { art: tx('沿路下蛋', 'Eggs along the road'), counter: tx('爆炸能把蛋一起打碎。先杀虫母，就不会再有新蛋。', 'Blasts break the eggs along with her. Kill the mother and there will be no more.') },
  bladetwin: { art: tx('同生共死', 'Born together'), counter: tx('两个一起打，或者前后不超过 4 秒放倒。', 'Beat both at once, or drop the second within 4 s of the first.') },
  chainmate: { art: tx('有难同当', 'Shared burden'), counter: tx('爆炸对每个人都算全额。倒下一个，拴在一起的都会绊一跤。', 'Blasts hurt each of them in full. When one falls, those chained to him stumble.') },
  parasol: { art: tx('铁伞遮天', 'Iron sky'), counter: tx('法术、火焰和闪电从伞下面过去。先打掉撑伞的。', 'Spells, flames and lightning pass beneath it. Take out the bearer first.') },
  snowroll: { art: tx('滚雪球', 'Snowballing'), counter: tx('趁雪球还小就打。每次重击都会敲掉一圈雪。', 'Hit it while the ball is small. Every heavy blow knocks a layer of snow off it.') },
  waxrunner: { art: tx('燃烛', 'Burning down'), counter: tx('拖住就行：减速、士兵和路障都能让他化在半路。', 'Just hold him up: slows, soldiers and walls make him melt on the way.') },
  ramcrew: { art: tx('撞门', 'Knock, knock'), counter: tx('别指望城墙。趁它慢慢走，用重击和法术拆掉它。', 'Do not rely on walls. Take it apart with heavy blows and spells while it trundles along.') },
  avenger: { art: tx('血债', 'Blood debt'), counter: tx('先杀他，再杀他旁边的人。留到最后，他就是最难缠的那个。', 'Kill him before the men around him. Leave him for last and he is the worst of them.') },
  hourmummy: { art: tx('倒转沙漏', 'Turning the glass'), counter: tx('伤害越集中越好，最后三成半要一口气打掉。', 'Concentrate your fire and take the last third in one go.') },
  stelebearer: { art: tx('碑落', 'Falling stone'), counter: tx('挑地方放倒他：石碑堵在火力最密的地方最划算。', 'Choose where he falls: the stone helps most where your towers are thickest.') },
  flagheir: { art: tx('旗不倒', 'The colors stay up'), counter: tx('一个个打，旗子只会往下传。用炮和闪电一次打倒一片。', 'One by one they only pass the flag on. Bring down a whole group with shells or lightning.') },
  slimesnail: { art: tx('滑道', 'Slipway'), counter: tx('趁早打掉它，别让大队踩着它的路走。', 'Kill it early, before the column gets to walk on its trail.') },
  chariot: { art: tx('马失前蹄', 'Losing horses'), counter: tx('路口的第一轮火力最要紧，倒了一匹就好对付。', 'The first volley at the entrance matters most: with one horse down it is half the trouble.') },
  soulbanner: { art: tx('招魂', 'Calling back'), counter: tx('先杀旗手。离他远的，死了就是死了。', 'Kill the bearer first. Away from him the dead stay dead.') },
  airbarge: { art: tx('空投', 'Drop zone'), counter: tx('防空摆在路的前段，让他们从头走起。', 'Put your anti-air near the start, so that they have to walk all the way.') },
  hivequeen: { art: tx('蜂群', 'Her swarm'), counter: tx('工蜂打不完，火力要压在蜂后身上。', 'There is no end to the workers. Aim for the queen.') },
  nestdoll: { art: tx('一层又一层', 'One inside another'), counter: tx('三层都要打。路的后段留点火力，最小的跑得最快。', 'You have to beat all three. Keep some fire further on for the smallest.') },
  swooper: { art: tx('俯冲', 'Stoop'), counter: tx('用士兵把它引下来，只打地面的塔就够得着了。', 'Let soldiers lure it down, and towers that only hit the ground can reach it.') },
  phantom: { art: tx('分身', 'Mirror images'), counter: tx('射得快的塔和爆炸马上就能清掉幻影，重弩会白费两发。', 'Quick towers and blasts clear the images at once. A ballista wastes two bolts.') },
  lumenjelly: { art: tx('借光', 'Borrowed light'), counter: tx('用箭、弩和火箭打它。', 'Use arrows, bolts and rockets on it.') },
  briarback: { art: tx('扎手', 'Prickly'), counter: tx('别派士兵和英雄硬碰，让塔来打。', 'Keep soldiers and the hero away and leave it to the towers.') },
  frostskater: { art: tx('踏冰而行', 'On the ice'), counter: tx('别冻他。定身、眩晕和士兵照样拦得住。', 'Do not chill him. Snares, stuns and soldiers stop him as usual.') },
  hushstone: { art: tx('禁声', 'Silence'), counter: tx('让炮塔和重弩先敲碎它。法术塔离路远一点也能躲开。', 'Let cannons and ballistas break it first. Magic towers further from the road are out of its reach.') },
  twofold: { art: tx('阴阳轮转', 'Turning wheel'), counter: tx('每条路上兵器和法术都要有，总有一半时间打得动他。', 'Have both weapons and spells on every road, and one of them always works.') },
  gorger: { art: tx('吃同伴', 'Snack time'), counter: tx('先清掉它身边的小兵，它就没得吃。', 'Clear away the small fry around it and it goes hungry.') },
  billhook: { art: tx('钩倒', 'Hooked'), counter: tx('用远程的塔先点掉他。英雄不会被钩倒。', 'Pick him off from afar first. A hero cannot be pulled down.') },
  dragonfly: { art: tx('急停急窜', 'Hover and dart'), counter: tx('它悬停的时候最好打，射得快的塔总能赶上。', 'It is easiest to hit while it hovers, and quick towers always catch that moment.') },
  lodecrab: { art: tx('吸铁', 'Magnetism'), counter: tx('先用法术拆掉它，炮弹才打得中别人。', 'Break it with spells first, and the shells find the others again.') },
  scapegoat: { art: tx('替罪', 'Taking the blame'), counter: tx('趁别人还没受伤先打死它，或者干脆留到最后。', 'Kill it before the others are hurt, or leave it until last.') },
  silkworm: { art: tx('破茧成蛾', 'Out of the cocoon'), counter: tx('趁它在地上就打死。茧也打得破，只是伤害剩三成。漏了就得靠防空。', 'Beat it on the ground. The cocoon can be broken too, though only 30% gets through. After that you need anti-air.') },
  bodyguard: { art: tx('以身相护', 'Human shield'), counter: tx('先放倒他，再打首领。', 'Bring him down before you turn to the boss.') },
  dreadowl: { art: tx('摄魂', 'The stare'), counter: tx('它一次只盯一座塔，防空别只靠一座。', 'It stares at one tower at a time, so do not rest your air defence on a single one.') },
  stiltman: { art: tx('高高在上', 'High and mighty'), counter: tx('士兵一拦、眩晕或击退一下，他就摔下来，变成普通小兵。', 'A soldier in his way, a stun or a shove brings him down, and then he is an ordinary man.') },
  mimic: { art: tx('掉金币', 'Loose change'), counter: tx('能打多少打多少，全是白赚的。', 'Hit it as long as you can. Everything it drops is yours.') },
  ninecat: { art: tx('九条命', 'Nine lives'), counter: tx('每条命都不长，射得快的塔最合适，别把重弩花在它身上。', 'Every life is short. Quick towers are best; do not waste heavy bolts on it.') },
  bellmonk: { art: tx('金钟罩', 'Golden bell'), counter: tx('先用射得快的塔把钟敲碎。', 'Let quick towers crack the bell first.') },
  wrecker: { art: tx('拧螺丝', 'Loose screws'), counter: tx('别等他走到塔边：远处的塔先打，士兵拦住他。', 'Do not let him get close: hit him from afar and hold him with soldiers.') },
  emberchick: { art: tx('浴火重生', 'From the ashes'), counter: tx('蛋落在地上，炮塔、士兵和英雄都能打碎它。', 'The egg lies on the ground, where cannons, soldiers and the hero can break it.') },
  shadestitcher: { art: tx('缝影', 'Needle and thread'), counter: tx('线牵着哪座塔，哪座就慢。让别的塔先打掉他。', 'The thread shows which tower is slowed. Let the others deal with him.') },
  spelltoad: { art: tx('吞咒', 'Swallowed whole'), counter: tx('箭和炮它吞不了。没有的话，拿小法术喂它，再放大的。', 'It cannot swallow arrows or shells. Failing that, feed it a small spell before the big one.') },
  warwagon: { art: tx('移动箭楼', 'Rolling tower'), counter: tx('让士兵离远一点，用炮和重弩拆它。', 'Keep soldiers back and take it apart with shells and heavy bolts.') },
  stormpetrel: { art: tx('雁阵', 'V formation'), counter: tx('先打最前面那只。', 'Shoot the one in front first.') },
  mountebank: { art: tx('移形换位', 'Trading places'), counter: tx('前后都要有火力，他退到后面也逃不掉。', 'Have towers all along the road, and he gains nothing by going back.') },
  cloudray: { art: tx('聚云', 'Gathering clouds'), counter: tx('用箭、弩和火箭打它。', 'Use arrows, bolts and rockets.') },
  forceborrower: { art: tx('借力', 'Borrowed force'), counter: tx('用轻而快的攻击磨他。', 'Wear him down with light, quick hits.') },
  anvilbrute: { art: tx('千锤百炼', 'Hammered hard'), counter: tx('来一下重的，硬壳就裂开，前面攒的全白费。', 'One heavy blow cracks the crust and undoes it all.') },
  plaguedoctor: { art: tx('瘴气', 'Miasma'), counter: tx('让塔打他，把士兵的集结点挪远一点。', 'Leave him to the towers and move the rally point back.') },
  bonepicker: { art: tx('添一块骨头', 'One more bone'), counter: tx('先打它，别让它跟在炮灰后面捡。', 'Go for it first, before it can gather from the fallen.') },
  rivetsmith: { art: tx('补甲', 'Spare plates'), counter: tx('钢片轻轻一碰就掉，先用快塔或火焰扫一遍，再上重击。', 'A plate drops at the lightest touch: sweep them with quick towers or flames before the heavy blows.') },
  cloudsheep: { art: tx('散成云', 'Into clouds'), counter: tx('散开的三朵云挨得很近，能炸开一片的防空最合适。', 'The three clouds drift close together, so anti-air that hits an area works best.') },
  shieldroller: { art: tx('滚盾', 'Rolling shield'), counter: tx('士兵或者城墙一挡，他就得站起来打。', 'A soldier or a wall makes him get up and fight.') },
  sailcart: { art: tx('借风', 'With the wind'), counter: tx('帆瘪下去的时候集火，帆鼓起来的时候减速。', 'Concentrate your fire while the sail hangs slack, and slow it while the sail is full.') },
  armyant: { art: tx('蚁桥', 'Living bridge'), counter: tx('别只靠士兵，用炮和火扫。', 'Do not rely on soldiers alone: sweep them with shells and flames.') },
  vulture: { art: tx('食腐', 'Carrion'), counter: tx('先把它打下来，再收拾别的。', 'Bring it down before you turn to the others.') },
  twinhead: { art: tx('两个脑袋', 'Two minds'), counter: tx('靠火力，别靠控制。它剩半条命时，前面要有人拦。', 'Rely on firepower, not on control, and have soldiers ready when it is down to half.') },
  relayrunner: { art: tx('接棒', 'Passing the baton'), counter: tx('趁他身边没人时打倒他，棒子就没人接。', 'Drop him when nobody is near, and the baton stays on the ground.') },
  nullhound: { art: tx('破法', 'Unmaking'), counter: tx('先用箭和士兵拦下它，再放火。', 'Stop it with arrows and soldiers before you light the next fire.') },
  halberdier: { art: tx('横扫', 'Full circle'), counter: tx('别让士兵扎堆围他，让塔打。', 'Do not crowd him with soldiers. Leave him to the towers.') },
  echomonk: { art: tx('慢慢疼', 'Delayed pain'), counter: tx('算好提前量：他走到家门口之前，伤害就得打够。', 'Plan ahead: deal the damage well before he reaches the gate.') },
  astralguard: { art: tx('护体星环', 'Ring of stars'), counter: tx('先放一个小技能把星环骗掉，再放大招。', 'Draw it out with a small skill and save the big one.') },
}

/** What somebody turns into without becoming somebody else: a raptor on the ground, a chick in its egg, a man without his stilts. */
const form = (of: string, change: Partial<EnemyDef>): EnemyDef => ({ ...TRICKS[of as TrickKind], ...change })
export const FORMS: Record<string, EnemyDef> = {
  'swooper:down': form('swooper', { flying: undefined, speed: 1.05, height: .95 }),
  'emberchick:egg': form('emberchick', { flying: undefined, speed: 0, height: .55 }),
  'stiltman:short': form('stiltman', { speed: .95, height: 1.05 }),
  'airbarge:empty': form('airbarge', { speed: 1.15, lives: 1, spawnOnDeath: undefined }),
}
for (const id of TRICK_ORDER) {
  const { trick } = TRICKS[id]
  if (trick?.kind === 'shed') trick.speed.forEach((speed, i) => { FORMS[id + ':' + i] = form(id, { speed, ...(trick.armor && { armor: trick.armor[i] }) }) })
}
/** Gold a thief lifts at a time, and what a mimic sheds for a tenth of its health. */
export const LIFTED = (n: number) => Math.round(6 + n * .5)
export const SHED = (n: number) => Math.round(8 + n * .35)
