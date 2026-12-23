import * as THREE from 'three'
import type { Biome, LevelDef } from './types'
import { CHAPTER_INTERVAL } from './endlessBosses'
import type { BattleVfx } from './vfx'

/** The back tree in the eastern orchard. Select by position so rearranging the decor list is harmless. */
export function strangeTree(level: LevelDef): number {
  if (level.number !== 2 || level.endless || level.questId) return -1
  const { decor, nodes, width } = level.map
  let best = -1
  nodes.forEach((n, i) => {
    if (n.x > width * .55 && decor[n.decor]?.model === 'appletree' && (best < 0 || n.z < nodes[best].z)) best = i
  })
  return best
}

/** A deliberate drop and rebound, independent of the smaller shakes from individual blows. */
export class BossEntrance {
  private elapsed = -1
  private arrivedWave = 0
  x = 0
  y = 0
  roll = 0

  arrive(level: LevelDef, wave: number, tier: number, reduced: boolean) {
    if (reduced || tier !== 3 || wave === this.arrivedWave) return false
    if (level.endless ? !level.bossTeams || wave % CHAPTER_INTERVAL !== 0 : level.region < 4 || wave !== level.waves.length) return false
    this.arrivedWave = wave
    this.elapsed = 0
    return true
  }

  update(dt: number) {
    const duration = .48
    if (dt <= 0 || this.elapsed < 0 || this.elapsed >= duration) return
    const t = this.elapsed = Math.min(duration, this.elapsed + dt)
    const fall = (1 - t / duration) ** 2
    this.x = .006 * Math.sin(t * 43) * fall
    this.y = -.016 * Math.sin(t * 34) * fall
    this.roll = .013 * Math.sin(t * 27) * fall
  }
}

/** The hero covers the same arc per step at 30 and 120 Hz. Neither camera motion nor a paused frame advances the stride. */
export class HeroStride {
  phase = 0
  flap = 0
  effort = 0
  bank = 0
  facing = 0
  private flight = false
  private sinceStep = 0
  private foot = -1
  constructor(private x: number, private z: number) {}

  move(x: number, z: number, heading: number, moving: boolean, flying: boolean, dt: number) {
    if (dt <= 0) return 0
    const turn = Math.atan2(Math.sin(heading - this.facing), Math.cos(heading - this.facing))
    this.facing += turn * (1 - Math.exp(-dt * (flying ? 9 : moving ? 15 : 25)))
    this.bank += (THREE.MathUtils.clamp(-turn, -.6, .6) - this.bank) * (1 - Math.exp(-dt * 8))
    this.effort += (Number(moving) - this.effort) * (1 - Math.exp(-dt * 11))
    const distance = Math.hypot(x - this.x, z - this.z)
    this.x = x
    this.z = z
    if (flying) this.flap += dt * (5.8 + 3.6 * this.effort)
    if (flying !== this.flight || !moving || distance > 2.5) {
      this.flight = flying
      this.sinceStep = 0
      return 0
    }
    if (flying) return 0
    this.phase += distance * Math.PI / .78
    this.sinceStep += distance
    if (this.sinceStep < .78) return 0
    this.sinceStep %= .78
    this.foot *= -1
    return this.foot
  }
}

const soil: Record<Biome, [string, string]> = {
  meadow: ['#5c391e', '#e4bf82'], snow: ['#5387af', '#e8f7ff'], swamp: ['#283527', '#9fbd8e'],
  desert: ['#8f4825', '#ffe7ac'], volcano: ['#240f1d', '#ec9668'], crystal: ['#221d4e', '#cdbbff'],
  shadow: ['#190f23', '#b098d8'], storm: ['#262733', '#bdc7de'],
}

/** One draw call for all boot and hoof marks. Each contact cuts a dark short stroke and a thinner edge of loose dirt.
 * Their world coordinates stay fixed as the camera and units move. The oldest contacts are overwritten in a stampede. */
export class Footprints {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>
  private readonly alpha: Float32Array
  private readonly position: THREE.BufferAttribute
  private readonly color: THREE.BufferAttribute
  private readonly cut = new THREE.Color()
  private readonly edge = new THREE.Color()
  private readonly dust: string
  private next = 0
  constructor(biome: Biome, capacity = 112) {
    const [cut, edge] = soil[biome]
    this.cut.set(cut)
    this.edge.set(edge)
    this.dust = edge
    this.alpha = new Float32Array(capacity)
    const g = new THREE.BufferGeometry()
    const index: number[] = []
    for (let i = 0; i < capacity * 8; i += 4) index.push(i, i+1, i+2, i, i+2, i+3)
    g.setIndex(index)
    this.position = new THREE.BufferAttribute(new Float32Array(capacity * 8 * 3), 3).setUsage(THREE.DynamicDrawUsage)
    this.color = new THREE.BufferAttribute(new Float32Array(capacity * 8 * 4), 4).setUsage(THREE.DynamicDrawUsage)
    g.setAttribute('position', this.position)
    g.setAttribute('color', this.color)
    this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({
      vertexColors:true, transparent:true, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-4, polygonOffsetUnits:-75,
    }))
    this.mesh.frustumCulled = false
    this.mesh.visible = false
  }

  step(fx: BattleVfx, x: number, z: number, heading: number, foot: number, hero = false) {
    if (fx.reduced) return
    const i = this.next
    this.next = (i + 1) % this.alpha.length
    const dx = Math.sin(heading), dz = Math.cos(heading)
    const side = foot * (hero ? .26 : .16)
    x += dz * side
    z -= dx * side
    this.alpha[i] = hero ? 1 : .59
    const scale = hero ? 1 : .68
    const skid = heading + foot * .25
    this.stroke(i * 8, x, z, skid, .72 * scale, .2 * scale, this.cut)
    this.stroke(i * 8 + 4, x + dz * side * .49, z - dx * side * .49, skid, .58 * scale, .085 * scale, this.edge)
    this.position.needsUpdate = true
    fx.play('dust', { position:[x,.15,z], direction:[-dx + dz * foot,.6,-dz - dx * foot], spread:.65,
      colorStart:this.dust, colorEnd:this.dust, speed:[.45,1.5], size:[.22,.46], lifetime:[.27,.51], count:hero ? 4 : 1 })
  }

  private stroke(i: number, x: number, z: number, angle: number, len: number, width: number, tint: THREE.Color) {
    const dx = Math.sin(angle), dz = Math.cos(angle), sx = dz * width * .5, sz = -dx * width * .5
    this.position.setXYZ(i, x - sx, .052, z - sz)
    this.position.setXYZ(i+1, x + sx, .052, z + sz)
    this.position.setXYZ(i+2, x - dx * len + sx * .28, .052, z - dz * len + sz * .28)
    this.position.setXYZ(i+3, x - dx * len - sx * .28, .052, z - dz * len - sz * .28)
    for (let v = i; v < i + 4; v++) this.color.setXYZ(v, tint.r, tint.g, tint.b)
  }

  update(dt: number) {
    if (dt <= 0) return
    let active = false
    for (let i = 0; i < this.alpha.length; i++) {
      if (!this.alpha[i]) continue
      const a = this.alpha[i] = Math.max(0, this.alpha[i] - dt * .8)
      if (a) active = true
      for (let j = i * 8; j < i * 8 + 8; j++) this.color.setW(j, a * (j % 4 < 2 ? .76 : .11))
    }
    this.mesh.visible = active
    if (active) this.color.needsUpdate = true
  }
}
