// What a tower does while nothing happens, and how it throws itself into an attack. Each model has an idle joint (a lookout
// waving a flag, a spinning cog, a nodding horse) and a head; on top of those come puffs of smoke, sparks and glimmers.
import * as THREE from 'three'
import type { Effects } from './fx'
import type { TowerKind } from './types'

type Axis = 'x' | 'y' | 'z'
interface IdleMotion {
  at: [number, number, number]
  motion: 'spin' | 'swing' | 'bob'
  axis: Axis
  /** Radians a second for spins, phase speed for swings and bobs. */
  speed: number
  amp?: number
  /** How much faster it goes in the moment of an attack. */
  burst: number
}
/** Mounts and turns in scene axes; the models give them as (x, y, z) with z up, so theirs reads (x, z, -y) here. */
const IDLE: Partial<Record<TowerKind, IdleMotion>> = {
  archer: { at: [.34, 2.3, .82], motion: 'swing', axis: 'y', speed: 1.6, amp: .5, burst: 4 },
  barracks: { at: [.675, 1.1, .275], motion: 'spin', axis: 'y', speed: 1.4, burst: 9 },
  mage: { at: [0, 1.3, 0], motion: 'spin', axis: 'y', speed: .7, burst: 8 },
  cannon: { at: [.27, 1.34, .855], motion: 'swing', axis: 'z', speed: 2.2, amp: -.28, burst: 4 },
  binding: { at: [.705, 1.5, 0], motion: 'swing', axis: 'z', speed: 1.8, amp: -.36, burst: 5 },
  bomb: { at: [-.7, 1.2, 0], motion: 'spin', axis: 'y', speed: .9, burst: 9 },
  quake: { at: [.52, 1.99, .32], motion: 'spin', axis: 'z', speed: -1.5, burst: 7 },
  fire: { at: [-.27, 1.89, .78], motion: 'swing', axis: 'z', speed: 2, amp: -.32, burst: 3 },
  lightning: { at: [0, .95, .76], motion: 'spin', axis: 'y', speed: 3, burst: 6 },
  necro: { at: [.75, 1.38, .4], motion: 'bob', axis: 'y', speed: 2, amp: .1, burst: 5 },
  cavalry: { at: [.39, .6, .5], motion: 'swing', axis: 'z', speed: 1.8, amp: -.2, burst: 4 },
  ballista: { at: [0, 1.02, .8], motion: 'spin', axis: 'z', speed: -.8, burst: 12 },
  elves: { at: [.515, 1.4, .54], motion: 'swing', axis: 'x', speed: 2.2, amp: .26, burst: 3 },
  elemental: { at: [0, 1, 0], motion: 'spin', axis: 'y', speed: .6, burst: 9 },
  rocket: { at: [-.555, 1.73, .555], motion: 'spin', axis: 'y', speed: 1.3, burst: 5 },
  balloon: { at: [.52, 1.58, .65], motion: 'spin', axis: 'z', speed: -2.2, burst: 4 },
}
/** How the whole tower takes a shot: how far it leans back from its target, and how much it squats. */
const RECOIL: Partial<Record<TowerKind, [lean: number, squat: number, time: number]>> = {
  archer: [.012, .015, .16], cannon: [.085, .07, .34], bomb: [.06, .1, .38], ballista: [.07, .04, .32], rocket: [.05, .06, .4], fire: [-.03, .02, .2],
  mage: [0, -.05, .3], lightning: [0, -.06, .28], elemental: [0, -.05, .3], binding: [0, .05, .35], quake: [0, .14, .45], watchtower: [.02, .02, .2],
  sentinel: [0, -.05, .3], barracks: [0, .06, .4], cavalry: [0, .06, .4], necro: [0, .07, .45], elves: [0, .05, .4], balloon: [0, .09, .45],
  ratnest: [0, .09, .35], outriders: [0, .07, .4],
}

export class TowerLife {
  private idle: THREE.Group | null = null
  private motion: IdleMotion | null = null
  private phase: number
  private rush = 0
  private wander: number
  private restT = 0
  private smoke = Math.random()

  constructor(private kind: TowerKind, joint: THREE.Group | null, group: THREE.Group, private seed: number) {
    this.phase = seed * 1.7
    this.wander = seed
    const motion = IDLE[kind]
    if (joint && motion) {
      this.idle = joint
      this.motion = motion
      joint.position.set(...motion.at)
      group.add(joint)
    }
  }

  /** The tower just fired or sent someone out. */
  strike() { this.rush = 1 }

  /** Moves the idle part. off stops it: a frozen or silenced tower stands still. */
  update(dt: number, off: boolean) {
    this.rush = Math.max(0, this.rush - dt * 1.7)
    const m = this.motion, part = this.idle
    if (!m || !part || off) return
    this.phase += dt * m.speed * (1 + this.rush * this.rush * m.burst)
    if (m.motion === 'spin') part.rotation[m.axis] = this.phase
    else if (m.motion === 'swing') part.rotation[m.axis] = Math.sin(this.phase) * (m.amp ?? .2)
    else {
      part.position.y = m.at[1] + Math.sin(this.phase) * (m.amp ?? .1) + this.rush * .25
      part.rotation.y = this.rush > 0 ? this.rush * this.rush * Math.PI * 2 : Math.sin(this.phase * .37) * .5
    }
  }

  /** Where the head looks when there is nothing to aim at: a slow sweep around where it last fired. */
  scan(dt: number, aim: number, busy: boolean) {
    if (busy) { this.restT = 0; return aim }
    this.restT += dt
    this.wander += dt * .55
    return aim + Math.sin(this.wander) * .75 * Math.min(1, Math.max(0, this.restT - 1.2) / 1.5)
  }

  /** Recoil of the whole tower since its last shot: [lean, squat]. */
  recoil(fireAnim: number): [number, number] {
    const r = RECOIL[this.kind]
    if (!r || fireAnim >= r[2]) return NONE
    // Thrown back at once, then settling with one small overshoot.
    const k = fireAnim / r[2], back = Math.exp(-k * 3.2) * Math.cos(k * 5.2)
    _recoil[0] = r[0] * back
    _recoil[1] = r[1] * back
    return _recoil
  }

  /** Smoke, sparks and glimmers of a tower at rest; more of them as it grows. */
  breathe(dt: number, fx: Effects, x: number, z: number, top: number, level: number, color: string) {
    this.smoke -= dt * (.6 + level * .16 + this.rush)
    if (this.smoke > 0) return
    const r = (s: number) => (Math.random() - .5) * s
    this.smoke = 1
    switch (this.kind) {
      case 'fire':
        this.smoke = .22
        fx.particle({ x: x + r(.5), y: top + .1, z: z + r(.5), vx: r(.3), vy: 1.3, vz: r(.3), life: .8, size: .2, endSize: .02, color: Math.random() < .6 ? '#ff9a2f' : '#ffd24a', gravity: -.4 })
        break
      case 'mage': case 'sentinel': {
        this.smoke = .35
        const a = Math.random() * 6.28
        fx.particle({ x: x + Math.cos(a) * .8, y: top - .5, z: z + Math.sin(a) * .8, vx: -Math.cos(a) * .7, vy: .7, vz: -Math.sin(a) * .7, life: .8, size: .15, endSize: .02, color, gravity: 0 })
        break
      }
      case 'elemental': {
        this.smoke = .3
        const a = Math.random() * 6.28, tone = ['#ff8a3a', '#9fe4ff', '#d8f06a', '#c39bff'][Math.floor(Math.random() * 4)]
        fx.particle({ x: x + Math.cos(a) * .7, y: 1.2, z: z + Math.sin(a) * .7, vx: -Math.sin(a) * .8, vy: .9, vz: Math.cos(a) * .8, life: .8, size: .17, endSize: .02, color: tone, gravity: 0 })
        break
      }
      case 'lightning':
        // A stray spark jumps from the coil to the rim.
        this.smoke = 1.1
        fx.bolt([{ x, y: top, z }, { x: x + r(1.3), y: top - .5 - Math.random() * .5, z: z + r(1.3) }], '#8fd0ff', .34, .16, .7)
        break
      case 'necro':
        this.smoke = .4
        fx.particle({ x: x + r(1.2), y: .5, z: z + r(1.2), vy: .8, life: 1.1, size: .24, endSize: .04, color: '#9dff7a', gravity: -.2, alpha: .8 })
        break
      case 'binding':
        this.smoke = .7
        fx.particle({ x: x + r(1), y: 1 + Math.random(), z: z + r(1), vy: .35, life: 1, size: .15, endSize: .03, color, gravity: 0 })
        break
      case 'quake':
        this.smoke = .9
        fx.particle({ x: x + r(.9), y: .6, z: z + r(.9), vy: .8, life: .7, size: .16, endSize: .02, color: '#ff9a4a', gravity: 1 })
        break
      case 'elves':
        this.smoke = 1.2
        fx.particle({ x: x + r(1.2), y: 2.2, z: z + r(1.2), vx: r(.5), vy: -.5, vz: r(.5), life: 1.8, size: .15, endSize: .1, color: Math.random() < .5 ? '#9be27a' : '#ffe9a0', gravity: 0, drag: .3 }, false)
        break
      case 'rocket': case 'bomb': case 'cannon': case 'balloon': case 'barracks': case 'cavalry': case 'outriders': case 'ratnest': case 'ballista':
        // A stove pipe, a forge or a campfire: a small puff now and then.
        this.smoke = this.rush > .2 ? .25 : 1.5
        fx.particle({ x: x - .3 + r(.2), y: Math.max(1.4, top), z: z - .25 + r(.2), vx: .16, vy: .6, life: 1.5, size: .22, endSize: .65, color: this.kind === 'ratnest' ? '#8f8a7a' : '#c9c6c0', alpha: .38, gravity: -.15 }, false)
        break
    }
  }
}
const NONE: [number, number] = [0, 0]
const _recoil: [number, number] = [0, 0]
