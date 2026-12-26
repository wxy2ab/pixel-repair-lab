// How the defenders fight. A camp has a standing order that tells its troops where to wait and which side of the horde to
// strike; the player gives commands in the thick of it. What a blow is worth depends on where it comes from, and the
// university teaches the troops to make more of that.
import type { Studies } from './tech'
import type { FoeKind, Text } from './types'

const T = (zh: string, en: string): Text => ({ zh, en })

/** Standing orders of a camp on the ground. Flyers always go straight for whatever is in the sky. */
export type Stance = 'charge' | 'hold' | 'flank' | 'ambush'
export const STANCES: Stance[] = ['charge', 'hold', 'flank', 'ambush']
export const STANCE_PLANS: Record<Stance, { name: Text; about: Text; tint: string; /** The study that teaches it. */ study?: string }> = {
  charge: { name: T('冲锋', 'Charge'), about: T('看见敌人就迎头冲上去，打得最远，也最费兵。搅成一团时，大学教的战术用不上。', 'Runs head on at whatever comes. Fights furthest out, loses the most, and in the melee no tactics are of any use.'), tint: '#ff8a4d' },
  hold: { name: T('守塔', 'Hold'), about: T('在塔下列阵，等敌人进了火力圈再打，打完归队。', 'Draws up under the towers, fights only what comes into their fire, then falls in again.'), tint: '#5fb2ff' },
  flank: { name: T('包抄', 'Flank'), about: T('在路两侧待命，敌阵进了火力圈就左右夹击。专破长枪阵和盾阵。', 'Waits on both sides of the road and closes in once a block is under fire. The answer to pikes and shield walls.'), tint: '#ffd257', study: 'tac-flank' },
  ambush: { name: T('伏击', 'Ambush'), about: T('藏在路边，放敌阵过去一半，再从背后杀出，敌阵会乱上一阵。', 'Hides beside the road, lets half of a block go by and strikes from behind. The block is thrown into confusion.'), tint: '#8fdc6a', study: 'tac-ambush' },
}

/** The heart of the game: manoeuvres that every block nearby takes part in. How far off they hear the call, and for how many heads there is room. */
export type Grand = 'wedge' | 'snake' | 'vee' | 'moon'
export const GRANDS: Record<Grand, { reach: number; most: number }> = { wedge: { reach: 30, most: 110 }, snake: { reach: 28, most: 100 }, vee: { reach: 32, most: 120 }, moon: { reach: 32, most: 120 } }
/**
 * A snake that lies round a giant throws ropes over it, and many hands pull it off its feet. How many it takes for each of them, how many more every
 * time the same one has been brought down before, for how long they have to pull together, and the seconds until it hits the ground, for which it
 * lies there, and which it needs to stand up again.
 */
export const ROPES = { hands: { ogre: 8, golem: 14, overlord: 20, titan: 24 } as Partial<Record<FoeKind, number>>, more: .5, heave: 1.1, falls: .7, lies: 4.4, rises: 1.3 }
/** What the player calls out in the thick of it. */
export type Command = 'focus' | 'drums' | 'militia' | Grand
export const COMMANDS: Command[] = ['wedge', 'snake', 'vee', 'moon', 'focus', 'drums', 'militia']
export const isGrand = (k: Command): k is Grand => k in GRANDS
export const COMMAND_PLANS: Record<Command, { name: Text; about: Text; wait: number; last: number; radius: number; tint: string; /** Whether it is given to a place on the ground. */ aimed: boolean }> = {
  focus: { name: T('集火', 'Focus fire'), about: T('令旗指向一处，够得着的塔全都转向那里，伤害加五成。', 'The signal flag points at a spot: every tower in reach turns on it and hits half as hard again.'), wait: 26, last: 6, radius: 5, tint: '#ff6b5a', aimed: true },
  drums: { name: T('擂鼓', 'War drums'), about: T('战鼓一响，场上士兵跑得更快，攻击加四成。', 'The drums roll: every soldier in the field runs faster and strikes 40% harder.'), wait: 38, last: 7, radius: 0, tint: '#ffb03c', aimed: false },
  wedge: { name: T('锥形冲锋', 'Wedge charge'), about: T('附近各队拼成一个大锥，最猛的打头，一口气凿穿指定的敌阵，把它劈成左右两半，好分头去围。盾阵最怕它，正面撞长枪会吃亏。', 'Every block nearby forms one great wedge with the strongest at its point, drives right through the block you choose and leaves two halves of it behind, ready to be surrounded one by one. The answer to shield walls; pikes will hurt it.'), wait: 17, last: 4, radius: 4, tint: '#ff9a52', aimed: true },
  snake: { name: T('长蛇包围', 'Snake encirclement'), about: T('附近各队拉成长蛇，绕着指定的敌阵盘成一圈。里层的人谁也够不着，外层的人同时挨好几个人打。围住巨人就甩绳钩，人够多能把它拽倒。', 'The blocks nearby stretch into a long snake and wind round the block you choose. Those inside cannot reach anybody, and each of those outside has several of ours at him. Round a giant they throw ropes, and enough hands pull it down.'), wait: 20, last: 9, radius: 7, tint: '#6fc3a4', aimed: true },
  vee: { name: T('飞翼合围', 'Flying wing'), about: T('附近各队展开成 V 字，开口朝敌压上去。敌阵一撞进来，两翼往里一合，三面夹击，再转身扑下一队。', 'The blocks nearby open into a V towards the enemy and advance. The wings close on the first block that runs into it, strike it from three sides, and then turn on the next.'), wait: 24, last: 15, radius: 8, tint: '#8fa8f0', aimed: true },
  moon: { name: T('却月守', 'Half moon'), about: T('附近各队退到一处，弧形朝外死守。越是以少挡多，圈里的人打得越狠。', 'The blocks nearby fall back to one spot and make a stand in a bow drawn outwards. The more they are up against, the harder they fight.'), wait: 22, last: 15, radius: 7, tint: '#f0c64a', aimed: true },
  militia: { name: T('民团', 'Militia'), about: T('一队民兵从地道钻出来，立刻就地开打。堵缺口、抄后路都行。', 'A band of militia climbs out of a tunnel and fights on the spot. Plug a gap with them, or come up from behind.'), wait: 30, last: 24, radius: 3, tint: '#7fd36b', aimed: true },
}
export const DRUMS = { haste: 1.3, might: 1.4 }
export const FOCUS = 1.5
/** Militia turn out in greater numbers and better armed the longer the siege goes on. */
export const militia = (wave: number, studies: Studies) => ({
  count: Math.min(18, 9 + Math.round(wave * .35)), files: 5, hp: (1 + .035 * wave) * (1 + .1 * (studies.armour ?? 0)), atk: (1 + .035 * wave) * (1 + .1 * (studies.weapon ?? 0)),
})
/** Seconds between two uses of a command, and how long one lasts, once the couriers have been drilled. */
export const commandWait = (k: Command, studies: Studies) => COMMAND_PLANS[k].wait * .88 ** (studies['tac-orders'] ?? 0)
export const commandLast = (k: Command, studies: Studies) => COMMAND_PLANS[k].last + (studies['tac-orders'] ?? 0)

/** Metres from a tower within which soldiers fight under its cover. */
export const COVER = 11
/** Metres from rock, water or their own wall within which soldiers have the ground on their side. */
export const ROUGH = 1.8
/** How near the horde has to come before troops with orders to hold go for it, and how far they follow it. */
export const HOLD = { near: 11, far: 16 }
/** The same for those who wait beside the road to strike from the side, and from how far they come to help against a block that others hold up. */
export const SWEEP = { near: 16, far: 24, help: 30 }
/** An ambush falls on whoever is this near once this share of the block has gone by on the road. By the time the ambushers get there the rest has as well. */
export const LAIR = { reach: 15, pass: .5 }
/** The rush out of a hiding place: faster legs for the first seconds. */
export const DASH = { haste: 1.45, last: 2.6 }
/** What the drill square adds to every formation: how much harder it hits and how much firmer it stands. */
export const drilled = (s: Studies) => 1 + .13 * (s['tac-array'] ?? 0)
/** Bristling pikes: what a blow from the front still does, and what it costs whoever strikes it. */
export const PIKES = { parry: .42, might: 2.3, /** The same against an axe, which hews the shafts. */ hewn: .8, blunt: 1.5 }

/** The crystal cracks twice before it breaks. Each crack swallows the blow that made it, and the force locked up inside sweeps the ground around: how far it reaches, what it does beside the strength of the horde, and for how long it stuns. */
export const CRACKS = { at: [2 / 3, 1 / 3], reach: 17, harm: 60, stun: 1.8 }

/** From where a blow lands on a block: before it, beside it or behind it. */
export const FRONT = 0, SIDE = 1, BACK = 2
/** What the lessons learnt at the university are worth in a clash: how much harder a soldier strikes from there, and how much of the answer still gets through to him. Whoever charges is `loose`: he is somewhere in the melee, keeps no formation and makes no use of any lesson. */
export function edge(from: number, covered: boolean, rough: boolean, s: Studies, loose = false) {
  const learnt = (id: string) => (loose ? 0 : s[id] ?? 0), flank = learnt('tac-flank'), back = learnt('tac-ambush'), pass = learnt('tac-pass')
  return {
    atk: (from ? 1 + .35 * flank : 1) * (from === BACK ? 1 + .4 * back : 1) * (rough ? 1 + .2 * pass : 1),
    taken: (from ? 1 - .15 * flank : 1) * (covered ? shade(s, loose) : 1) * (rough ? 1 - .12 * pass : 1),
  }
}
/** What still gets through to a soldier under a tower, whoever the blow comes from. The towers cover their own from the first day; drill makes more of it. */
export const shade = (s: Studies, loose = false) => 1 - SHADE.base - SHADE.rank * (loose ? 0 : s['tac-hold'] ?? 0)
export const SHADE = { base: .15, rank: .15 }
/** How much harder a tower hits a block that troops hold up. In the thick of a charge friend and foe are one crowd, and the gunners hold back. */
export const pinned = (s: Studies) => 1 + .25 * (s['tac-pin'] ?? 0)
/** The first blow out of an ambush, and what the war cry does to the block it falls on: for how long everybody freezes, stumbles about afterwards, and has no front any more. */
export const surprise = (s: Studies) => { const r = s['tac-ambush'] ?? 0; return { might: 1.5 + .2 * r, stun: .5 + .3 * r, slow: 1.8 + .7 * r, upset: 1.6 + .5 * r } }
