// What is left of those who have fallen. They tumble and come to rest, and the ground takes them in until no more than a rough
// trace of them shows. It turns grey, stays for a while, so that everybody can see where the fighting was, and slowly fades away.
// When there are more than the screen can bear the oldest go first.
import { UNITS } from './units'
import type { UnitKind } from './types'

/** Seconds from the blow until nothing is left of somebody, how many of them it takes until all colour is gone, and how many to fade away at the end. */
export const LIE = { whole: 10, pale: 1.6, fade: 4 }
/** What share of a trace shows above the ground, how high it would lie on top of it for each metre of its length, and how many seconds a soldier and a giant take to sink in. */
export const SINK = { shows: 1 / 3, tall: .5, time: .5, big: 1.1 }
/** The rough shapes, and the parts of models/horde-rush/remains.sculta that make them up. Beside some of the people a blade sticks in the ground. */
export const TRACES = { person: ['person'], armed: ['person', 'blade'], mount: ['mount'], wings: ['wings'], wreck: ['wreck'], giant: ['giant'] } as const
export type Trace = keyof typeof TRACES

/** How a kind of body comes to rest. */
interface Rest {
  /** Radians it leans over to one side. Without it a body falls flat on its back or on its face. */
  roll?: number
  /** Share of its height by which its middle comes down. */
  drop: number
}
const PERSON: Rest = { drop: .34 }, HORSE: Rest = { roll: 1.42, drop: .3 }, WRECK: Rest = { roll: .3, drop: .15 }, WINGS: Rest = { roll: .24, drop: .05 }
const RESTS: Partial<Record<UnitKind, Rest>> = {
  rider: HORSE, knight: HORSE, arcknight: HORSE, ram: WRECK, wagon: WRECK, catapult: WRECK, airship: WRECK,
  bat: WINGS, gargoyle: WINGS, drake: WINGS, eagle: WINGS, griffin: WINGS,
}
const LEFT: Partial<Record<UnitKind, Trace>> = {
  rider: 'mount', knight: 'mount', arcknight: 'mount', bat: 'wings', gargoyle: 'wings', drake: 'wings', eagle: 'wings', griffin: 'wings',
  ram: 'wreck', wagon: 'wreck', catapult: 'wreck', airship: 'wreck', mech: 'wreck', ogre: 'giant', golem: 'giant', titan: 'giant', overlord: 'giant',
}
export const traceOf = (kind: UnitKind): Trace => LEFT[kind] ?? 'person'
/** How long that is, in metres: always less than whoever it was, and the bigger they were the more of them is gone. */
export const lengthOf = (kind: UnitKind) => .72 * Math.max(UNITS[kind].height, UNITS[kind].r * 2.2) ** .6
/** What goes on smoking for a while. */
const SMOKES = new Set<UnitKind>(['ram', 'wagon', 'catapult', 'airship', 'mech', 'golem'])
/** Nothing is left of these. */
const GONE = new Set<UnitKind>(['balloon', 'bomber'])
export const restOf = (kind: UnitKind) => RESTS[kind] ?? PERSON
/** Whoever ends up in a pit lies on one side, or a thicket of spears would stand up out of it. */
const PACKED: Rest = { roll: 1.5, drop: .34 }

/** A pit into which somebody falls: its middle, how far from there bodies come to lie, and how high the ground is in it, below zero while there is room. */
export interface Hollow { x: number; z: number; r: number; floor: number }

export interface Body {
  kind: UnitKind
  kit: number
  rest: Rest
  /** What will be left of it, how long that is, and how it leans. */
  trace: Trace
  long: number
  pitch: number
  roll: number
  x: number
  /** Height above the ground. */
  y: number
  z: number
  vx: number
  vy: number
  vz: number
  /** The way it looks, how far it has fallen over, how fast it does so, and where that ends. */
  a: number
  turn: number
  spin: number
  goal: number
  /** Seconds since it was struck down, and seconds until it is gone. */
  t: number
  life: number
  /** 0 for a clash, 1 for a blast, 2 for fire, 3 for anything else, 4 for a fall into a pit. */
  how: number
  /** How high the ground is on which it comes to rest: below zero for the bottom of a pit. */
  floor: number
  /** Place in the stride and swing of the arms in which it has stiffened. */
  limbs: number
  arms: number
  /** On the ground, at rest, and whether the ground has shaken under it. */
  down: boolean
  still: boolean
  shook: boolean
  /** How far the ground has taken it in, from 0 to 1. Whoever falls into the water goes under, and nothing is left. */
  sunk: number
  wet: boolean
}
/** What a body tells whoever is watching: that a big one has hit the ground, and that somebody has come down, who then says whether there is water. */
export interface Watch { thud?(o: Body): void; drowns?(o: Body): boolean }

/** Every odd quarter of a turn is flat on the back or on the face; a leaning body may lean to either side. */
function lying(turn: number, rest: Rest) {
  if (rest.roll === undefined) return (Math.round(turn / Math.PI - .5) + .5) * Math.PI
  const whole = Math.round(turn / Math.PI / 2) * Math.PI * 2
  return whole + (turn >= whole ? rest.roll : -rest.roll)
}

/** The speed that takes somebody from the edge of a pit to a place of his own in it, up to a few metres away: through the air first, then sliding to a halt. */
function plunge(e: { x: number; y: number; z: number }, pit: Hollow) {
  const turn = Math.random() * Math.PI * 2, far = Math.sqrt(Math.random()) * pit.r, dx = pit.x + Math.cos(turn) * far - e.x, dz = pit.z + Math.sin(turn) * far - e.z
  const time = (1.6 + Math.sqrt(1.6 * 1.6 + 42 * Math.max(0, e.y - pit.floor))) / 21 + 1 / 7, k = Math.min(1, 3 / (Math.hypot(dx, dz) || 1)) / time
  return { vx: dx * k, vz: dz * k }
}

export class Fallen {
  /** From the oldest to the newest. */
  readonly list: Body[] = []
  /** How many may lie about at a time. */
  most = 1400

  /** `vx` and `vz` are what the blow was worth; a body that is `flung` flies through the air first. Whoever falls into a pit lands somewhere in there, on those who fell in before. */
  add(kind: UnitKind, kit: number, e: { x: number; y: number; z: number; a: number; vx: number; vz: number }, how: number, flung: boolean, pit?: Hollow) {
    const def = UNITS[kind], rest = pit ? PACKED : restOf(kind), light = 1 / Math.sqrt(def.mass), rnd = () => Math.random() - .5, side = Math.random() < (rest.roll === undefined ? .36 : .5) ? 1 : -1
    // In the crush of the worst moment nobody would find his place on the ground any more.
    const brief = GONE.has(kind) || this.list.length > this.most * 1.5
    const trace = traceOf(kind), push = flung ? 1.1 + Math.random() * .5 : 0, floor = pit?.floor ?? 0, into = pit && plunge(e, pit)
    this.list.push({
      kind, kit, rest, x: e.x, y: e.y, z: e.z, a: e.a + (flung ? 0 : rnd() * (pit ? 3 : .9)), how, floor, t: 0, limbs: (rest === WINGS ? -.5 : Math.random() * 6), arms: rest === PERSON ? rnd() * 1.1 : 0, down: false, still: false, shook: !def.big, sunk: 0, wet: false,
      trace: trace === 'person' && Math.random() < .28 ? 'armed' : trace, long: lengthOf(kind) * (.88 + Math.random() * .24), pitch: rnd() * .5, roll: rnd() * .5,
      vx: into ? into.vx : flung ? e.vx * push * light + rnd() * 1.5 : -Math.sin(e.a) * 1.4, vz: into ? into.vz : flung ? e.vz * push * light + rnd() * 1.5 : -Math.cos(e.a) * 1.4,
      vy: flung ? (4 + Math.random() * 5) * Math.min(1, light + .2) : def.big ? 0 : 1.6,
      turn: 0, spin: flung ? side * (7 + Math.random() * 9) * light : side * (def.big ? .6 : 2.6), goal: side * (rest.roll ?? Math.PI / 2 - .06),
      life: brief ? .4 : LIE.whole * (.92 + Math.random() * .16),
    })
  }

  step(dt: number, watch: Watch = {}) {
    const { list } = this, over = list.length - this.most
    let n = 0
    for (let i = 0; i < list.length; i++) {
      const o = list[i]
      o.t += dt
      if (i < over && o.life > LIE.fade) o.t = Math.max(o.t, o.life - LIE.fade)
      if (o.t >= o.life) continue
      list[n++] = o
      if (!o.still) this.move(o, dt, watch)
      if (o.wet || (o.down && o.turn === o.goal)) o.sunk = Math.min(1, o.sunk + dt / (UNITS[o.kind].big ? SINK.big : SINK.time))
    }
    list.length = n
  }
  private move(o: Body, dt: number, watch: Watch) {
    const def = UNITS[o.kind], { rest } = o
    o.x += o.vx * dt; o.z += o.vz * dt
    if (!o.down) {
      o.vy -= 21 * dt
      o.y += o.vy * dt
      if (o.y <= o.floor) {
        o.y = o.floor; o.vy = 0
        o.down = true
        // Whoever comes down head over heels ends up on whichever side is nearest.
        if (Math.abs(o.turn) > 1) o.goal = lying(o.turn, rest)
        if (watch.drowns?.(o)) { o.wet = o.shook = o.still = true; o.life = Math.min(o.life, o.t + (def.big ? SINK.big : SINK.time)); return }
        if (def.air && !o.shook) { o.shook = true; watch.thud?.(o) }
      }
      if (Math.abs(o.spin) > 3 || o.y > o.floor + .6) { o.turn += o.spin * dt; return }
    }
    // The slide ends soon, and the fall gathers speed like that of a tree.
    const drag = Math.max(0, 1 - 7 * dt), way = Math.sign(o.goal - o.turn) || 1
    o.vx *= drag; o.vz *= drag
    o.spin = way * (Math.abs(o.spin) + dt * (def.big ? 9 : 26))
    const next = o.turn + o.spin * dt
    if ((o.goal - next) * way > 0) { o.turn = next; return }
    o.turn = o.goal
    if (o.down && !o.shook) { o.shook = true; watch.thud?.(o) }
    o.still = o.down && Math.abs(o.vx) + Math.abs(o.vz) < .05
  }

  /** How far a body has to be lowered so that it lies on the ground, and then goes down into it. */
  static depth(o: Body) {
    const { rest } = o, { height } = UNITS[o.kind], flat = rest.roll === undefined ? Math.abs(Math.sin(o.turn)) : Math.min(1, Math.abs(Math.sin(o.turn) / Math.sin(rest.roll)))
    return height * (rest.drop * flat * Math.max(0, 1 - o.y + o.floor) + .6 * o.sunk)
  }
  /** How far below the ground the lowest point of a trace lies. It comes up while the body goes down, and at the end it sinks away. */
  static bury(o: Body) { return SINK.tall * o.long * (1 - SINK.shows * o.sunk * (1 - .5 * Math.max(0, Fallen.gone(o) - 1))) }
  /** How much of somebody is gone: up to 1 the colours, and from there to 2 the rest. */
  static gone(o: { t: number; life: number }) {
    const left = o.life - o.t, fade = Math.min(LIE.fade, o.life)
    return left < fade ? 2 - left / fade : Math.min(1, Math.max(0, (o.t - .3) / LIE.pale))
  }
  /** Whether something still smokes there. */
  static smokes(o: Body) { return o.down && o.life - o.t > LIE.fade && (SMOKES.has(o.kind) || o.how === 2) }
  /** Leaning over to one side is told from falling flat by a hundred: the shader of the runners has one number for both. */
  static tilt(o: Body) { return o.rest.roll === undefined ? o.turn : 100 + o.turn }
}
