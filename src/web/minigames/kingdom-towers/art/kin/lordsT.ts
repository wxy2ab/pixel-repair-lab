// The furnace lizard, once its back has broken open. It stands on its hind legs, wears its tail around its hips, and what were its forelegs
// are two drills now. Between its shoulders turns the crystal that has been the fire all the time.
import type { Model } from '../../scene/cast'
import type { Kin } from '../kin'
import { type Build, CHEST, clamp, ease, HAND, HEAD, HIPS, JAW, LEG, lerp, PACK, plus, SHIN, spun, STRIKE, times, track, turn, wave } from '../moves'
import type { Smith, Vec } from '../wear'
import { brawn } from './bossBody'
import { brushed, cut, edge, fang, type Lump, mould, rise, rivets, two } from './bossFlesh'
import { act, BELLY, blow, boss, CAP, free, giant, spell, type Stand, swell, tread } from './bossKit'
import { basalt, blaze, burns, chin, claw, column, cracks, dusk, ember, flue, hollow, iron, maul, rust, skull, slag, stone, TAU } from './lordsS'
import { Loom } from './loom'
import { sized } from './tack'

const PI = Math.PI, ENGINE: Build = { carry: 'claws', hip: .72, wide: .28, thigh: .32, shin: .28, ankle: .12, waist: .16, shoulder: [0, .48, .5], neck: [.33, .16, 0], arm: .34, fore: .34, hunch: .03, feet: [.37, .3], pack: [-.2, .36, 0] }
const R0 = [.62, -.5, 1.24], L0 = [.62, -.5, -1.24], elbows = (s: Stand) => { s.rp = [-.5, -.5, .75]; s.lp = [-.5, -.5, -.75] }
const engineRig = giant(ENGINE, {
  lie: [.42, .46], pace: { long: .78, high: .3, sway: .07, roll: .07, twist: .16, lean: .05, sink: .07, planted: .64 },
  rest: (s, t) => { s.rh = free([.62, -.5 + .02 * wave(t * 2), 1.24]); s.lh = free([.62, -.5 + .02 * wave(t * 2, .3), -1.24]); elbows(s) },
  ready: (s, t) => { s.rh = free([.6 + .05 * wave(t * 2), -.2 + .05 * wave(t), 1.0]); s.lh = free([.6 + .05 * wave(t * 2, .5), -.2 + .05 * wave(t, .5), -1.0]); elbows(s); s.jaw = .3 + .1 * wave(t * 2) },
  // The right one jams, as always. It looks at it, and knocks it against the other one.
  idle: (s, t) => { const look = swell(t, .4, .46, .66, .74), knock = Math.max(swell(t, .5, .535, .545, .57), swell(t, .585, .615, .625, .65)); s.head[0] = s.head[0] * (1 - look) + .55 * look; s.head[1] -= .2 * look; s.chest[0] += .16 * look; s.rh = free([lerp(.62, .74, look), lerp(-.5, -.2, look) - .05 * knock, lerp(1.24, .72, look) - .2 * knock]); s.lh = free([lerp(.62, .7, look), lerp(-.5, -.3, look) + .06 * knock, lerp(-1.24, -.5, look) + .42 * knock]); s.hips[1] -= .03 * knock; s.jaw = .35 * knock },
  run: s => { s.rh = free([.7, -.1, 1.1]); s.lh = free([.7, -.1, -1.1]); s.jaw = .7 },
  acts: {
    hit: blow({ rh: [R0, [-.42, -.12, 1.5], [.98, -.1, .3], [.95, -.2, .3]], lh: [L0, [.7, -.2, -.8], [.1, -.5, -1.4], [.05, -.55, -1.4]], hips: [[0, 0, 0, 0, 0, 0], [-.22, -.08, 0, .3, .05, 0], [.46, -.18, 0, -.24, -.1, 0], [.48, -.24, 0, -.28, -.1, 0]], chest: [[0, 0, 0], [.62, .08, .04], [-.46, -.14, 0], [-.5, -.18, 0]], head: [[0, 0, 0], [-.4, .05, 0], [.3, .05, 0], [.3, .05, 0]], jaw: [[.1], [.3], [1], [.6]] }, (s, t) => { elbows(s); if (t > STRIKE && t < .66) { s.rh = free(plus((s.rh as { at: Vec }).at, [.0, .02 * Math.sin(t * 260), .03 * Math.cos(t * 260)])) } tread(s, t, { long: .55, high: .26 }) }),
    hit2: blow({ lh: [L0, [-.2, -1.05, -1.4], [.86, .02, -.3], [.7, .55, -.2]], rh: [R0, [.7, -.1, .8], [.2, -.5, 1.4], [.1, -.5, 1.4]], hips: [[0, 0, 0, 0, 0, 0], [-.08, -.26, 0, -.34, -.04, 0], [.3, -.04, 0, .26, .06, 0], [.3, .02, 0, .32, .1, 0]], chest: [[0, 0, 0], [-.62, -.14, -.1], [.46, .1, .05], [.52, .22, .06]], head: [[0, 0, 0], [.4, 0, 0], [-.3, .1, 0], [-.3, .25, 0]], jaw: [[.1], [.2], [1], [.7]] }, (s, t) => { elbows(s); tread(s, t, { long: .4, high: .24, right: true }) }),
    // Both of them from above, and then it stands there and lets them do their work.
    hit3: blow({ rh: [R0, [-.1, 1.0, .85], [.96, -.7, .42], [.92, -.82, .42]], lh: [L0, [-.1, 1.0, -.85], [.96, -.7, -.42], [.92, -.82, -.42]], hips: [[0, 0, 0, 0, 0, 0], [-.16, .04, 0, 0, .12, 0], [.36, -.36, 0, 0, -.14, 0], [.36, -.42, 0, 0, -.14, 0]], chest: [[0, 0, 0], [0, .36, 0], [0, -.4, 0], [0, -.46, 0]], head: [[0, 0, 0], [0, .1, 0], [0, .2, 0], [0, .2, 0]], jaw: [[.1], [.8], [1], [.4]] }, (s, t) => { elbows(s); if (t > .36 && t < .5) { s.rp = [-.2, .4, 1]; s.lp = [-.2, .4, -1] } const k = swell(t, STRIKE, .48, .6, .66) * .02; s.chest[2] += k * Math.sin(t * 240); s.hips[1] += k * Math.cos(t * 260); tread(s, t, { long: .5, high: .24 }) }),
    // One drill on each side of him into the ground, as deep as they go. What is down there comes up.
    cast: spell({ rh: [R0, [.35, -.3, 1.5], [-.05, 1.05, 1.15], [.42, -1.16, 1.3], [.42, -1.2, 1.3]], lh: [L0, [.35, -.3, -1.5], [-.05, 1.05, -1.15], [.42, -1.16, -1.3], [.42, -1.2, -1.3]], hips: [[0, 0, 0, 0, 0, 0], [0, -.2, 0, 0, -.05, 0], [-.08, .06, 0, 0, .1, 0], [.08, -.42, 0, 0, -.1, 0], [.08, -.46, 0, 0, -.1, 0]], chest: [[0, 0, 0], [0, -.2, 0], [0, .4, 0], [0, -.16, 0], [0, -.1, 0]], head: [[0, 0, 0], [0, -.1, 0], [0, .4, 0], [0, .15, 0], [0, .3, 0]], jaw: [[.1], [.1], [.8], [1], [1]] }, (s, t) => { elbows(s); if (t > .3) { s.rp = [-.4, .5, .9]; s.lp = [-.4, .5, -.9] } const k = swell(t, .52, .56, .8, .86) * .016; s.chest[2] += k * Math.sin(t * 280); s.hips[1] += k * Math.cos(t * 300) }),
    channel: [(s, t) => { s.hips[1] += -.36 + .012 * wave(t * 9); s.hips[4] = -.08; s.chest[1] = -.12 + .05 * wave(t); s.chest[2] = .012 * wave(t * 11); s.head[1] = .25 + .06 * wave(t); s.jaw = .7 + .2 * wave(t); s.rh = free([.42, -1.14, 1.3]); s.lh = free([.42, -1.14, -1.3]); s.rp = [-.4, .5, .9]; s.lp = [-.4, .5, -.9] }, 34, 1.5],
    shout: act({ rh: [[0, R0], [.2, [.3, -.6, .8]], [.36, [.0, .35, 1.7], 'o'], [.8, [.0, .4, 1.75]], [1, R0]], lh: [[0, L0], [.2, [.3, -.6, -.8]], [.36, [.0, .35, -1.7], 'o'], [.8, [.0, .4, -1.75]], [1, L0]], hips: [[0, [0, 0, 0, 0, 0, 0]], [.2, [0, -.2, 0, 0, -.06, 0]], [.36, [-.05, .05, 0, 0, .1, 0], 'o'], [.8, [-.05, .05, 0, 0, .1, 0]], [1, [0, 0, 0, 0, 0, 0]]], chest: [[0, [0, 0, 0]], [.2, [0, -.3, 0]], [.36, [0, .3, 0], 'o'], [.8, [0, .3, 0]], [1, [0, 0, 0]]], jaw: [[0, [.1]], [.2, [0]], [.36, [1]], [.8, [1]], [1, [.1]]] }, (s, t) => { elbows(s); s.head[1] += .3 * swell(t, .24, .36, .8, .95) + .03 * wave(t * 12) }),
  },
})
// It falls on its back, for the front of it is what it has lost.
engineRig.clips.die = engineRig.clips.die2 ?? engineRig.clips.die
const works = new Loom(engineRig)
const turnsOf = (clip: string, t: number, side: number) => TAU * (side ? -1 : 1) * (clip === 'idle' ? side ? 9 * t : track(t, [[0, [0]], [.4, [4.4]], [.44, [4.62], 'o'], [.612, [4.62]], [.7, [5.6], 'i'], [1, [9]]])[0] : clip === 'stun' ? t : clip.startsWith('die') ? 6 * (1 - (1 - Math.min(1, t * 1.5)) ** 2) : clip === 'cast' ? track(t, [[0, [0]], [.42, [2]], [1, [13]]])[0] : clip === 'rise' ? 4 * t * t : /^hit/.test(clip) ? track(t, [[0, [0]], [.3, [1]], [.75, [7]], [1, [8]]])[0] : clip === 'channel' ? 6 * t : clip === 'guard' || clip === 'shout' ? 4 * t : 3 * t)
const drills = works.mover(2, true, (pose, b, t, clip) => { for (const side of [0, 1]) pose.hang(b + side, HAND[side], [0, -ENGINE.fore! + .02, 0], times(turn(0, -PI / 2), turn(0, 0, turnsOf(clip, t, side)))) })
/** It hovers in its claws. When there is nobody left to hold it, it falls out, rolls a little and lies there. */
const core = works.mover(1, true, (pose, b, t, clip) => {
  const dies = clip.startsWith('die'), u = dies ? clamp((t - .26) / .22) : 0, v = dies ? clamp((t - .48) / .3) : 0, many = clip === 'idle' ? 2 : 1, from = pose.spot(CHEST, [.05, .74 + .015 * wave(t * many * 2), 0]), glow = clip === 'cast' ? track(t, [[0, [1]], [.42, [.74], 'o'], [.52, [1.34], 'i'], [.8, [1.2]], [1, [1]]])[0] : clip === 'shout' ? 1 + .22 * swell(t, .2, .36, .8, .95) : clip === 'channel' ? 1.12 + .05 * wave(t * 5) : clip === 'stun' ? .86 : 1 + .03 * wave(t * many * 4)
  if (!u) { pose.put(b, from, times(pose.turned(CHEST), turn(TAU * many * t))); pose.s[b] = glow; return }
  const roll = ease(v), to: Vec = [.62 + .4 * roll, .17, .3 + .24 * roll], arc = Math.sin(u * PI) * .3 + (v ? .1 * Math.abs(Math.sin(v * PI * 2)) * (1 - v) : 0); pose.put(b, [lerp(from[0], to[0], u), lerp(from[1], to[1], u * u) + arc, lerp(from[2], to[2], u)], times(turn(.5 + 2 * u), turn(0, 0, 1.45 * u + PI * 2 / 3 * roll))); pose.s[b] = 1 - .4 * v
})
const FLUES = [[-.02, -.12, .25, .082, .5, .14, .2], [-.02, -.12, -.25, .082, .44, .14, -.2], [-.13, -.1, 0, .1, .68, .2, 0], [.1, .0, .4, .062, .3, .0, .36], [.1, .0, -.4, .062, .34, .0, -.36]] as const
const fires = works.mover(FLUES.length, true, (pose, first, t, clip) => FLUES.forEach(([x, y, z, , tall, back, out], k) => { const h = spun(pose.turned(CHEST), [1, 0, 0]); pose.put(first + k, pose.spot(PACK, plus([x, y, z], spun(turn(0, back, out), [0, tall + .02, 0]))), turn(Math.atan2(h[2], h[0]))); pose.s[first + k] = burns(clip, t, k + 2) * (k === 2 ? 1.25 : 1) }))

const SHELL: Lump[] = [{ at: [-.02, .16, 0], r: [.3, .28, .4] }, two({ at: [-.02, .42, .32], r: [.21, .18, .2] }), { at: [-.16, .38, 0], r: [.17, .24, .3] }, { at: [.12, .12, 0], r: [.24, .2, .3] }, cut({ at: [.07, .64, 0], r: [.23, .27, .24], k: .05 })]
/** A cone along +x with an edge that winds around it. */
function drill(f: Smith) {
  const L = .74, R = .205, n = f.far > 1 ? 6 : f.far ? 8 : 12, r = (u: number) => R * (1 - u) ** .82; f.keep(() => f.turned(dusk, [0, 0, 0], [0, .14, .32, .52, .74, .9, 1].filter((_, k) => !f.far || k % 2 === 0).map((u): [number, number] => [r(u) * .93, u * L]), { round: n, turn: [0, -PI / 2, 0] }))
  f.keep(() => { for (const shift of f.far > 1 ? [0] : [0, .5]) { const many = f.far > 1 ? 9 : f.far ? 13 : 20, path = Array.from({ length: many + 1 }, (_, k): Vec => { const u = k / many * .97, a = (u * 2.6 + shift) * TAU, q = r(u) * .98; return [u * L, Math.cos(a) * q, Math.sin(a) * q] }); f.bent(shift ? ember : iron, path, path.map((_, k) => (shift ? .022 : .034) * (1 - k / many * .75)), { round: f.far ? 3 : 4 }) } fang(f, claw, [L * .9, 0, 0], [L * 1.08, 0, 0], .034, { sides: 5 }) })
  f.turned(rust, [0, 0, 0], [[R * .8, -.05], [R * 1.08, -.04], [R * 1.08, .02], [R * .9, .035]], { round: n, turn: [0, -PI / 2, 0], crease: 2 })
}
const engine: Model = boss('lord11b', ENGINE, works.rig(), t => {
  const { f, l } = t, round = f.far > 1 ? 7 : f.far ? 10 : 16
  t.on(HIPS, () => {
    // The tail goes once around, and the hammer hangs from it.
    f.turned(stone, [0, 0, 0], [[.12, -.22], [.27, -.16], [.36, -.05], [.37, .06], [.3, .13]], { round, wide: 1.08 }); f.keep(() => f.hoop(ember, [0, .125, 0], .335, .034, { round, wide: 1.08 } as { round: number }))
    const many = f.far > 1 ? 7 : f.far ? 10 : 14; f.around(many, .41, ([x, , z], a, k) => f.at([x, .02, z * 1.08], [a + PI / 2, 0, 0], () => { const red = k % 2 === 1, q = red ? .098 : .085, long = TAU * .43 / many; f.turned(red ? rust : basalt, [0, 0, 0], [[q * .7, -long * .5], [q, -long * .36], [q, long * .36], [q * .7, long * .5]], { round: f.far ? 5 : red ? 7 : 6, turn: [0, -PI / 2, 0], crease: 2 }); f.fine(() => { if (red) fang(f, claw, [0, q * .5, q * .8], [0, q * .9, q * 2.1], .03, { sides: 4 }) }) }))
    f.at([-.2, -.04, -.5], [-2.0, -.75, 0], () => maul(f)); f.mark('glow2', [-.3, -.2, -.6])
  })
  t.on(BELLY, () => {
    f.turned(stone, [0, -.02, 0], [[.28, -.12], [.33, -.02], [.35, .1], [.33, .18]], { round, wide: 1.1 }); f.middle(() => { f.turned(rust, [0, -.02, 0], [[.335, .08], [.372, .09], [.376, .15], [.34, .16]], { round, wide: 1.1, crease: 2 }); f.fine(() => rivets(f, iron, [0, .1, 0], .378, 8, .017, 1.1)) })
    // A furnace has a door.
    f.keep(() => { f.ball(ember, [.27, .0, 0], [.085, .1, .15], { round: f.far ? 6 : 9 }); f.at([.345, .0, 0], () => { f.middle(() => { for (const z of [-.09, -.03, .03, .09]) f.rod(iron, [.01 - Math.abs(z) * .3, -.1, z], .013, .013, .2, { round: 4 }) }); f.hoop(rust, [-.01, 0, 0], .135, .028, { round: f.far ? 7 : 12, turn: [0, -PI / 2, 0] }) }) })
  })
  t.on(CHEST, () => {
    mould(f, stone, SHELL, { from: [-.02, .06, 0], to: [-.04, .5, 0], rings: 12, round: 18, caps: [.16, .14], soft: .06, stroke: (p, n) => { const x = p[0] - .07, y = p[1] - .64; return x * x / .062 + y * y / .085 + p[2] * p[2] / .068 < 1 ? [0x6e3a24, .92] : slag(p, n) }, fold: .06, dark: .55 })
    cracks(f, SHELL, [1, -1].flatMap(s => [[[.2, .3, .16 * s], [.28, .2, .2 * s], [.24, .08, .28 * s], [.16, .0, .3 * s]], [[.1, .42, .34 * s], [.16, .3, .36 * s], [.1, .18, .42 * s]], [[-.24, .3, .24 * s], [-.28, .16, .26 * s], [-.2, .04, .32 * s]]] as Vec[][]))
    f.keep(() => f.ball(hollow, [.05, .43, 0], [.13, .03, .14], { round: 8 })); f.keep(() => { for (const a of f.far > 1 ? [1.05, -1.05] : [.95, -.95, PI]) { const c = Math.cos(a), s = Math.sin(a); f.bent(rust, [[.05 + c * .22, .44, s * .24], [.05 + c * .35, .66, s * .37], [.05 + c * .31, .9, s * .33], [.05 + c * .17, 1.03, s * .18]], [.055, .05, .036, .01], { round: f.far ? 4 : 6 }); f.fine(() => f.ball(iron, [.05 + c * .35, .66, s * .37], [.066, .05, .066], { round: 7 })) } })
    f.middle(() => { for (const [x, z, tall] of [[-.14, .2, .2], [-.18, .1, .28], [-.2, -.04, .24], [-.16, -.17, .26], [-.08, .32, .14], [-.1, -.32, .16]] as const) column(f, [x - .06, .42, z], .07, tall, tall > .22 ? dusk : basalt, [.2, z * .8]) })
  })
  t.on(PACK, () => { FLUES.forEach(([x, y, z, r, tall, back, out]) => { flue(f, [x, y, z], r, tall, [back, out]) }) }); FLUES.forEach((_, k) => { f.on(fires + k); blaze(f, k === 2 ? .1 : .075); f.mark(k ? `flame${k + 1}` : 'flame', [0, .2, 0]) })
  // One crystal, held by nothing.
  f.on(core); f.keep(() => brushed(f, p => p[1] < -.1 ? [0x7a3a22, rise(-p[1], .1, .3) * .8] : [0xd09a52, rise(p[1], .0, .3) * .85], () => f.gem(ember, [0, -.3, 0], .19, .62, { sides: f.far > 1 ? 5 : 7, tip: .5, foot: .36 }))); f.middle(() => { for (const [x, z, y] of [[.25, .1, .1], [-.2, .18, -.08], [-.04, -.27, .02]] as const) f.gem(ember, [x, y - .06, z], .036, .13, { sides: 4, tip: .5, foot: .5 }) }); f.mark('glow', [0, 0, 0]).mark('top', [0, .4, 0])
  t.on(HEAD, () => skull(f)); t.on(JAW, () => chin(f))
  brawn(t, { arm: stone, fore: stone, hand: stone, leg: stone, shin: stone, foot: stone, r: .125, q: .105, h: .1, R: .165, Q: .135, less: .5, hands: 'none', feet: 'claws', claw: .12, long: .36, broad: .16, nail: claw, toes: 4, stroke: slag })
  t.pair(CAP, () => { f.keep(() => { for (let k = f.far > 1 ? 0 : 2; k >= 0; k--) f.at([0, .06 - k * .09, .03 + k * .03], [0, 0, .3 + k * .14], () => { f.ball(k % 2 ? iron : rust, [0, 0, 0], [.215 - k * .012, .15, .19 - k * .01], { round: f.far ? 7 : 12, from: .5 }); f.fine(() => edge(f, iron, [0, .0, 0], .212 - k * .012, .011, { round: 12, wide: .88 })) }) }); f.middle(() => { for (let k = 0; k < 3; k++) fang(f, claw, [-.09 + k * .09, .17, .06], [-.14 + k * .14, .34, .15], .042, { sides: 5 }) }) })
  // The cases the drills run in.
  t.pair(HAND, side => { const F = l.fore; f.keep(() => f.turned(iron, [0, 0, 0], [[.17, -F - .02], [.215, -F], [.21, -F * .62], [.15, -F * .5], [.135, -.03], [.1, .03]], { round: f.far ? 7 : 12, crease: 2 })); f.keep(() => f.turned(rust, [0, 0, 0], [[.2, -F * .98], [.25, -F * .96], [.25, -F * .72], [.2, -F * .7]], { round: f.far ? 7 : 12, crease: 2 })); f.middle(() => { f.hoop(ember, [0, -F * .84, 0], .245, .018, { round: 12 }); f.fine(() => rivets(f, iron, [0, -F * .84, 0], .252, 8, .018)); f.around(3, .15, ([x, , z]) => f.bent(rust, [[x * .8, -.02, z * .8], [x * 1.3, -F * .3, z * 1.3], [x * 1.45, -F * .68, z * 1.45]], [.03, .034, .03], { round: 5 })) }) })
  for (const side of [0, 1]) { f.on(drills + side); drill(f); f.mark(side ? 'hand' : 'tip', [.76, 0, 0]); if (!side) f.mark('base', [.1, 0, 0]) }
  t.pair(LEG, () => f.middle(() => f.at([.02, -.02, .04], [0, 0, .2], () => f.ball(rust, [0, 0, 0], [.19, .13, .16], { round: 10, from: .5 })))); t.pair(SHIN, () => { f.keep(() => f.turned(rust, [0, 0, 0], [[.13, -l.shin + .02], [.17, -l.shin + .035], [.16, -l.shin * .5], [.125, -l.shin * .42]], { round: f.far ? 7 : 11, crease: 2 })); f.middle(() => { fang(f, rust, [.05, .0, 0], [.2, .05, 0], .1, { sides: 7, by: [.13, .0, 0] }); f.fine(() => rivets(f, iron, [0, -l.shin * .74, 0], .168, 7, .014)) }) })
})

export const LORDS_T: Kin = { lord11b: sized(engine, 1.72) }
