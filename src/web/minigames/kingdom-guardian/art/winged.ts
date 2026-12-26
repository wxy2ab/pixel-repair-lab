// Whatever has wings. They beat from the shoulder, the outer half always a little late, and the body rises and sinks with them.
import type { Vec } from '../../interstellar-defense/art/forge'
import { Pose, plus, track, turn, wave } from '../../interstellar-defense/art/pose'
import { CONTACT as C, STROKES } from '../arms'
import { ARM_L, ARM_R, biped, type Biped, bits, blend, CAPE, CHEST, HAND_L, HAND_R, HEAD, HEM, loop, OFF, once, PROP, type Rig } from './moves'
import { seated } from './steeds'

export const BODY = 0, NECK = 1, SKULL = 2, JAW = 3, WING = [4, 6] as const, TIP = [5, 7] as const, TAIL = 8, END = 9, FORE = [10, 11] as const, HIND = [12, 13] as const
/** The bones of whoever sits on it begin here. */
export const SADDLE = 14
export interface Flyer {
  /** Height of the middle of the body, and how it leans while it flies: 0 is level, less is nose down. */
  high: number; lean?: number
  neck: Vec; skull: Vec; jaw: Vec
  /** How the neck goes up from the body, and the head down from it. */
  bow?: number
  shoulder: Vec; wing: number; sweep?: number
  tail: Vec; end: Vec
  fore: Vec; hind: Vec
  /** Legs trail behind by this much while it flies. */
  trail?: number
  /** Beats in a second, how far up and down the wings go, how much the body bobs, and whether it glides now and then. */
  beat: number; up: number; down: number; bob: number; glides?: boolean
  flat: number
  seat?: Vec; girth?: number
}
interface Flight { x: number; y: number; pitch: number; roll: number; neck: number; head: number; look: number; jaw: number; wing: number; tip: number; sweep: number; twist: number; tail: number; side: number; fore: number; hind: number; ground: number }

export function winged(W: Flyer, build?: Biped): Rig {
  const man = build && biped(build), many = man ? SADDLE + 17 : SADDLE, { lean = 0, bow = 0, trail = -.7, sweep = 0 } = W
  const calm = (): Flight => ({ x: 0, y: 0, pitch: 0, roll: 0, neck: 0, head: 0, look: 0, jaw: 0, wing: .1, tip: .05, sweep: 0, twist: 0, tail: 0, side: 0, fore: trail, hind: trail, ground: 0 })
  /** One beat: down with all force, up again with the tips hanging. */
  const beating = (t: number, k = 1): Flight => {
    const a = t * Math.PI * 2 + Math.sin(t * Math.PI * 2) * .3, up = Math.cos(a), lag = Math.sin(a)
    return { ...calm(), y: -W.bob * up * k, pitch: lag * .05 * k, neck: -lag * .06 * k, wing: blend(.1, (W.up - W.down) / 2 + (W.up + W.down) / 2 * up, k), tip: blend(.05, .5 * lag - .1, k), twist: -.2 * lag * k, sweep: .12 * (1 - up) * k, tail: lag * .12 * k, side: wave(t, .2) * .1, fore: trail + lag * .06, hind: trail + lag * .08 }
  }
  const flying = (t: number): Flight => {
    if (!W.glides) return beating(t)
    // Three strong beats, then it lets itself be carried for a while.
    const p = t * 5, glide = Math.max(0, Math.min(1, (p - 3) * 3)) * Math.max(0, Math.min(1, (5 - p) * 3)), f = beating(p % 1, 1 - glide); f.roll = Math.sin(t * Math.PI * 2) * .08 + glide * .1; return f
  }
  const pose = (f: Flight, rider?: Pose): Pose => {
    const p = new Pose(many), pitch = (f.ground ? 0 : lean) + f.pitch
    p.put(BODY, [f.x, (f.ground ? W.flat : W.high) + f.y, 0], turn(0, pitch, f.roll))
    p.hang(NECK, BODY, W.neck, turn(f.look * .5, bow + f.neck - pitch * .5)); p.hang(SKULL, NECK, W.skull, turn(f.look * .5, f.head - bow - f.neck * .6 - pitch * .5, -f.roll * .6)); p.hang(JAW, SKULL, W.jaw, turn(0, -f.jaw))
    for (const s of [0, 1] as const) { const z = s ? -1 : 1; p.hang(WING[s], BODY, [W.shoulder[0], W.shoulder[1], W.shoulder[2] * z], turn((sweep + f.sweep) * z, f.twist, -f.wing * z)); p.hang(TIP[s], WING[s], [0, 0, W.wing * z], turn((sweep * .6 + f.sweep * 1.4) * z, 0, -f.tip * z)) }
    p.hang(TAIL, BODY, W.tail, turn(f.side, -f.tail)); p.hang(END, TAIL, W.end, turn(f.side * 1.3, -f.tail * 1.4))
    for (const [pair, at, k] of [[FORE, W.fore, f.fore], [HIND, W.hind, f.hind]] as const) for (const s of [0, 1] as const) p.hang(pair[s], BODY, [at[0], at[1], at[2] * (s ? -1 : 1)], turn(0, k + (s ? .06 : -.06)))
    if (rider && W.seat) { const sq = turn(0, pitch * .6 - .05, f.roll * .6), base = plus(p.spot(BODY, W.seat), [rider.p[0] * .3, 0, rider.p[2] * .3]); seated(p, SADDLE, rider, base, sq, build!, z => p.spot(BODY, [W.seat![0] + .08, W.seat![1] - .38, W.girth! * z])) }
    return p
  }
  const of = (name: 'idle' | 'ready' | 'charge' | 'reel' | 'thrust' | 'fly') => (t: number) => man?.clips[name]!.at(t), frames = W.glides ? 60 : 18
  /** Claws and beak come forward, or it opens its mouth for a long breath. */
  const striking = (t: number): Flight => { const [fore, hind, neck, head, jaw, pitch] = track(t, [[0, [trail, trail, 0, 0, 0, 0]], [C * .6, [trail - .3, trail + .3, .36, .1, .15, .1]], [C, [1.35, 1.2, -.42, .2, .6, -.12], 'i'], [C + .2, [.9, .7, -.3, .1, .05, -.1], 'o'], [1, [trail, trail, 0, 0, 0, 0]]]); return { ...beating(t * 2 % 1), fore, hind, neck, head, jaw, pitch } }
  const breathing = (t: number): Flight => { const [neck, head, jaw, look] = track(t, [[0, [0, 0, 0, 0]], [C * .8, [.55, .25, .1, -.2]], [C, [-.42, .1, .95, -.12], 'i'], [.82, [-.4, .1, .9, .24]], [1, [0, 0, 0, 0]]]); return { ...beating(t * 2 % 1), neck, head, jaw, look } }
  const clips: Rig['clips'] = {
    idle: loop(frames, t => pose(flying(t), of('idle')(t))), ready: loop(18, t => pose(beating(t, 1.1), of('ready')(t))), charge: loop(18, t => pose({ ...beating(t, 1.15), pitch: -.16 }, of('charge')(t))),
    reel: once(14, t => { const [k] = track(t, [[0, [0]], [.25, [1], 'o'], [1, [0]]]), f = beating(t * 1.5 % 1); f.pitch += .5 * k; f.roll = .3 * k; f.wing += .4 * k; f.jaw = .5 * k; f.neck += .3 * k; return pose(f, of('reel')(t)) }),
    // Falling: the air holds the wings up, and nothing holds the rest.
    fly: loop(12, t => pose({ ...calm(), ground: 1, wing: 1.05 + wave(t) * .16, tip: .3 + wave(t, .2) * .3, sweep: .5, neck: .3 + wave(t, .3) * .2, look: wave(t, .1) * .4, jaw: .4, tail: .5, side: wave(t) * .3, fore: .4 + wave(t, .4) * .5, hind: -.2 + wave(t) * .5 }, of('fly')(t))),
    limp: once(1, () => pose({ ...calm(), ground: 1, wing: -.12, tip: .06, sweep: .35, neck: -.45, look: .5, jaw: .2, tail: -.15, side: .3, fore: 1.2, hind: -1.2, roll: .12 }, of('fly')(0))),
  }
  clips.prone = clips.limp
  const claw = once(20, t => pose(striking(t), of('thrust')(t))), breath = once(24, t => pose(breathing(t), of('ready')(t)))
  for (const name of STROKES) clips[name] = name === 'shot' ? breath : claw
  return { bones: many, upper: bits(NECK, SKULL, JAW, ...FORE, ...HIND, ...man ? [CHEST, HEAD, ARM_R, HAND_R, ARM_L, HAND_L, PROP, OFF, CAPE, HEM].map(b => SADDLE + b) : []), waist: [0, 0, 0], walk: 1, run: 1, size: 1, middle: W.flat, flat: W.flat, falls: 'belly', ...man && { arms: SADDLE + PROP }, beat: [W.beat / (W.glides ? 5 : 1), W.beat * 1.15], clips }
}
