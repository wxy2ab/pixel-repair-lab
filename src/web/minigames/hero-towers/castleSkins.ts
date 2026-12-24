import * as THREE from 'three'
import { CASTLE_FIT } from './castleRig'
import type { Shapes } from './models'
import type { CastleStyle } from './types'
import type { BattleVfx } from './vfx'

/** What the storeys bought in battle are built of. */
export interface Masonry { gold: string; brass: string; steel: string; stone: string; roof: string; light: string; shadow: string; banner: string }
export const MASONRY: Masonry = {
  gold: '#ffcb52', brass: '#bc6c27', steel: '#536488', stone: '#e4d8c0', roof: '#2254ae', light: '#51d9ff', shadow: '#172339', banner: '#d9313e',
}

/** Asks whether a round spot of ground beside the castle, in its own coordinates, is free of roads and tower pads. */
export type Free = (x: number, z: number, r: number) => boolean
type Kit = { solid: Bake; light: Bake; see: Bake; free: Free; style: CastleStyle }
interface Look {
  works: Masonry
  /** The sculpted colours of the four keeps and what this look makes of them. */
  dye: Record<number, string>
  /** Motes that drift off the roofs. */
  glint: [string, string]
  dress(kit: Kit): void
}

/** Collects small painted solids into one mesh. */
class Bake {
  private xyz: number[] = []
  private rgb: number[] = []
  add(geo: THREE.BufferGeometry, paint: string, x = 0, y = 0, z = 0, power = 1) {
    const flat = geo.index ? geo.toNonIndexed() : geo
    const pos = flat.getAttribute('position'), c = new THREE.Color(paint).multiplyScalar(power)
    for (let i = 0; i < pos.count; i++) {
      this.xyz.push(pos.getX(i) + x, pos.getY(i) + y, pos.getZ(i) + z)
      this.rgb.push(c.r, c.g, c.b)
    }
    if (flat !== geo) flat.dispose()
    geo.dispose()
  }
  mesh(material: THREE.Material) {
    if (!this.xyz.length) return null
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.xyz, 3))
    geo.setAttribute('color', new THREE.Float32BufferAttribute(this.rgb, 3))
    geo.computeVertexNormals()
    return new THREE.Mesh(geo, material)
  }
}
const drum = (r: number, top: number, h: number, sides = 8) => new THREE.CylinderGeometry(top, r, h, sides, 1).translate(0, h / 2, 0)
const gem = (r: number, tall = 1.5) => new THREE.OctahedronGeometry(r).scale(1, tall, 1)
const ball = (r: number) => new THREE.IcosahedronGeometry(r, 1)

/** The spots beside the gate and at the back corners, nearest the gate first. */
function corners({ style, free }: Kit, r: number) {
  const { front: [fx, fz], rear: [rx, rz], radius } = CASTLE_FIT[style]
  const out: { side: number; x: number; z: number; front: boolean }[] = []
  for (const side of [-1, 1]) {
    // Beside the road, however broad the thing is.
    const front = [[Math.max(fx + .5, 1.4 + r), fz + 1.2], [fx + 1.1, fz + .8], [radius + .75, .1]].find(([x, z]) => free(side * x, z, r))
    if (front) out.push({ side, x: side * front[0], z: front[1], front: true })
    const back = [[rx + .75, rz - .75], [radius + .6, rz]].find(([x, z]) => free(side * x, z, r))
    if (back) out.push({ side, x: side * back[0], z: back[1], front: false })
  }
  return out
}

/** A cord hanging between two points, with something on it at even steps. */
function garland(from: THREE.Vector3, to: THREE.Vector3, sag: number, n: number, bake: Bake, cord: string, put: (at: THREE.Vector3, i: number) => void) {
  const at = (k: number) => from.clone().lerp(to, k).setY(THREE.MathUtils.lerp(from.y, to.y, k) - Math.sin(k * Math.PI) * sag)
  for (let i = 0; i < 8; i++) {
    const a = at(i / 8), b = at((i + 1) / 8), d = b.clone().sub(a)
    const rope = new THREE.BoxGeometry(.045, .045, d.length() + .02)
    rope.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), d.normalize()))
    const mid = a.add(b).multiplyScalar(.5)
    bake.add(rope, cord, mid.x, mid.y, mid.z)
  }
  for (let i = 0; i < n; i++) put(at((i + .5) / n), i)
}

const LOOKS: Look[] = [
  // More gold than sense: gilded roofs, crimson banners and a heap of treasure left lying at the gate.
  {
    works: { gold: '#d8362f', brass: '#a8481f', steel: '#a8741f', stone: '#fbeccb', roof: '#ffb81f', light: '#fff0a0', shadow: '#4a2113', banner: '#c4242f' },
    dye: {
      0x386bc7: '#ffb926', 0x29458c: '#e08c12', 0x4d5773: '#c9781a', 0xffc74d: '#d23a2e', 0xb83d33: '#c4242f',
      0xa8a8ad: '#f2e2bd', 0x80828c: '#d3b985', 0x5c5e6b: '#97764b', 0xb8b3a8: '#f3e2ba', 0xdbd6cc: '#fff3d3',
      0x737a8c: '#b57d22', 0x383b42: '#6a431a', 0x5c3b24: '#7a2f1c', 0x8c5c33: '#a5492a',
    },
    glint: ['#fffbd8', '#ffc22e'],
    dress(kit) {
      for (const { x, z, side, front } of corners(kit, 1.12)) {
        const s = front ? 1 : .78
        kit.solid.add(drum(.86 * s, .34 * s, .42 * s, 9), '#f7a81c', x, 0, z)
        kit.solid.add(drum(.5 * s, .1 * s, .34 * s, 7), '#ffc738', x, .38 * s, z)
        // Coins lie flat, lean and stand on edge all over the heap.
        for (let i = 0; i < 26; i++) {
          const a = i * 2.4 + side, d = Math.sqrt((i + .5) / 26), r = d * 1.02 * s
          const coin = new THREE.CylinderGeometry(.13, .13, .045, 9).rotateX(((i * 7) % 5 - 2) * .3).rotateZ(((i * 3) % 5 - 2) * .3)
          kit.solid.add(coin, i % 3 ? '#ffd24a' : '#ffe98f', x + Math.cos(a) * r, .06 + (1 - d) * .82 * s, z + Math.sin(a) * r)
        }
        for (let i = 0; i < 3; i++) kit.solid.add(new THREE.CylinderGeometry(.11, .19, .2, 4).rotateY(.785).scale(1.7, 1, 1).rotateY(i * 1.1 + side), '#ffdb63',
          x + Math.cos(i * 2.1 + .6) * .56 * s, .42 * s, z + Math.sin(i * 2.1 + .6) * .56 * s)
        kit.light.add(gem(.17 * s, 1.15), side > 0 ? '#ff4b5a' : '#4fe0a0', x + .22 * side, .78 * s, z + .16)
        if (front) kit.light.add(gem(.13, 1.15), '#7ac8ff', x - .3 * side, .6, z + .34)
      }
    },
  },
  // Green glazed tiles over white marble, jade pillars that shine at night and red lanterns strung to the gate.
  {
    works: { gold: '#ffd35c', brass: '#c4392a', steel: '#2f8f7c', stone: '#fbfff9', roof: '#0c9b78', light: '#9dffe2', shadow: '#0d3b39', banner: '#d63b2c' },
    dye: {
      0x386bc7: '#0ea47e', 0x29458c: '#0a7263', 0x4d5773: '#12806d', 0xffc74d: '#ffd35c', 0xb83d33: '#d63b2c',
      0xa8a8ad: '#f4f8f1', 0x80828c: '#cfdcd4', 0x5c5e6b: '#8aa59b', 0xb8b3a8: '#e6f0e8', 0xdbd6cc: '#fdfffb',
      0x737a8c: '#d9a63f', 0x383b42: '#7a5a22', 0x5c3b24: '#a52f20', 0x8c5c33: '#c4472f',
    },
    glint: ['#f2fffa', '#4fe6bd'],
    dress(kit) {
      const { front: [fx, fz, fy] } = CASTLE_FIT[kit.style]
      for (const { x, z, side, front } of corners(kit, .5)) {
        const h = front ? 1.75 : 1.35
        kit.solid.add(drum(.46, .4, .18), '#fbfff9', x, 0, z)
        kit.solid.add(drum(.25, .2, h), '#12a886', x, .18, z)
        for (const k of [.12, .55, .96]) kit.solid.add(drum(.285, .285, .09), '#ffd35c', x, .18 + h * k, z)
        kit.solid.add(drum(.2, .4, .16), '#fbfff9', x, .18 + h, z)
        // A pearl on every pillar.
        kit.light.add(ball(.25), '#a9ffe6', x, h + .58, z, 1.1)
        if (!front) continue
        garland(new THREE.Vector3(side * fx, fy - .15, fz + .5), new THREE.Vector3(x, h + .42, z), .3, 4, kit.solid, '#7c4a22', (at, i) => {
          kit.light.add(ball(.17).scale(1, .86, 1), i % 2 ? '#ff6a3c' : '#ff4a35', at.x, at.y - .22, at.z, 1.12)
          kit.solid.add(drum(.09, .09, .05, 6), '#ffd35c', at.x, at.y - .1, at.z)
          kit.solid.add(drum(.02, .05, .17, 4), '#ffd35c', at.x, at.y - .53, at.z)
        })
      }
    },
  },
  // Straight out of a picture book: sugar-pink roofs, a rainbow over the towers, balloons and a ring of flowers.
  {
    works: { gold: '#ffe08a', brass: '#ffc2dd', steel: '#a78bea', stone: '#fff6fa', roof: '#ff7db6', light: '#a9f0ff', shadow: '#7a4aa8', banner: '#8fdcff' },
    dye: {
      0x386bc7: '#ff83ba', 0x29458c: '#a884ee', 0x4d5773: '#b995f2', 0xffc74d: '#ffe08a', 0xb83d33: '#6ccdf7',
      0xa8a8ad: '#fff3f7', 0x80828c: '#f2cfe2', 0x5c5e6b: '#c79fd2', 0xb8b3a8: '#fbe4f0', 0xdbd6cc: '#ffffff',
      0x737a8c: '#9ad8fb', 0x383b42: '#7f8fe0', 0x5c3b24: '#a45fc4', 0x8c5c33: '#c98be0',
    },
    glint: ['#ffffff', '#ffa6d4'],
    dress(kit) {
      const { hall: [hz, hy], radius } = CASTLE_FIT[kit.style]
      // The rainbow stands behind the hall, clear of the highest crown.
      const wide = radius + .9, high = hy + 2.4, z = hz - .9
      ;['#ff6f91', '#ffb45e', '#ffee7d', '#8be88b', '#77c9ff', '#bd9bff'].forEach((paint, i) => {
        const bow = new THREE.TorusGeometry(1, .5, 4, 30, Math.PI)
        // Its section is squeezed flat, so the bands lie next to each other.
        const pos = bow.getAttribute('position')
        for (let v = 0; v < pos.count; v++) {
          const x = pos.getX(v), y = pos.getY(v), a = Math.atan2(y, x), d = Math.hypot(x, y) - 1
          pos.setXYZ(v, Math.cos(a) * (wide - i * .17 + d * .17), Math.sin(a) * (high - i * .17 + d * .17), pos.getZ(v) * .16)
        }
        kit.see.add(bow, paint, 0, .5, z)
      })
      for (const side of [-1, 1]) [[0, 0, .62], [.55, -.08, .46], [-.5, -.1, .44], [.12, .1, .5]].forEach(([dx, dy, r], i) =>
        kit.solid.add(ball(r).scale(1, .72, .9), '#ffffff', side * (wide - .25) + dx, .82 + dy + (i === 3 ? .3 : 0), z + (i - 1.5) * .12))
      for (const { x, z, side, front } of corners(kit, .4)) {
        if (!front) continue
        // Sticks of candy, each with a bunch of balloons.
        for (let i = 0; i < 6; i++) kit.solid.add(drum(.12, .12, .28), i % 2 ? '#ff6fa8' : '#ffffff', x, i * .28, z)
        ;[['#ff6f9f', 0, .95, 0], ['#7fd3ff', .42, .6, .12], ['#ffe06a', -.4, .56, .1], ['#b58cff', .06, .5, -.38]].forEach(([paint, dx, dy, dz]) => {
          const bx = x + side * Number(dx), by = 1.62 + Number(dy), bz = z + Number(dz)
          kit.solid.add(ball(.31).scale(1, 1.2, 1), String(paint), bx, by + .3, bz)
          const string = new THREE.Vector3(bx - x, by - 1.62, bz - z)
          const cord = new THREE.BoxGeometry(.025, string.length(), .025)
          cord.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), string.clone().normalize()))
          kit.solid.add(cord, '#fff6e0', x + string.x / 2, 1.62 + string.y / 2, z + string.z / 2)
        })
      }
      const petals = ['#ff8fc0', '#ffffff', '#ffd76a', '#b79bff', '#ff6f91']
      for (let i = 0; i < 40; i++) {
        const a = i / 40 * Math.PI * 2, r = radius + .28 + (i % 3) * .2, x = Math.sin(a) * r, fz = Math.cos(a) * r
        // The gate stays open, and nothing grows in a road.
        if (fz > 0 && Math.abs(x) < 1.7 || !kit.free(x, fz, .2)) continue
        kit.solid.add(new THREE.ConeGeometry(.15, .2, 5).translate(0, .1, 0), '#58b867', x, 0, fz)
        kit.solid.add(gem(.16, .5), petals[i % 5], x, .24, fz)
        kit.solid.add(gem(.065, 1), i % 5 === 2 ? '#ff8b3d' : '#ffe06a', x, .32, fz)
      }
    },
  },
]

export const castleLook = (variant: number) => LOOKS[variant]
const KEEPS = ['castle', 'citadel', 'palace', 'greatgate', 'walltower']
/** Paints the keeps, the towers on the great wall and the two flags by the gate. The kingdom's other flags stay blue. */
export function dressCastle(source: Shapes, dressed: Shapes, variant: number) {
  const { dye } = LOOKS[variant]
  const paint = (model: string, as = model) => {
    const old = source[model]
    if (old) dressed[as] = Object.fromEntries(Object.entries(old).map(([joint, parts]) => [joint, joint === 'trim' ? parts :
      parts.map(part => part.glow || !dye[part.color] ? part : { ...part, color: new THREE.Color(dye[part.color]).getHex() })]))
  }
  for (const model of KEEPS) paint(model)
  paint('flag', 'castleflag')
}

/** The pieces that stand around a dressed castle, and the motes that drift off its roofs. */
export class CastleDress {
  private look: Look
  private due = 0
  private see = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: .74, depthWrite: false, side: THREE.DoubleSide })
  constructor(private keep: THREE.Group, private style: CastleStyle, variant: number, solid: THREE.Material, glow: THREE.Material, free: Free = () => true) {
    this.look = LOOKS[variant]
    const kit: Kit = { solid: new Bake(), light: new Bake(), see: new Bake(), free, style }
    this.look.dress(kit)
    const stone = kit.solid.mesh(solid), light = kit.light.mesh(glow), clear = kit.see.mesh(this.see)
    if (stone) { stone.castShadow = true; keep.add(stone) }
    if (light) keep.add(light)
    if (clear) keep.add(clear); else this.see.dispose()
  }
  update(dt: number, vfx: BattleVfx, level: number) {
    if (vfx.reduced || (this.due -= dt) > 0) return
    this.due = .22 + Math.random() * .3
    const { radius, hall } = CASTLE_FIT[this.style], [white, tint] = this.look.glint
    const a = Math.random() * Math.PI * 2, d = radius * Math.sqrt(Math.random()) * .95
    const { x, z } = this.keep.position, y = hall[1] * (.45 + Math.random() * .7) + (level - 1) * .5
    if (Math.random() < .4) vfx.glow(x + Math.cos(a) * d, y, z + Math.sin(a) * d, .55, tint, .3)
    vfx.play('mote', { position: [x + Math.cos(a) * d, y, z + Math.sin(a) * d], direction: [0, 1, 0], spread: .7, count: 1,
      speed: [.2, .7], size: [.1, .2], lifetime: [.9, 1.7], colorStart: [white, tint], colorEnd: tint })
  }
}
