import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import { Flora } from './landscapeFlora'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Struct } from './engine'
import { fort, masonry, pad, type Flag } from './landscapeFort'
import { Collapse, condition, fortYaw, rubble, type Site } from './landscapeDamage'
import { Batch, dice, smooth } from './landscapeMesh'
import { Relief } from './landscapeRelief'
import { crossing, River } from './landscapeRiver'
import type { StageContext } from './stage'

interface Prop {
  mesh: Mesh
  mark: number
  flags: Flag[]
  birth: number
  death: number
  pieces: number[]
  fall?: Collapse
  lastStep: number
  s: Struct
}
const site = (s: Site) => s.slot >= 0 ? s.side + '-' + s.slot : s.kind + '-' + s.x + '-' + s.y

interface Standard {
  mesh: Mesh
  flag: Flag
  start: number
  end: number
}

/** Surface, obstacle and fortification geometry share a single navigation coordinate system. */
export class Landscape {
  private ctx: StageContext
  private relief: Relief
  private scale: number
  private stone: StandardMaterial
  private castle: StandardMaterial
  private forts = new Map<number, Prop>()
  private ruins = new Map<string, Mesh>()
  private water: River
  private flora: Flora
  private flags?: Mesh
  private cloth?: Float32Array
  private anchors: Standard[] = []
  private rest?: Float32Array
  private weights: number[] = []
  private poses: number[] = []
  private stamp = -1
  private rebuild = false
  private readonly reduced = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null

  constructor(ctx: StageContext) {
    this.ctx = ctx
    this.scale = ctx.scale / 2
    const field = ctx.battle.field
    const relief = this.relief = new Relief(field, ctx.quality)
    const stone = this.stone = new StandardMaterial('quarry', ctx.scene)
    stone.specularColor.setAll(.063)
    stone.specularPower = 26
    stone.backFaceCulling = false
    const ground = new StandardMaterial('turf', ctx.scene)
    ground.specularColor.setAll(.012)
    const random = dice(52577), grit = new Uint8Array(128 * 128 * 4)
    for (let i = 0; i < grit.length; i += 4) {
      const n = 217 + 39 * Math.pow(random(), .6)
      grit[i] = n
      grit[i + 1] = n
      grit[i + 2] = n
      grit[i + 3] = 255
    }
    const mip = !ctx.scene.getEngine().isWebGPU
    const castle = this.castle = new StandardMaterial('cut-stone', ctx.scene)
    castle.specularColor.setAll(.055)
    castle.backFaceCulling = false
    const pattern = RawTexture.CreateRGBATexture(masonry(), 256, 256, ctx.scene, mip, false,
      mip ? Texture.TRILINEAR_SAMPLINGMODE : Texture.BILINEAR_SAMPLINGMODE)
    pattern.wrapU = pattern.wrapV = Texture.WRAP_ADDRESSMODE
    castle.diffuseTexture = pattern
    const dust = RawTexture.CreateRGBATexture(grit, 128, 128, ctx.scene, mip, false,
      mip ? Texture.TRILINEAR_SAMPLINGMODE : Texture.BILINEAR_SAMPLINGMODE)
    dust.wrapU = dust.wrapV = Texture.WRAP_ADDRESSMODE
    ground.diffuseTexture = dust
    const reflected: Mesh[] = []
    for (const batch of relief.chunks()) {
      const mesh = batch.mesh('valley', ground)
      mesh.scaling.setAll(this.scale)
      mesh.freezeWorldMatrix()
      reflected.push(mesh)
    }
    const sites = new Batch()
    for (const side of [0, 1]) for (const [x, z] of field.slots[side]) pad(sites, x * 2, z * 2, relief.walk(x, z), side)
    if (sites.indices.length) {
      const mesh = sites.mesh('building-sites', stone)
      mesh.scaling.setAll(this.scale)
      mesh.freezeWorldMatrix()
    }
    if (field.bridges.length) {
      const bridges = new Batch()
      crossing(bridges, relief)
      const mesh = bridges.mesh('bridges', stone)
      mesh.scaling.setAll(this.scale)
      mesh.freezeWorldMatrix()
      ctx.cast(mesh)
      reflected.push(mesh)
    }
    this.flora = new Flora(ctx, relief, stone, reflected)
    this.water = new River(ctx, relief, reflected)
    // Save files contain the surviving structures and ruined plots. Recover
    // the same debris after a reload, including pre-breached city walls.
    for (const wall of field.walls) {
      if (!ctx.battle.structs.some(s => s.wall && s.x === wall.x && s.y === wall.y)) {
        this.wreck({ side: 1, kind: wall.kind, x: wall.x, y: wall.y, slot: -1, wall })
      }
    }
    for (const army of ctx.battle.sides) {
      for (const slot of ctx.battle.slots[army.side]) if (slot.ruin && !slot.struct) {
        this.wreck({ side: army.side, kind: 'camp', x: slot.x, y: slot.y, slot: slot.index })
      }
      for (const post of army.posts) if (!post.struct && post.readyAt > 0) {
        this.wreck({ side: army.side, kind: 'bastion', x: post.x, y: post.y, slot: -1 })
      }
      if (!army.core.alive) this.wreck(army.core)
    }
    this.update(ctx.battle.time, 0)
  }

  ground(x: number, y: number) {
    return this.relief.walk(x, y) * this.scale
  }

  private disposeProp(p: Prop, keepFlags = false) {
    this.ctx.shadow?.removeShadowCaster(p.mesh)
    p.mesh.dispose()
    if (!keepFlags && p.flags.length) this.rebuild = true
    this.forts.delete(p.s.id)
  }
  private wreck(s: Site) {
    const key = site(s)
    if (this.ruins.has(key)) return
    const ruin = rubble(s).mesh('rubble', this.stone)
    ruin.position.set(s.x * this.ctx.scale, this.ground(s.x, s.y), s.y * this.ctx.scale)
    ruin.rotation.y = fortYaw(s)
    ruin.scaling.setAll(this.scale)
    ruin.freezeWorldMatrix()
    this.ruins.set(key, ruin)
  }
  private populate(s: Struct, now: number) {
    const prop = this.forts.get(s.id)
    const guard = !!s.def && this.ctx.battle.sides[s.side].towers
    const mark = s.level + (guard ? 100 : 0) + condition(s) * 10
    if (prop?.mark === mark || !s.alive) return
    const { b, flags } = fort(s, this.ctx.quality, guard, s.side === this.ctx.player ? this.ctx.regalia : undefined)
    const sameLevel = prop && prop.mark % 10 === s.level
    const keepFlags = !!sameLevel && prop.flags.length === flags.length
    if (prop) this.disposeProp(prop, keepFlags)
    const key = site(s)
    if (this.ruins.has(key)) {
      this.ruins.get(key)?.dispose()
      this.ruins.delete(key)
    }
    const mesh = b.mesh('fort-' + (s.def?.id ?? s.kind), this.castle)
    mesh.position.set(s.x * this.ctx.scale, this.ground(s.x, s.y), s.y * this.ctx.scale)
    mesh.scaling.setAll(this.scale)
    mesh.rotation.y = fortYaw(s)
    if (!s.wall || s.kind === 'gate' || this.ctx.quality === 3) this.ctx.cast(mesh)
    const birth = sameLevel ? prop.birth : !s.def ? -1 : prop ? now : s.bornAt || -1
    this.forts.set(s.id, { mesh, flags, mark, birth, death: Infinity, pieces: b.pieces!, lastStep: -1, s })
    if (keepFlags && flags.length) {
      // Cracks and scorch do not disturb intact flagpoles. Retain the
      // shared cloth buffer until a pole goes down or a level changes.
      for (const anchor of this.anchors) if (anchor.mesh === prop.mesh) anchor.mesh = mesh
    } else if (flags.length) this.rebuild = true
  }

  private standards() {
    this.flags?.dispose()
    this.weights.length = 0
    this.poses.length = 0
    this.anchors.length = 0
    const batch = new Batch()
    for (const { mesh, flags, death } of this.forts.values()) if (death === Infinity) for (const f of flags) {
      const yaw = mesh.rotation.y, scale = this.scale, x = mesh.position.x + (Math.cos(yaw) * f.x + Math.sin(yaw) * f.z) * scale,
        z = mesh.position.z + (Math.cos(yaw) * f.z - Math.sin(yaw) * f.x) * scale
      const size = f.size * scale, y = mesh.position.y + f.y * scale
      const start = this.weights.length
      // Unshared seams keep the woven border and lozenge sharp while the fabric flexes.
      const stitch = (t: number, h: number, color: number) => {
        const notch = smooth(.76, 1, t) * .22 * (f.cut % 2 ? 1 : -1) * (1 - Math.abs(.34 - h) / .34)
        batch.vert(x + size * (t * 1.29 + notch) * f.dir, y - size * (h + t * .14), z, color, 0, .39, .92)
        this.weights.push(t * size)
        this.poses.push(x + z * .7 - t * 6)
      }
      const trim = 0xffdf62
      for (let j = 0; j < 16; j++) {
        const left = j / 16, right = (j + 1) / 16
        const seam = (a: number, b: number, c: number, d: number, color: number) => {
          const k = this.weights.length
          stitch(left, a, color); stitch(left, b, color); stitch(right, c, color); stitch(right, d, color)
          batch.indices.push(k, k + 1, k + 2, k, k + 2, k + 3)
        }
        const a = .064 * Math.max(0, 3 - Math.abs(j - 7)), b = .064 * Math.max(0, 3 - Math.abs(j - 6))
        const body = j === 1 ? trim : f.dye
        seam(0, .041, .041, 0, trim)
        seam(.041, .34 - a, .34 - b, .041, body)
        if (a || b) seam(.34 - a, .34 + a, .34 + b, .34 - b, trim)
        seam(.34 + a, .639, .639, .34 + b, body)
        seam(.639, .68, .68, .639, trim)
      }
      this.anchors.push({ mesh, flag: f, start, end: this.weights.length })
    }
    this.flags = undefined
    this.cloth = this.rest = undefined
    if (!batch.indices.length) return
    this.flags = batch.mesh('pennants', this.stone, true)
    this.cloth = new Float32Array(batch.xyz)
    this.rest = this.cloth.slice()
    this.stamp = -1
  }

  update(now: number, _dt: number) {
    for (const s of this.ctx.battle.structs) this.populate(s, now)
    for (const prop of this.forts.values()) {
      const { s, mesh, birth } = prop
      if (!s.alive && prop.death === Infinity) {
        if (this.reduced?.matches) {
          const slot = s.slot < 0 ? undefined : this.ctx.battle.slots[s.side][s.slot]
          if (!slot || (slot.ruin && !slot.struct)) this.wreck(s)
          this.disposeProp(prop)
          continue
        }
        prop.death = now
        if (prop.flags.length) {
          this.rebuild = true
          prop.flags = []
        }
        prop.fall = new Collapse(mesh.getVerticesData('position')!, prop.pieces, s)
        mesh.setVerticesData('position', prop.fall.positions, true)
      }
      if (prop.fall) {
        const t = now - prop.death
        const slot = s.slot < 0 ? undefined : this.ctx.battle.slots[s.side][s.slot]
        if (slot?.struct) {
          // A newly built replacement owns the plot immediately.
          this.disposeProp(prop)
          continue
        }
        if (t > .31 && (!slot || slot.ruin)) this.wreck(s)
        if (t >= prop.fall.duration) {
          this.disposeProp(prop)
        } else if (t > 0 && t - prop.lastStep >= (this.ctx.quality ? 1 / 60 : 1 / 30)) {
          prop.lastStep = t
          mesh.updateVerticesData('position', prop.fall.step(t))
        }
      } else {
        const rise = smooth(0, .35, now - birth)
        const hit = Math.max(0, 1 - (now - s.hurtAt) * 5)
        mesh.scaling.y = this.scale * (.28 + .72 * rise) * (1 - .035 * hit)
        mesh.rotation.z = !s.wall && s.hp < s.max * .35 ? (s.side ? 1 : -1) * (.35 - s.hp / s.max) * .17 : 0
      }
    }
    if (this.rebuild) {
      this.standards()
      this.rebuild = false
    }
    if (this.flags && this.cloth && this.rest && now - this.stamp > .025) {
      this.stamp = now
      for (const { mesh, flag, start, end } of this.anchors) {
        // The anchor follows both the construction animation and the lean of a damaged tower.
        const roll = mesh.rotation.z, yaw = mesh.rotation.y
        const dx = flag.x * (Math.cos(roll) - 1) * this.scale - flag.y * Math.sin(roll) * mesh.scaling.y
        const dy = flag.x * Math.sin(roll) * this.scale + flag.y * (Math.cos(roll) * mesh.scaling.y - this.scale)
        const x = Math.cos(yaw) * dx, z = -Math.sin(yaw) * dx
        for (let i = start; i < end; i++) {
          const phase = now * 5.2 + this.poses[i]
          this.cloth[3 * i] = this.rest[3 * i] + x
          this.cloth[3 * i + 1] = this.rest[3 * i + 1] + dy
          this.cloth[3 * i + 2] = this.rest[3 * i + 2] + z + this.weights[i] * (.27 * Math.sin(phase) + .063 * Math.cos(phase * 2.4))
        }
      }
      this.flags.updateVerticesData('position', this.cloth)
    }
    this.water.update(now)
    this.flora.update(now)
  }
}
