// Adapted from SunneV / Eteru-ThreeJS-VFX, Heart of the Tide (#4767).
// Apache-2.0, see public/licenses/eteru-vfx.txt for provenance and changes.
// Firefly Glen adapter for the current pack. One shot, one river, no simulation state.
import * as THREE from 'three'
import { river, riverGap, type XZ } from '../world'
import type { Look } from './look'
import type { Lamp } from './maps'
import { loose, sharp } from './loose'
import { common, gliders, halo, pool, sheet, spray, strands } from './tideShaders'

const SEED = 4767, LENGTH = 10.4
const { sin, cos, exp } = Math, ease = THREE.MathUtils.smoothstep
const gate = (t: number, a: number, b: number, c: number, d: number) => ease(t, a, b) * (1 - ease(t, c, d))

// Keep the vortex centred in the channel. Leave the stone arch, footbridge and falls clear.
const reaches = river.filter(p => p.z > -19.8 && p.z < 20 && Math.abs(p.z - 2.7) > 3 && Math.abs(p.z + 5.75) > 2.5)
function channel(at: XZ) {
  const distance = (p: XZ) => (p.x - at.x) ** 2 + (p.z - at.z) ** 2
  return reaches.reduce((best, p) => distance(p) < distance(best) ? p : best)
}
export const RIVER_BEND = channel({ x: -9.2, z: 11.7 })

// Local LCG shared by the noise texture and the seeded spray. Independent of the town's dice.
function sequence(seed: number) {
  return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296)
}
function grain() {
  const next = sequence(SEED)
  const data = new Uint8Array(128 * 128 * 2)
  for (let i = 0; i < data.length; i++) data[i] = Math.floor(next() * 256)
  const tex = new THREE.DataTexture(data, 128, 128, THREE.RGFormat)
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.magFilter = tex.minFilter = THREE.LinearFilter
  tex.needsUpdate = true
  return tex
}
function instances(base: THREE.PlaneGeometry, name: string, width: number, data: Float32Array) {
  const geo = new THREE.InstancedBufferGeometry()
  geo.setIndex(base.index)
  for (const [key, attr] of Object.entries(base.attributes)) geo.setAttribute(key, attr)
  geo.setAttribute(name, new THREE.InstancedBufferAttribute(data, width))
  geo.instanceCount = data.length / width
  return geo
}
function seeded(base: THREE.PlaneGeometry, count: number, offset: number) {
  const next = sequence(SEED + 3571 * offset)
  const data = new Float32Array(count * 4)
  for (let i = 0; i < data.length; i++) data[i] = next()
  return instances(base, 'pick', 4, data)
}

const U = <T>(value: T) => ({ value })
const paint = /* glsl */ `
  void shine(vec3 color, float a) {
    #ifdef DIRECT
      gl_FragColor = vec4(toScreen(color) * a, 0.);
    #else
      gl_FragColor = vec4(color * a, 0.);
    #endif
  }
`
type Layer = { mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; life: THREE.IUniform<number>; index: number }
const enum Part { Wake, Spiral, Pearl, Crown, Rebound, Jets, Koi, Light, Reflection }

export class RiverTide {
  readonly group = new THREE.Group()
  private readonly layers: Layer[] = []
  private readonly u = {
    deep: U(new THREE.Color(0x021a3d)), sea: U(new THREE.Color(0x008dae)), white: U(new THREE.Color(0xccfcff)),
    breeze: U(new THREE.Vector2()), seconds: U(0), phase: U(0), beat: U(0), orbit: U(new THREE.Vector4()),
    stage: U(new THREE.Vector4()), surge: U(new THREE.Vector4()), detail: U(1), grain: U(grain()),
    seed: U((SEED % 239) * .063), chaos: U(1), wet: U(0), lumens: U(0),
  }
  private readonly amount = new Float32Array(9)
  private elapsed = LENGTH
  constructor(private look: Look, direct: boolean, rich: number, private calm: boolean) {
    this.group.name = 'Heart of the Tide · #4767'
    this.group.visible = false
    // Seen from downstream, both fish pass the pearl in profile.
    this.group.rotation.y = .82
    const tiny = rich < .3, fine = rich > .5, lod = tiny ? 3 : !fine ? 2 : rich < 1 ? 1 : 0
    const q = this.u.seed.value
    this.u.orbit.value.set(.31 * sin(q * 16.8), cos(q * 8.21) < 0 ? -1 : 1, 1 + .11 * sin(q * 3.1), 1 + .14 * cos(q * 2.7))
    this.u.detail.value = fine ? 1 : 0
    this.u.chaos.value = calm ? .26 : 1
    const draw = (geo: THREE.BufferGeometry, pair: readonly [string, string], order: number, index: Part, family = index) => {
      const life = U(0)
      const material = loose(look, {
        direct, extra: { ...this.u, family: U(family), life },
        vertex: common + pair[0], fragment: common + paint + pair[1],
      })
      material.forceSinglePass = true
      if (pair === gliders) material.depthWrite = true
      if (pair === sheet || pair === gliders) sharp(material, direct)
      // Shaders move vertices beyond the original unit plane.
      geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 2, 0), 9)
      const mesh = new THREE.Mesh(geo, material)
      mesh.renderOrder = 50 + order
      this.group.add(mesh)
      this.layers.push({ mesh, life, index })
    }
    draw(new THREE.PlaneGeometry(2, 2), pool, 1, Part.Reflection)
    const parts = []
    for (const side of [-1, 1]) for (let i = 0; i < 4; i++) parts.push(i, side)
    draw(instances(new THREE.PlaneGeometry(1, 1, fine ? 50 : 26, fine ? 17 : 9), 'part', 2, new Float32Array(parts)), gliders, 3, Part.Koi)
    const body = (family: Part, drops: number) => {
      const spiral = family === Part.Spiral, pearl = family === Part.Pearl, wake = family === Part.Wake
      const width = Math.round((pearl ? 104 : spiral ? 112 : wake ? 171 : 196) * [1, .73, .5, .31][lod])
      const height = (pearl ? [57, 36, 26, 19] : [26, 19, 14, 9])[lod]
      const streams = spiral ? [0, 3] : []
      for (let arm = 0; arm < (spiral ? 3 : wake ? 2 : 1); arm++) {
        streams.push(0, arm)
        if (wake && !tiny) streams.push(1, arm)
      }
      draw(instances(new THREE.PlaneGeometry(2, 2, width, height), 'stream', 2, new Float32Array(streams)), sheet, 4, family)
      if (calm || tiny) return
      if (wake || spiral) {
        const tape = new THREE.PlaneGeometry(2, 2, [118, 84, 48][lod], 1)
        draw(seeded(tape, [11, 8, 5][lod], 2 + family), strands, 6, family)
      }
      const beads = seeded(new THREE.PlaneGeometry(2, 2), Math.round(drops * rich * rich), 10 + family)
      draw(beads, spray, 8, family === Part.Rebound ? Part.Jets : family, family)
    }
    body(Part.Wake, 3300)
    body(Part.Spiral, 3360)
    body(Part.Pearl, 1240)
    body(Part.Crown, 2670)
    body(Part.Rebound, 3520)
    if (!calm && !tiny) draw(new THREE.PlaneGeometry(2, 2), halo, 7, Part.Light)
  }

  /** Natural events and taps never interrupt one another. Watch can start a new take. */
  play(at: XZ = RIVER_BEND, replay = false) {
    if ((!replay && this.elapsed < LENGTH) || riverGap(at.x, at.z) >= 0) return
    const p = channel(at), scale = p.half / 4.55
    this.group.position.set(p.x, 0, p.z)
    this.group.scale.setScalar(scale)
    this.elapsed = 0
  }

  update(dt: number, hidden: boolean) {
    const t = this.elapsed = Math.min(LENGTH, this.elapsed + dt)
    this.group.visible = !hidden && t < LENGTH
    if (!this.group.visible) return
    const u = this.u, wind = this.look.uWind.value
    u.seconds.value = t
    u.phase.value = t / LENGTH
    u.beat.value = u.phase.value * Math.PI * 6
    u.breeze.value.set(wind.x * wind.z, wind.y * wind.z)
    const visible = gate(t, 0, .4, 9.54, LENGTH)
    const arch = visible * (1 - gate(t, 6.91, 7.56, 8.18, 9.52))
    const spiral = visible * (1 - .38 * gate(t, 1.25, 3.62, 6.9, 8.97))
    u.stage.value.set(1, spiral, gate(t, 1.15, 3.51, 4.05, 6.65), gate(t, 4.11, 6.53, 7.02, 7.63))
    // The pearl hits first. The returning column and its spray have a separate clock.
    const hit = t - 7.29, wave = t - 7.85
    const form = ease(hit, -2.41, -.79), fall = THREE.MathUtils.clamp(1 + hit / .41, 0, 1) ** 2
    u.surge.value.set(hit, wave, fall, form)
    u.wet.value = visible
    const light = gate(hit, -1.91, -.71, -.54, -.09) * .60 + .34 * form * (1 - ease(hit, -.05, .05))
    u.lumens.value = this.calm ? light * .24 : light + (hit >= 0 ? .8 * exp(-hit * 13) : 0) + (wave >= 0 ? .86 * exp(-wave * 10) : 0)
    const a = this.amount
    a[Part.Wake] = arch
    a[Part.Spiral] = spiral
    a[Part.Pearl] = form * (1 - ease(hit, -.02, .17))
    a[Part.Crown] = gate(hit, -.001, .039, .41, .98)
    a[Part.Rebound] = gate(wave, -.001, .051, .84, 1.75) * (this.calm ? .35 : 1)
    a[Part.Jets] = gate(wave, -.001, .04, 1.31, 2.27)
    a[Part.Koi] = arch * (1 - ease(t, 6.42, 7.21) + ease(t, 8.71, 9.91))
    a[Part.Light] = u.lumens.value
    a[Part.Reflection] = visible
    for (const layer of this.layers) {
      layer.life.value = a[layer.index]
      layer.mesh.visible = layer.life.value > .001
    }
  }

  /** Let the pearl light up nearby reeds through the town's existing lamp map. */
  glow(lamps: Lamp[], dark: number) {
    if (!this.group.visible || dark < .05) return
    const { x, z } = this.group.position
    const power = dark * (.36 * this.u.wet.value + .72 * this.u.lumens.value)
    lamps.push({ x, z, r: this.group.scale.x * 9, color: [.22, .82, 1], power })
  }

  dispose() {
    this.group.removeFromParent()
    for (const { mesh } of this.layers) {
      mesh.geometry.dispose()
      mesh.material.dispose()
    }
    this.u.grain.value.dispose()
    this.group.clear()
    this.layers.length = 0
  }
}
