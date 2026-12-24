// Adapted from SunneV / Eteru-ThreeJS-VFX, Mycelial Nocturne Bloom (#4815).
// Apache-2.0, see public/licenses/eteru-vfx.txt for provenance and changes.
// Adapted for the shallow oval pond. Share the moonlight and wind with the valley.
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { dice, ease, mix, POND } from '../world'
import type { Look } from './look'
import type { Lamp } from './maps'
import { loose, sharp } from './loose'
import { chaliceShader, coneShader, moteShader, rootShader, sporeShader, webShader } from './pondShaders'
import { LotusGrowth } from './lotusGrowth'

const TAU = Math.PI * 2, radius = 2.15, pulse = 1.25
type Shader = { vertex: string; fragment: string }
const U = <T>(value: T) => ({ value })

function chalice(low: boolean){
  const prof=[]
  const segs=low ? 14 : 26
  // Slender stem flaring into a delicate ribbed parasol chalice cup
  const pts=[
    [0.022,0.0],[0.020,0.14],[0.018,0.28],[0.024,0.38],
    [0.065,0.44],[0.135,0.49],[0.205,0.53],[0.245,0.545],
    [0.215,0.555],[0.110,0.525],[0.030,0.48],[0.0,0.465]
  ]
  for(const [r,y] of pts)prof.push(new THREE.Vector2(r,y))
  const geo=new THREE.LatheGeometry(prof,segs)
  const pos=geo.attributes.position
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i)
    const a=Math.atan2(z,x)
    const cupMask=ease(.36, .54, y)
    // Gentle stem S-bend + scalloped bioluminescent gill rim
    const bend=0.035*Math.sin(y*4.5)
    const scallop=1+0.08*cupMask*Math.cos(a*7)
    pos.setXYZ(i,x*scallop+bend,y+0.012*cupMask*Math.sin(a*7),z*scallop)
  }
  geo.computeVertexNormals()
  return geo
}

function tendrils(low: boolean, rng: () => number) {
  const count = low ? 4 : 7, steps = low ? 8 : 14, tubes = []
  for (let i = 0; i < count; i++) {
    const base = i / count * TAU + rng() * .35, points = []
    for (let s = 0; s <= steps; s++) {
      const q = s / steps, r = mix(.06, radius * (.78 + .2 * rng()), q)
      const a = base + .28 * Math.sin(q * 5.2 + i * 1.7)
      const y = .024 + .026 * Math.sin(q * TAU) * (1 - q * .6)
      points.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r))
    }
    tubes.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), steps * 2, .014, low ? 4 : 6))
  }
  const net = mergeGeometries(tubes)
  for (const tube of tubes) tube.dispose()
  return net
}

function bell(low: boolean) {
  const geo = new THREE.SphereGeometry(.055, low ? 7 : 12, low ? 6 : 10)
  const p = geo.attributes.position
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i), flare = y < 0 ? 1.25 : 1
    p.setXYZ(i, p.getX(i) * flare, y * (y < 0 ? 1.65 : .95), p.getZ(i) * flare)
  }
  geo.computeVertexNormals()
  return geo
}

function motes(count: number, rng: () => number) {
  const base = new THREE.PlaneGeometry(), geo = new THREE.InstancedBufferGeometry()
  geo.setIndex(base.index)
  geo.setAttribute('position', base.attributes.position)
  geo.setAttribute('uv', base.attributes.uv)
  geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(Float32Array.from({length: count * 4}, rng), 4))
  geo.instanceCount = count
  return geo
}

export const inPond = (x: number, z: number) => Math.hypot((x - POND.x) / POND.rx, (z - POND.z) / POND.rz) < 1

export class SummerPond {
  readonly group = new THREE.Group()
  private readonly lights = new THREE.Group()
  private readonly bloom: LotusGrowth
  private readonly time = U(0)
  private readonly brightness = U(0)
  private readonly growth = U(0)
  private readonly move: (t: number, growth: number) => void
  private summer = 0
  private preview = 12
  private readonly objects: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>[] = []

  constructor(private readonly look: Look, direct: boolean, rich: number, private calm: boolean) {
    this.group.name = 'Wishing Isle · Summer pond'
    this.group.position.set(POND.x, POND.y, POND.z)
    this.bloom = new LotusGrowth(look, direct, rich, calm)
    this.group.add(this.lights, this.bloom.group)
    this.lights.scale.set(1.45, 1.2, 1.15)
    const rng = dice(48151), low = rich < .5
    const caps = low ? 6 : 11, count = calm ? 0 : Math.max(8, Math.round(44 * rich))
    const paint = (shader: Shader, shaft = false) => {
      const mat = loose(look, {
        direct, ...shader, extra: {
          uShadow: U(new THREE.Color(shaft ? 0x04181e : 0x052226)),
          uMid: U(new THREE.Color(shaft ? 0x148f7c : 0x1be3b2)),
          uHigh: U(new THREE.Color(shaft ? 0xd4fff0 : 0xffe89c)),
          uPondTime: this.time, uEnv: this.brightness, uGrowth: this.growth,
          uIntensity: U(shaft ? .32 : 1.75), uSeed: U(((shaft ? 48152 : 48151) % 997) * .137 + 1),
          uPulseRate: U(pulse), uRadius: U(shaft ? 1.85 : radius), uHeight: U(3.6), uClear: U(0),
        },
      })
      mat.forceSinglePass = true
      return shader === chaliceShader ? sharp(mat, direct) : mat
    }
    const add = <T extends THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>>(mesh: T, order: number) => {
      mesh.renderOrder = 46 + order
      mesh.frustumCulled = false
      this.lights.add(mesh)
      this.objects.push(mesh)
      return mesh
    }
    const web = new THREE.PlaneGeometry(radius * 2.2, radius * 2.2).rotateX(-Math.PI / 2).translate(0, .012, 0)
    add(new THREE.Mesh(web, paint(webShader)), 2)
    add(new THREE.Mesh(tendrils(low, rng), paint(rootShader)), 3)
    const cups = add(new THREE.InstancedMesh(chalice(low), paint(chaliceShader), caps), 5)
    // Reserve the middle of the network for the pink lotus. The small cups live on its rim.
    const hosts = Array.from({ length: caps }, (_, i) => {
      const a = i / caps * TAU + rng() * .42, dist = mix(1.06, radius * .87, (i * .618034) % 1)
      return { x: Math.cos(a) * dist, z: Math.sin(a) * dist, tilt: (rng() - .5) * .22,
        yaw: rng() * TAU, scale: .61 + .62 * rng(), phase: rng() * TAU, delay: .06 + .28 * dist / radius }
    })
    const spores = count ? add(new THREE.InstancedMesh(bell(low), paint(sporeShader), count), 6) : null
    const seeds = Array.from({length: count}, (_, i) => {
      const host = hosts[i % caps]
      return { x: host.x + (rng() - .5) * .24, z: host.z + (rng() - .5) * .24, y: .38 * host.scale,
        rise: .85 + 1.45 * rng(), phase: rng(), r: .08 + .24 * rng(), hz: .8 + 1.4 * rng(), size: .65 + .75 * rng() }
    })
    if (!low && !calm) {
      const cone = new THREE.CylinderGeometry(.45, 1.25, 1, 28, 4, true).translate(0, .5, 0)
      add(new THREE.Mesh(cone, paint(coneShader, true)), 3).rotation.z = 16 * Math.PI / 180
      add(new THREE.Mesh(motes(28, rng), paint(moteShader, true)), 5).rotation.z = 16 * Math.PI / 180
    }

    const dummy = new THREE.Object3D()
    this.move = (t, growth) => {
      for (const [i, c] of hosts.entries()) {
        const breath = 1 + .07 * Math.sin(t * pulse * 3.2 + c.phase)
        const sc = Math.max(.0001, c.scale * ease(c.delay, c.delay + .34, growth))
        dummy.position.set(c.x, 0, c.z)
        dummy.rotation.set(c.tilt, c.yaw, .05 * Math.sin(t * 1.4 + c.phase))
        dummy.scale.set(sc * breath, sc * (2 - breath), sc * breath)
        dummy.updateMatrix()
        cups.setMatrixAt(i, dummy.matrix)
      }
      cups.instanceMatrix.needsUpdate = true
      if (!spores) return
      const wind = look.uWind.value
      for (const [i, sp] of seeds.entries()) {
        const cycle = (t * .22 * pulse + sp.phase) % 1
        const a = cycle * TAU * sp.hz + sp.phase * TAU
        const drift = .16 * wind.z * cycle * sp.rise
        dummy.position.set(sp.x + Math.cos(a) * sp.r + wind.x * drift, sp.y + cycle * sp.rise, sp.z + Math.sin(a) * sp.r + wind.y * drift)
        dummy.rotation.set(.15 * Math.sin(a), a, .15 * Math.cos(a))
        dummy.scale.setScalar(Math.max(.0001, sp.size * Math.sin(cycle * Math.PI) * growth * .69))
        dummy.updateMatrix()
        spores.setMatrixAt(i, dummy.matrix)
      }
      spores.instanceMatrix.needsUpdate = true
    }
  }

  play() {
    this.preview = 0
    this.bloom.play()
  }

  update(dt: number, summer: boolean, hidden: boolean) {
    this.summer = THREE.MathUtils.clamp(this.summer + (summer ? dt : -dt) * .46, 0, 1)
    this.preview = Math.min(12, this.preview + dt)
    this.group.visible = !hidden
    const showing = this.preview < 12
    const season = Math.max(this.summer, showing ? 1 - ease(9.5, 12, this.preview) : 0)
    this.bloom.update(dt, season)
    const growth = showing ? ease(0, 2.25, this.preview) * season : season
    this.lights.visible = growth > .001
    if (hidden || !this.lights.visible) return
    this.time.value += dt * (this.calm ? .16 : 1)
    this.growth.value = growth
    this.brightness.value = growth * mix(showing ? .8 : .36, 1, this.look.uNight.value)
    this.move(this.time.value, growth)
  }

  glow(lamps: Lamp[], dark: number) {
    if (!this.group.visible || !this.lights.visible || dark < .05) return
    const pulseGlow = .5 + .5 * Math.sin(this.time.value * pulse * 3.2)
    lamps.push({ x: POND.x, z: POND.z, r: 6, color: [.16, .95, .68], power: dark * (.32 + .10 * pulseGlow) * this.brightness.value })
  }

  dispose() {
    this.group.removeFromParent()
    this.bloom.dispose()
    for (const o of this.objects) {
      o.geometry.dispose()
      o.material.dispose()
      if (o instanceof THREE.InstancedMesh) o.dispose()
    }
    this.lights.clear()
    this.objects.length = 0
  }
}
