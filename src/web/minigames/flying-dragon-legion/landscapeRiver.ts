import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { Plane } from '@babylonjs/core/Maths/math.plane'
import { MirrorTexture } from '@babylonjs/core/Materials/Textures/mirrorTexture'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { StageContext } from './stage'
import { H, W } from './maps'
import { Batch, dice, mix, shade, smooth, TAU, type Vec } from './landscapeMesh'
import { deck, waterline, type Relief } from './landscapeRelief'

export function crossing(b: Batch, terrain: Relief) {
  const random = dice(428)
  for (const [index, bridge] of terrain.crossings.entries()) {
    const { at: [x, z], length, width } = bridge
    const timber = terrain.theme === 'marsh' || (terrain.theme === 'forest' && index % 2)
    const stone = terrain.theme === 'lava' ? 0x7f626c : 0xc5b89c
    const material = timber ? 0xa3623c : stone, trim = timber ? 0x643c32 : 0x716975
    const count = Math.round(length * (timber ? 3.8 : 1.65)), step = length * 2 / count
    const height = (cx: number) => deck(cx / 2, x, length)
    for (let i = 0; i < count; i++) {
      const cx = x * 2 - length + i * step
      const a = height(cx), d = height(cx + step)
      const n = timber ? 1 : 5
      const bottom = timber ? .37 : 1.03
      const z0 = z * 2 - width - .56, z1 = z * 2 + width + .56
      for (let j = 0; j < n; j++) {
        const zA = z0 + (z1 - z0) * j / n, zB = z0 + (z1 - z0) * (j + 1) / n - .04
        const col = shade(material, .84 + .22 * random())
        b.face([cx, a, zA], [cx, a, zB], [cx + step - .034, d, zB], col, [cx + step - .034, d, zA])
      }
      b.face([cx, a - .06, z0], [cx, a - .06, z1], [cx + step, d - .06, z1], trim, [cx + step, d - .06, z0])
      for (const s of [-1, 1]) {
        const zz = z * 2 + s * (width + .32)
        b.box(cx + step / 2, (a + d) / 2 - bottom * .73, zz, step + .01, bottom, .68, shade(material, .72))
        const interval = timber ? 4 : 2
        if (i % interval === 0 || i === count - 1) {
          const end = i === 0 || i === count - 1
          b.box(cx + step / 2, a + .25, zz, end ? .77 : .39, end ? 2.05 : 1.56, end ? .79 : .43, trim)
          b.box(cx + step / 2, a + (end ? 1.33 : .99), zz, end ? .9 : .48, .21, end ? .92 : .51, material)
          if (end) {
            b.round(cx + step / 2, a + 1.46, zz, .34, .23, .51, 0xffcf4f, 6)
            b.round(cx + step / 2, a + 1.97, zz, .43, 0, .37, 0x564759, 6)
          }
        }
        b.beam([cx, a + .85, zz], [cx + step, d + .85, zz], timber ? .11 : .21, material, undefined, 5)
      }
    }
    for (const s of [-1, 1]) for (const k of [-.66, .66]) {
      const px = x * 2 + k * length, pz = z * 2 + s * (width - .38)
      b.round(px, -2.66, pz, .92, .68, 2.69, trim)
      b.round(px, -.61, pz, .87, .94, .42, material)
    }
  }
}

export class River {
  private ripples?: RawTexture
  private foam?: Mesh
  private base?: Float32Array
  private pos?: Float32Array
  private last = -1
  constructor(ctx: StageContext, land: Relief, reflected: Mesh[]) {
    if (!land.field.rivers.length && !land.field.hills.some(h => h.kind === 'oasis' || h.kind === 'lake')) return
    const m = new StandardMaterial('glacier-melt', ctx.scene)
    const lava = land.theme === 'lava'
    m.specularColor = new Color3(.39, .46, .56)
    m.specularPower = 76
    if (lava) m.emissiveColor.set(.8, .17, .015)
    if (ctx.quality >= 1) {
      const n = 128, rgb = new Uint8Array(n * n * 4)
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const i = (y * n + x) * 4, u = x * TAU / n, v = y * TAU / n, f = Math.sin(2 * v + Math.sin(u * 3))
        rgb[i] = 128 + Math.sin(5 * u + f * 3 + 2 * v) * 19 + Math.sin(16 * u + v + 2 * f) * 5
        rgb[i + 1] = 128 + Math.cos(9 * v + Math.sin(u * 4) + f * 4) * 24 + Math.sin(17 * v + u) * 8
        rgb[i + 2] = 251
        rgb[i + 3] = 255
      }
      const mip = !ctx.scene.getEngine().isWebGPU
      const wave = this.ripples = RawTexture.CreateRGBATexture(rgb, n, n, ctx.scene, mip, false,
        mip ? Texture.TRILINEAR_SAMPLINGMODE : Texture.BILINEAR_SAMPLINGMODE)
      wave.wrapU = wave.wrapV = Texture.WRAP_ADDRESSMODE
      m.bumpTexture = wave
    }
    if (ctx.quality === 3 && !lava) {
      const mirror = new MirrorTexture('river-reflections', 384, ctx.scene)
      mirror.mirrorPlane = new Plane(0, -1, 0, waterline * ctx.scale / 2)
      mirror.renderList = reflected
      mirror.level = .24
      mirror.refreshRate = 2
      m.reflectionTexture = mirror
    }
    const b = new Batch(), random = dice(38573), foam = new Batch()
    const surface = (x: number, z: number) => {
      const d = land.shore(x, z)
      const c = mix(land.land[6], land.land[7], smooth(.59, 2.4, -d + .13 * Math.sin(z * 5 + x * 4)))
      b.vert(x * 2, waterline, z * 2, mix(c, lava ? 0xffdb54 : 0xf3ffff, .85 * smooth(-1.21, -.49, d)), 0, 1, 0, .97 + .03 * Math.sin(x * 3 + z))
      b.uv.push(x / 5, z / 6)
    }
    const step = ctx.quality ? .5 : 1
    for (let z = -19; z <= H + 31; z += step) for (let x = -4; x <= W + 4; x += step) {
      const d = land.shore(x, z)
      if (d > 1.52) continue
      const i = b.xyz.length / 3
      surface(x, z)
      surface(x, z + step)
      surface(x + step, z + step)
      surface(x + step, z)
      b.indices.push(i, i + 1, i + 2, i, i + 2, i + 3)
      if (d < -.63 && random() < (d > -1.2 ? .51 : .06)) {
        const xx = x * 2, zz = z * 2, y = waterline + .064, w = .064 + random() * .13, l = .21 + random() * .85
        foam.face([xx - w, y, zz], [xx + .12, y, zz + l], [xx + w, y, zz], lava ? 0xffea5e : 0xb7ffff, [xx - .14, y, zz - l])
      }
    }
    // A waterfall at each upstream end, embedded into the cliff behind the playable land.
    for (const river of land.field.rivers) {
      const upper = river.points.reduce((a, p) => p[1] < a[1] ? p : a), x = upper[0] * 2
      for (let i = -11; i < 11; i++) {
        const a = x + i / 11 * river.width * .83, w = river.width * .83 / 11 + .027, z = -28 + random() * .12
        const tint = mix(land.land[6], lava ? 0xffcf4a : 0xeaffff, random() * .85)
        const edges: Vec[] = [[a, -.81, z + 4], [a, 1.42, z + 1.6], [a, 7.83, z], [a, 8, z - 6]]
        for (let k = 1; k < edges.length; k++) {
          const p = edges[k - 1], q = edges[k]
          b.face(p, [p[0] + w, p[1], p[2]], [q[0] + w, q[1], q[2]], tint, q)
          b.uv.push(a / 4, p[1] / 6, (a + w) / 4, p[1] / 6, (a + w) / 4, q[1] / 6, a / 4, q[1] / 6)
        }
        foam.round(a, waterline, z + 3.8, .97, .21, random() * .68 + .32, lava ? 0xffcf4a : 0xdaffff, 5)
      }
    }
    const mesh = b.mesh('river', m)
    mesh.scaling.setAll(ctx.scale / 2)
    if (foam.indices.length) {
      const spray = new StandardMaterial('whitewater', ctx.scene)
      spray.specularColor.setAll(0)
      this.foam = foam.mesh('river-spray', spray, true)
      this.foam.scaling.setAll(ctx.scale / 2)
      this.pos = new Float32Array(foam.xyz)
      this.base = this.pos.slice()
    }
  }
  update(now: number) {
    if (this.ripples) {
      this.ripples.vOffset = now * -.21
      this.ripples.uOffset = Math.sin(now * .3) * .074
    }
    if (!this.foam || !this.pos || !this.base || now - this.last < .04) return
    this.last = now
    for (let i = 0; i < this.base.length; i += 3) {
      const p = this.base[i], z = this.base[i + 2]
      this.pos[i] = p + Math.sin(p + z * 2 + now * 2.81) * .075
      this.pos[i + 1] = this.base[i + 1] + Math.sin(p * 4 + now * 3.4 + z * .74) * .087
      this.pos[i + 2] = z + .38 * Math.sin(now * 1.9 + this.base[Math.floor(i / 12) * 12] * 3)
    }
    this.foam.updateVerticesData('position', this.pos)
  }
}
