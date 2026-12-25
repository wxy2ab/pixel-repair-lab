// How the defenders fight. A camp has a standing order that tells its troops where to wait and which side of the horde to
// strike; the player gives commands in the thick of it. What a blow is worth depends on where it comes from, and the
// university teaches the troops to make more of that.
import type { Studies } from './tech'
import type { Text } from './types'

const T = (zh: string, en: string): Text => ({ zh, en })

/** Standing orders of a camp on the ground. Flyers always go straight for whatever is in the sky. */
export type Stance = 'charge' | 'hold' | 'flank' | 'ambush'
export const STANCES: Stance[] = ['charge', 'hold', 'flank', 'ambush']
export const STANCE_PLANS: Record<Stance, { name: Text; about: Text; tint: string; /** The study that teaches it. */ study?: string }> = {
  charge: { name: T('冲锋', 'Charge'), about: T('看见敌人就迎头冲上去，打得最远，也最费兵。搅成一团时，大学教的战术用不上。', 'Runs head on at whatever comes. Fights furthest out, loses the most, and in the melee no tactics are of any use.'), tint: '#ff8a4d' },
  hold: { name: T('守塔', 'Hold'), about: T('在塔后列阵，等敌人过了塔才动手，打完归队。塔先轰上一轮，兵再来收拾。', 'Draws up behind a tower and leaves the horde to it until they have come past. Then the troops finish what is left, and fall in again.'), tint: '#5fb2ff' },
  flank: { name: T('包抄', 'Flank'), about: T('在路两侧待命，敌阵进了火力圈就左右夹击。专破长枪阵和盾阵。', 'Waits on both sides of the road and closes in once a block is under fire. The answer to pikes and shield walls.'), tint: '#ffd257', study: 'tac-flank' },
  ambush: { name: T('伏击', 'Ambush'), about: T('藏在路边，放敌阵过去一半，再从背后杀出，敌阵会乱上一阵。', 'Hides beside the road, lets half of a block go by and strikes from behind. The block is thrown into confusion.'), tint: '#8fdc6a', study: 'tac-ambush' },
}

/** What the player calls out in the thick of it. */
export type Command = 'focus' | 'drums' | 'militia'
export const COMMANDS: Command[] = ['focus', 'drums', 'militia']
export const COMMAND_PLANS: Record<Command, { name: Text; about: Text; wait: number; last: number; radius: number; tint: string; /** Whether it is given to a place on the ground. */ aimed: boolean }> = {
  focus: { name: T('集火', 'Focus fire'), about: T('令旗指向一处，够得着的塔全都转向那里，伤害加五成。', 'The signal flag points at a spot: every tower in reach turns on it and hits half as hard again.'), wait: 26, last: 6, radius: 5, tint: '#ff6b5a', aimed: true },
  drums: { name: T('擂鼓', 'War drums'), about: T('战鼓一响，场上士兵跑得更快，攻击加四成。', 'The drums roll: every soldier in the field runs faster and strikes 40% harder.'), wait: 38, last: 7, radius: 0, tint: '#ffb03c', aimed: false },
  militia: { name: T('民团', 'Militia'), about: T('一队民兵从地道钻出来，立刻就地开打。堵缺口、抄后路都行。', 'A band of militia climbs out of a tunnel and fights on the spot. Plug a gap with them, or come up from behind.'), wait: 30, last: 24, radius: 3, tint: '#7fd36b', aimed: true },
}
export const DRUMS = { haste: 1.3, might: 1.4 }
export const FOCUS = 1.5
/** Militia turn out in greater numbers and better armed the longer the siege goes on. */
export const militia = (wave: number, studies: Studies) => ({
  count: Math.min(48, 18 + Math.round(wave * 1.2)), files: 6, hp: (1 + .035 * wave) * (1 + .1 * (studies.armour ?? 0)), atk: (1 + .035 * wave) * (1 + .1 * (studies.weapon ?? 0)),
})
/** Seconds between two uses of a command, and how long one lasts, once the couriers have been drilled. */
export const commandWait = (k: Command, studies: Studies) => COMMAND_PLANS[k].wait * .88 ** (studies['tac-orders'] ?? 0)
export const commandLast = (k: Command, studies: Studies) => COMMAND_PLANS[k].last + (studies['tac-orders'] ?? 0)

/** Metres from a tower within which soldiers fight under its cover. */
export const COVER = 11
/** Metres from rock, water or their own wall within which soldiers have the ground on their side. */
export const ROUGH = 1.8
/** Troops with orders to hold draw up so many metres behind a tower that stands beside the road, at most `aside` metres off it, and up to `room` metres behind it where others stand already. Nobody is game for them before he has come past that tower. Whoever has is theirs if he is no further from the tower than `fall`; they stay after him for `chase` metres, and let go of whoever is `give` metres before the tower again. Where there is no tower to hold they go for what comes `near`, and follow it as `far` as this. */
export const HOLD = { behind: 4.5, room: 12, aside: 14, give: 4, fall: 18, chase: 28, near: 11, far: 16 }
/** The same for those who wait beside the road to strike from the side, and from how far they come to help against a block that others hold up. */
export const SWEEP = { near: 16, far: 24, help: 30 }
/** An ambush falls on whoever is this near once this share of the block has gone by on the road. By the time the ambushers get there the rest has as well. */
export const LAIR = { reach: 15, pass: .5 }
/** The rush out of a hiding place: faster legs for the first seconds. */
export const DASH = { haste: 1.45, last: 2.6 }
/** Bristling pikes: what a blow from the front still does, and what it costs whoever strikes it. */
export const PIKES = { parry: .5, might: 1.7 }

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
