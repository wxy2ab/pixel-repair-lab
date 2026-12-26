// What everybody on the stage can do, and how a body on two legs does it: feet stay where they stand, hands reach for what they
// want, and a mood is seen from the shoulders before anybody can see the face.
import type { Vec } from '../art/forge'
import { ARM, CHEST, FOOT, HAND, HEAD, HIPS, LEG, OFF, PACK, PROP, SHIN } from '../art/moves'
import { plus, spun, turn, type Quat } from '../art/pose'
import type { Mood } from '../story/types'
import { Body } from './tailor'

export const MOODS = ['calm', 'warm', 'worried', 'amused', 'grave', 'glad'] as const satisfies readonly Mood[]
/** What somebody is doing right now. Everything fades in and out: 0 is not at all, 1 is altogether. */
export interface Doing {
  /** A clock of his own, so that no two breathe together, and a number of his own. */
  now: number; seed: number
  walk: number; sit: number; talk: number; wave: number; nod: number; work: number; reach: number; start: number
  /** Holds a sheet of paper with both hands; carries something upright on one. */
  read: number; hold: number
  /** Where in a step he is (1 is a whole round), and for how many seconds he has been greeting, nodding, working, talking. */
  gait: number; waved: number; nodded: number; worked: number; said: number
  /** How high the seat is, and what he reaches for or works on. */
  seat: number; high: number
  /** Where the head turns, seen from the body: to the right and up. */
  yaw: number; pitch: number
  /** The six moods in the order of `MOODS`. Together they are 1. */
  mood: number[]
  mouth: number; blink: number
  /** Whether what he carries is lit. */
  lit: number
}
export const doing = (seed = 1): Doing => ({ now: seed * 7.3, seed, walk: 0, sit: 0, talk: 0, wave: 0, nod: 0, work: 0, reach: 0, start: 0, read: 0, hold: 0, gait: 0, waved: 0, nodded: 0, worked: 0, said: 0, seat: .45, high: .8, yaw: 0, pitch: 0, mood: [1, 0, 0, 0, 0, 0], mouth: 0, blink: 0, lit: 1 })

export const TAU = Math.PI * 2
export const clamp = (v: number, low = 0, high = 1) => v < low ? low : v > high ? high : v
export const smooth = (v: number) => { const t = clamp(v); return t * t * (3 - 2 * t) }
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
export const blend = (a: Vec, b: Vec, t: number): Vec => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)]
export const hash = (n: number) => { const v = Math.sin(n * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v) }
/** Wanders between -1 and 1 without ever repeating itself in a way one would notice. */
export const drift = (t: number, seed: number) => { const k = Math.floor(t), u = t - k; return mix(hash(k + seed * 31.7), hash(k + 1 + seed * 31.7), u * u * (3 - 2 * u)) * 2 - 1 }
const unit = (a: Vec): Vec => { const d = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / d, a[1] / d, a[2] / d] }
/** The turn of something whose `down` points along the first way and whose front points as far as possible along the second one. */
export function aimed(down: Vec, front: Vec): Quat {
  const y = unit([-down[0], -down[1], -down[2]]), d = front[0] * y[0] + front[1] * y[1] + front[2] * y[2], x = unit([front[0] - y[0] * d, front[1] - y[1] * d, front[2] - y[2] * d]), z: Vec = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]], t = x[0] + y[1] + z[2]
  if (t > 0) { const s = Math.sqrt(t + 1) * 2; return [(y[2] - z[1]) / s, (z[0] - x[2]) / s, (x[1] - y[0]) / s, s / 4] }
  if (x[0] > y[1] && x[0] > z[2]) { const s = Math.sqrt(1 + x[0] - y[1] - z[2]) * 2; return [s / 4, (y[0] + x[1]) / s, (z[0] + x[2]) / s, (y[2] - z[1]) / s] }
  if (y[1] > z[2]) { const s = Math.sqrt(1 + y[1] - x[0] - z[2]) * 2; return [(y[0] + x[1]) / s, s / 4, (z[1] + y[2]) / s, (z[0] - x[2]) / s] }
  const s = Math.sqrt(1 + z[2] - x[0] - y[1]) * 2
  return [(z[0] + x[2]) / s, (z[1] + y[2]) / s, s / 4, (x[1] - y[0]) / s]
}

/** Hands that can bend at the wrist; from `MORE` on bones belong to whoever needs them. */
export const PALM = [16, 17] as const, MORE = 18
export interface Build {
  hip: number; wide: number; thigh: number; shin: number; ankle: number; waist: number; neck: Vec; shoulder: Vec; arm: number; fore: number
  /** Metres that two steps take him, and how high he lifts his feet. */
  stride: number; lift: number
  /** -1 for knees that bend backwards. */
  knee?: -1
  /** What the right and the left hand hold: a lamp hangs, a paper is read, a tool is always in the way. */
  right?: 'lamp' | 'tool'; left?: 'paper' | 'board'
  /** How lively he is: 1 moves his hands while talking, 0 does not. */
  lively?: number
  /** Arms hang this much further away from the body, for wide coats. */
  apart?: number
}

/** Where a foot is while its owner walks: ahead, up, and how it is tilted. */
function step(phase: number, long: number, lift: number, planted: number): [x: number, y: number, tilt: number] {
  const p = phase - Math.floor(phase)
  if (p < planted) { const u = p / planted; return [long * (.5 - u), 0, u < .2 ? (1 - u / .2) * .3 : u > .7 ? -(u - .7) / .3 * .45 : 0] }
  const u = (p - planted) / (1 - planted)
  return [long * (-.5 + smooth(u)), lift * Math.sin(Math.PI * Math.min(1, u * 1.08)) * (1 - .25 * u), u < .4 ? -.45 - Math.sin(u / .4 * Math.PI) * .5 : (u - .4) / .6 * .75 - .45]
}
/** A hand: where it is, where the thumb points, where the fingers would like to point and how much, and where the elbow goes. */
interface Hand { at: Vec; thumb: Vec; fingers: Vec; bend: number; elbow: Vec }
const reaching = (a: Hand, b: Partial<Hand>, w: number): Hand => w <= 0 ? a : ({ at: blend(a.at, b.at ?? a.at, w), thumb: blend(a.thumb, b.thumb ?? a.thumb, w), fingers: blend(a.fingers, b.fingers ?? a.fingers, w), bend: mix(a.bend, b.bend ?? a.bend, w), elbow: blend(a.elbow, b.elbow ?? a.elbow, w) })

/** What hands do while somebody talks: every second and a half something else, and often nothing. */
function gesture(said: number, seed: number): [right: number, left: number, high: number, open: number] {
  const at = (k: number): [number, number, number, number] => { const a = hash(k * 3.1 + seed * 17), b = hash(k * 7.7 + seed * 5), c = hash(k * 1.9 + seed * 29); return a < .34 ? [0, 0, .4, .5] : a < .6 ? [1, .1, b, c] : a < .8 ? [.1, 1, b, c] : [.85, .85, b * .7, c] }
  const pace = 1.45, k = Math.floor(said / pace), u = smooth((said / pace - k - .45) / .55), a = at(k), b = at(k + 1)
  return [mix(a[0], b[0], u), mix(a[1], b[1], u), mix(a[2], b[2], u), mix(a[3], b[3], u)]
}

/** Somebody on two legs. `extra` moves whatever else he has: ears, a scarf, a halo. */
export function biped(b: Build, bones = MORE, extra?: (out: Body, d: Doing) => void) {
  const { hip, wide, thigh, shin, ankle, waist, neck, shoulder, arm, fore, stride, lift, knee = 1, lively = 1, apart = 0 } = b, tall = hip + waist + shoulder[1]
  const pose = (d: Doing, out: Body) => {
    const [, warm, worried, amused, grave, glad] = d.mood, t = d.now, sit = smooth(d.sit), low = sit * smooth((.34 - d.seat) / .2), seated = sit - low, walk = d.walk * (1 - sit), still = (1 - walk) * (1 - sit), planted = .56, g = d.gait, swing = Math.cos(g * TAU)
    const breath = Math.sin(t * 1.55), shift = drift(t * .22, d.seed) * still, [gr, gl, gh, go] = gesture(d.said, d.seed), talk = d.talk * lively, startle = d.start, stoop = d.work * (1 - sit)
    // ---- the hips
    const hx = shift * .01 - .4 * seated - .3 * low - .05 * startle - .03 * stoop, hz = (shift * .024 + Math.sin(g * TAU) * .018 * walk), bounce = glad * Math.abs(Math.sin(t * 4.2)) * .012 * (still + .3 * sit)
    const hy = mix(mix(hip - .012 - walk * .03 - Math.cos((g - planted / 2) * 2 * TAU) * .022 * walk - .02 * startle - .03 * stoop, d.seat + .1, seated), .13, low) + bounce
    const yaw = clamp(d.yaw, -1.9, 1.9), hy2 = -.12 * swing * walk + clamp(yaw, -.5, .5) * .12 * (1 - sit), hp = -.03 * walk + .05 * seated + .2 * low, hr = Math.sin(g * TAU) * .03 * walk - shift * .05
    out.put(HIPS, [hx, hy, hz], turn(hy2, hp, hr))
    // ---- the back: breath, mood, and part of every look
    const cy = .2 * swing * walk + clamp(yaw, -1, 1) * .24 + talk * drift(d.said * .8, d.seed + 3) * .06, cp = breath * .012 - .02 * walk + .045 * glad + .02 * warm - .06 * worried - .035 * grave + .1 * startle - .2 * stoop - .1 * d.work * sit - .1 * low + talk * drift(d.said * 1.1, d.seed + 8) * .03, cr = shift * .045 - .035 * amused
    out.hang(CHEST, HIPS, [0, waist, 0], turn(cy, cp - hp * .7, cr - hr * .8))
    // ---- the head keeps level, whatever the back does
    const nod = d.nod * (Math.max(0, Math.sin(d.nodded * 7.4)) * .3 + .02), hyaw = clamp(yaw - hy2 - cy, -1.15, 1.15), hpitch = clamp(d.pitch - cp * .8, -.8, .7) - nod + .05 * glad - .05 * grave - .04 * worried + .08 * startle + talk * (drift(d.said * 2.3, d.seed + 5) * .05 + Math.max(0, Math.sin(d.said * 3.7)) * -.035) + breath * .006 - .12 * d.work, roll = .07 * warm * Math.sin(t * .4 + d.seed) + .1 * amused - .05 * worried + talk * drift(d.said * .9, d.seed + 13) * .05 - cr * .7 + glad * Math.sin(t * 2.1) * .03
    out.hang(HEAD, CHEST, neck, turn(hyaw, hpitch, roll)); out.hang(PACK, CHEST, [-.14, .26, 0], turn(0, .04 * walk * Math.cos(2 * g * TAU)))
    // ---- the legs
    for (const s of [0, 1] as const) {
      const side = s ? -1 : 1, [x, y, tilt] = step(g + s * .5, stride * planted, lift, planted), stand: Vec = [.03 * side + shift * .004, 0, side * (wide + .035)], chair: Vec = [.05 + .03 * side, 0, side * (wide + .05)], ground: Vec = [.16 + .05 * side, 0, side * (wide + .02)]
      const at = blend(blend(blend(stand, [x, y, side * wide * .8], walk), chair, seated), ground, low), tip = tilt * walk + .1 * low, out_ = side * (.16 * (1 - walk) + .06 * sit)
      const q = turn(out_, tip), foot = plus(at, spun(q, [0, ankle, 0])), from = out.spot(HIPS, [0, -.02, side * wide]), end = out.limb(LEG[s], SHIN[s], from, foot, [knee, .1 + .7 * low, side * (.14 + .1 * sit)], thigh, shin)
      out.put(FOOT[s], end, q)
    }
    // ---- the arms: first how they hang, then the mood, then whatever there is to do
    const chest = (at: Vec) => out.spot(CHEST, at), ends: Vec[] = []
    for (const s of [0, 1] as const) {
      const side = s ? -1 : 1, z = shoulder[2], hold = s ? b.left : b.right, free = !hold, inner: Vec = [0, 0, -side], ahead: Vec = [1, 0, 0]
      let hand: Hand = { at: [.05 + hx * .8 - .2 * side * swing * walk, hy - .05 + .02 * Math.abs(swing) * walk + breath * .002, side * (z + .05 + apart) + hz], thumb: [1, 0, -side * .15], fingers: ahead, bend: .06, elbow: [-.5, -.8, side * .5] }
      hand = reaching(hand, { at: [hx + .27, d.seat + .25, side * (wide + .02)], thumb: inner, fingers: ahead, bend: .55, elbow: [-.3, -.5, side * .9] }, seated)
      hand = reaching(hand, { at: [hx + .36, .47, side * .07], thumb: [.2, .5, -side], fingers: inner, bend: .6, elbow: [-.1, -.5, side] }, low)
      if (hold === 'lamp') hand = reaching(hand, { at: [hx + .2, mix(tall - .53, hy + .28, sit), side * (z + .07)], thumb: [.5, 0, -side], fingers: ahead, bend: .25, elbow: [-.7, -.7, side * .4] }, 1 - Math.max(sit * .999, d.work))
      if (hold === 'paper') hand = reaching(hand, { at: chest([.3, .1 + breath * .003, side * .1]), thumb: [.4, .75, side * .3], fingers: [.5, .1, -side], bend: .7, elbow: [-.5, -.8, side * .7] }, 1)
      if (hold === 'board') hand = reaching(hand, { at: chest([.27, .1 + breath * .003, side * .15]), thumb: [.3, 1, 0], fingers: [.5, 0, -side], bend: .5, elbow: [-.4, -.8, side * .8] }, 1)
      if (hold === 'tool') hand = reaching(hand, { at: [hx + .2 - .06 * swing * walk, hy + .06, side * (z + .1)], thumb: [.3, .9, 0], fingers: ahead, bend: .4, elbow: [-.8, -.5, side * .4] }, 1 - sit)
      if (free) hand = reaching(hand, { at: chest([.19, -.1, side * .035]), thumb: [.2, .8, -side * .4], fingers: [.4, -.2, -side], bend: .7, elbow: [-.35, -.75, side * .8] }, Math.min(1, worried * .95 + grave * .85) * (1 - walk) * (1 - low))
      // Hands talk too, and those that carry something do it more quietly.
      const greets = b.right === 'lamp' ? s === 1 : s === 0, says = talk * (s ? gl : gr) * (free ? 1 : hold === 'lamp' ? .16 : .3) * (1 - .5 * grave) * (1 - .8 * d.read) * (greets ? 1 - .85 * d.hold : 1), dip = Math.abs(Math.sin(d.said * 3.1 + s)) * .03
      hand = reaching(hand, { at: chest([.3 + go * .06, .06 + gh * .18 - dip, side * (.17 + .13 * go)]), thumb: [.15, .45, side * (.3 + go)], fingers: [1, .25 + gh * .3, side * .15], bend: .75, elbow: [-.4, -.85, side * .7] }, says)
      const round = d.worked * 3.4 + s * 1.2, busy = d.work * (free || hold === 'lamp' || hold === 'tool' ? 1 : .15)
      hand = reaching(hand, { at: [hx + .43 + (s ? 0 : Math.cos(round) * .05), d.high + .05 + (s ? .01 : Math.max(0, Math.sin(round * 1.7)) * .05), side * (s ? .17 : .11 + Math.sin(round) * .05)], thumb: inner, fingers: [1, -.35, -side * .2], bend: .8, elbow: [-.4, -.6, side * .8] }, busy)
      // A letter is held up to the light, a cup is carried level.
      hand = reaching(hand, { at: chest([.33, .15 + breath * .002, side * .1]), thumb: [.55, .8, -side * .1], fingers: [.75, .5, -side * .5], bend: .7, elbow: [-.4, -.9, side * .75] }, hold && hold !== 'lamp' ? 0 : d.read)
      hand = reaching(hand, { at: chest([.31, .0 + .008 * breath, side * (z - .02)]), thumb: [.1, 1, -side * .2], fingers: [1, .05, -side * .35], bend: .9, elbow: [-.55, -.85, side * .4] }, greets ? d.hold * (1 - d.reach) : 0)
      // The hand that is free greets.
      const there = d.wave * (greets ? 1 : 0), sway = Math.sin(d.waved * 8.6)
      hand = reaching(hand, { at: chest([.16, .52, side * (z + .16 + sway * .035)]), thumb: [.1, sway * .3 * -side, -side], fingers: [.12, 1, side * sway * .42], bend: .85, elbow: [-.1, -1, side * .75] }, there)
      hand = reaching(hand, { at: [hx + .5, d.high, side * .08], thumb: [.2, .8, -side * .3], fingers: ahead, bend: .8, elbow: [-.3, -.8, side * .6] }, d.reach * (greets ? 1 : 0))
      hand = reaching(hand, { at: chest([.24, .26, side * .17]), thumb: [.1, .6, -side * .4], fingers: [.35, 1, 0], bend: .8, elbow: [-.2, -.8, side * .9] }, startle * (hold === 'lamp' ? .3 : 1))
      const from = out.spot(CHEST, [shoulder[0], shoulder[1] + breath * .003 + .02 * worried + .035 * startle, side * z]), wrist = out.limb(ARM[s], HAND[s], from, hand.at, hand.elbow, arm, fore)
      const way = spun(out.turned(HAND[s]), [0, -1, 0]); out.put(PALM[s], wrist, aimed(blend(way, unit(hand.fingers), hand.bend), hand.thumb)); ends.push(wrist)
    }
    out.hang(PROP, PALM[0], [0, -.085, 0]); out.hang(OFF, PALM[1], [0, -.085, 0])
    if (b.right === 'lamp') {
      // The lamp hangs upright from the fingers. It waits beside whoever sits down, and on the belt of whoever needs both hands.
      const down = d.sit, grip = out.spot(PALM[0], [.0, -.085, 0]), away = smooth(down * 1.6), floor: Vec = mix(0, 1, low) > .5 ? [hx + .05, .315, .42] : [hx + .28, .315, wide + .32], belt: Vec = [hx + .1, hy + .02, .245]
      const at = blend(blend(grip, belt, smooth(d.work * (1 - d.sit))), floor, away), rock = (1 - away) * (.05 + .22 * walk)
      out.put(PROP, at, turn(0, Math.sin(g * 2 * TAU + .6) * rock * walk + Math.sin(t * 1.3 + 1) * .03 * (1 - away) - .08 * startle, Math.sin(g * TAU + .3) * rock * .7 * walk + Math.sin(t * 1.07) * .025 * (1 - away)))
    }
    extra?.(out, d)
  }
  const rest = new Body(bones), calm = doing(0)
  // Standing for a fitting: legs straight, arms a little away from the body, nothing turned.
  pose(calm, rest)
  rest.put(HIPS, [0, hip, 0]); rest.put(CHEST, [0, hip + waist, 0]); rest.hang(HEAD, CHEST, neck); rest.hang(PACK, CHEST, [-.14, .26, 0])
  for (const s of [0, 1] as const) {
    const side = s ? -1 : 1, from: Vec = [0, hip - .02, side * wide], sh = rest.spot(CHEST, [shoulder[0], shoulder[1], side * shoulder[2]])
    rest.limb(LEG[s], SHIN[s], from, [.002, hip - .02 - thigh - shin + .0025, side * wide], [knee, 0, 0], thigh, shin); rest.put(FOOT[s], [0, hip - .02 - thigh - shin, side * wide])
    const end = rest.limb(ARM[s], HAND[s], sh, plus(sh, [-.004, -(arm + fore) * .97 + .002, side * (arm + fore) * .24]), [-1, 0, 0], arm, fore), way = spun(rest.turned(HAND[s]), [0, -1, 0]); rest.put(PALM[s], end, aimed(way, [1, 0, 0]))
  }
  rest.hang(PROP, PALM[0], [0, -.085, 0]); rest.hang(OFF, PALM[1], [0, -.085, 0])
  return { rest, pose, tall }
}

// ---- faces ----------------------------------------------------------------------------------------
/** A face: the bone it is on and the middle of the head there, where eyes and mouth are, and its colours. Eyes may be drawn, or balls, or one lens. */
export interface Face {
  bone: number; at: Vec
  /** Drawn eyes: how far apart, how high, half their width and height. */
  eyes: readonly [z: number, y: number, rx: number, ry: number]
  /** Height of the mouth and half its width; nothing for whoever has none. */
  mouth?: readonly [y: number, wide: number]
  /** Eyes with a coloured ring and a pupil instead of dark buttons; how thick the brows are; how red the cheeks; how much the eyes glow by themselves. */
  iris?: boolean; brow?: number; blush?: number; glow?: number
  /** Eyeballs: the middle of the right one, and how wide the pupil is. A lens: its middle and how large it is. */
  ball?: readonly [x: number, y: number, z: number, pupil: number]; lens?: readonly [x: number, y: number, z: number, r: number]
  /** The iris, the dark in it, the lines, the cheeks. */
  ink: readonly [number, number, number, number]
  /** Heavier or lighter lids than others have, and brows that are kind by nature. */
  heavy?: number; soft?: number
}
/** Upper lid, lower lid, brow right, brow left, tilt of the brows (worried up, grave down), pupil, smile, width of the mouth, cheeks. */
const LOOKS: readonly (readonly number[])[] = [
  [.1, 0, 0, 0, 0, .56, .3, 1, .35], [.03, .44, .24, .24, .16, .6, .85, 1.15, .9], [.0, 0, .5, .5, 1.1, .46, -.6, .82, .2],
  [.2, .34, .75, -.05, -.1, .55, .72, 1.08, .6], [.27, .06, -.3, -.3, -.42, .5, -.16, .9, 0], [.05, .84, .62, .62, .3, .62, 1, 1.32, 1]]
export const lookOf = (mood: readonly number[]) => LOOKS[0].map((_, k) => LOOKS.reduce((sum, look, m) => sum + look[k] * mood[m], 0))
/** Writes a face down for the graphics card: five rows for the features, two for eyeballs or a lens. */
export function faceOf(f: Face, d: Doing, face: number[], eyes: number[]) {
  const [up, down, right, left, tilt, pupil, smile, wide, warm] = lookOf(d.mood), heavy = f.heavy ?? 0, startle = d.start, open = clamp(d.mouth)
  // Small quick glances, as eyes do.
  const glance = drift(d.now * .7, d.seed + 41), side = clamp(d.yaw * .5 + (Math.abs(glance) > .55 ? glance * .5 : 0) * (1 - d.talk * .6), -1, 1), high = clamp(d.pitch * .8 + drift(d.now * .53, d.seed + 57) * .16, -1, 1)
  face[0] = f.eyes[0]; face[1] = f.eyes[1]; face[2] = f.eyes[2]; face[3] = f.eyes[3] * (1 + .16 * startle)
  face[4] = side; face[5] = high; face[6] = Math.max(clamp(up + heavy - startle * .4), smooth(d.blink)); face[7] = Math.min(down * (1 - startle), 1.25)
  const soft = f.soft ?? 0; face[8] = right + startle * .5 + soft * .5; face[9] = left + startle * .5 + soft * .5; face[10] = tilt + soft; face[11] = pupil * (1 - .2 * startle)
  face[12] = f.mouth?.[0] ?? 0; face[13] = (f.mouth?.[1] ?? 0) * wide * (1 - .3 * startle); face[14] = smile * (1 - startle); face[15] = Math.max(open, startle * .7)
  face[16] = f.ball || f.lens ? 2 : f.iris ? 1 : 0; face[17] = (f.blush ?? 0) * warm; face[18] = f.glow ?? 0; face[19] = f.brow ?? 0
  const at = f.ball ?? f.lens
  if (at) { eyes[0] = at[0]; eyes[1] = at[1]; eyes[2] = at[2]; eyes[3] = at[3] }
  // A lens opens wide when somebody is glad or frightened and narrows when it looks closely.
  eyes[4] = clamp(.34 + d.mood[5] * .16 + d.mood[2] * .1 + d.mood[1] * .06 - d.mood[4] * .12 - d.mood[3] * .03 + startle * .16 + Math.sin(d.said * 9) * .02 * d.talk, .12, .62); eyes[5] = 0; eyes[6] = 0; eyes[7] = 0
}

/** Cloth has four bones of its own, from `first` on: thigh and shin, right and left. They go wherever the legs go, but when somebody sits they lay it flat over his lap. */
export function lap(out: Body, first: number, sit: number, flat = .58) {
  for (const s of [0, 1] as const) [LEG[s], SHIN[s]].forEach((leg, k) => { const b = first + s * 2 + k; out.put(b, [out.p[leg * 3], out.p[leg * 3 + 1], out.p[leg * 3 + 2]], out.turned(leg)); out.size(b, mix(1, flat, sit), 1, mix(1, .95, sit)) })
}
/** What a coat hangs on: the hips and both legs. `soft` is how willingly it follows. */
export const skirt = (thigh: number, soft: number, first: number) => (_x: number, y: number, z: number): readonly [number, number, number, number] | null => {
  const t = smooth(-y / (thigh * .8)) * soft, right = smooth(z / .2 + .5), knee = -y > thigh * 1.02 ? 1 : 0
  return t <= 0 ? null : [first + knee, t * right, first + 2 + knee, t * (1 - right)]
}
/** A sleeve or a trouser leg is cut in one piece on the upper bone, as long as the whole limb, and the lower bone takes over at the joint. */
export const along = (upper: number, lower: number) => (_x: number, y: number): readonly [number, number] | null => { const t = smooth((-y - upper * .72) / (upper * .56)); return t <= 0 ? null : [lower, t] }
