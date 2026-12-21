// Everything that flashes, flies or fades. Each kind lives in one ring buffer on the graphics card: the game writes a
// few numbers when something happens and the shader plays it out, so hundreds of deaths a second cost almost nothing.
import * as THREE from 'three'

type RGB = readonly [number, number, number]
export const TEAM: readonly [RGB, RGB] = [[.3, .62, 1], [1, .3, .2]]

/** A ring of instances or points whose entries are overwritten in turn. */
class Ring {
  next = 0
  private low = Infinity; private high = -1
  readonly attributes: Record<string, THREE.BufferAttribute> = {}
  constructor(readonly size: number, fields: Record<string, number>, instanced: boolean) {
    for (const [name, width] of Object.entries(fields)) {
      const array = new Float32Array(size * width)
      this.attributes[name] = (instanced ? new THREE.InstancedBufferAttribute(array, width) : new THREE.BufferAttribute(array, width)).setUsage(THREE.DynamicDrawUsage)
    }
  }
  take() {
    const i = this.next
    this.next = (i + 1) % this.size
    this.low = Math.min(this.low, i); this.high = Math.max(this.high, i)
    return i
  }
  set(name: string, i: number, ...values: number[]) { (this.attributes[name].array as Float32Array).set(values, i * this.attributes[name].itemSize) }
  flush() {
    if (this.high < 0) return
    for (const attribute of Object.values(this.attributes)) {
      attribute.clearUpdateRanges(); attribute.addUpdateRange(this.low * attribute.itemSize, (this.high - this.low + 1) * attribute.itemSize); attribute.needsUpdate = true
    }
    this.low = Infinity; this.high = -1
  }
}

const SHARD = 0, GLOW = 1, SMOKE = 2
export type Mark = 'ring' | 'scorch' | 'burn' | 'frost' | 'rune' | 'splat' | 'beam' | 'flash'
const MARKS: Record<Mark, number> = { ring: 0, scorch: 1, burn: 2, frost: 3, rune: 4, splat: 5, beam: 6, flash: 7 }

export class Effects {
  readonly group = new THREE.Group()
  private readonly time = { value: 0 }
  private readonly scale = { value: 1 }
  private readonly bits = new Ring(7000, { position: 3, speed: 3, tone: 3, info: 4 }, false)
  private readonly darts = new Ring(1400, { from: 3, to: 3, tone: 3, info: 3 }, true)
  private readonly marks = new Ring(700, { spot: 4, tone: 3, info: 3 }, true)
  private readonly bolts: { mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; until: number }[] = []
  private readonly trash: { dispose(): void }[] = []
  /** Share of particles to keep; lower on slow machines. */
  richness = 1

  constructor() {
    // ---- particles
    const points = new THREE.BufferGeometry()
    for (const [name, attribute] of Object.entries(this.bits.attributes)) points.setAttribute(name, attribute)
    const dust = new THREE.ShaderMaterial({ uniforms: { uTime: this.time, uScale: this.scale }, transparent: true, depthWrite: false,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: `attribute vec3 speed; attribute vec3 tone; attribute vec4 info; uniform float uTime; uniform float uScale;
        varying vec3 vTone; varying float vT; varying float vKind; varying float vSpin;
        void main() {
          float age = uTime - info.x, t = age / info.y;
          vTone = tone; vT = t; vKind = floor(info.w); vSpin = position.x * 7.3 + age * 6.;
          float drag = vKind > 1.5 ? 1.4 : .9, gravity = vKind < .5 ? 11. : vKind < 1.5 ? 1.2 : -.7;
          vec3 p = position + speed * (1. - exp(-age * drag)) / drag;
          p.y = max(.06, p.y - .5 * gravity * age * age);
          float size = info.z * (vKind > 1.5 ? .6 + t * 1.5 : vKind > .5 ? 1. - t * .6 : 1. - t * t);
          gl_Position = t < 0. || t > 1. ? vec4(2., 2., 2., 1.) : projectionMatrix * viewMatrix * vec4(p, 1.);
          gl_PointSize = size * uScale;
        }`,
      fragmentShader: `varying vec3 vTone; varying float vT; varying float vKind; varying float vSpin;
        void main() {
          vec2 p = gl_PointCoord - .5;
          if (vKind < .5) {
            float c = cos(vSpin), s = sin(vSpin); p = mat2(c, -s, s, c) * p;
            if (max(abs(p.x), abs(p.y)) > .34) discard;
            float a = 1. - smoothstep(.75, 1., vT);
            gl_FragColor = vec4(vTone * (p.y > 0. ? .8 : 1.1) * a, a);
          } else if (vKind < 1.5) {
            float g = smoothstep(.5, 0., length(p)); g *= g * (1. - vT);
            gl_FragColor = vec4(vTone * g * 1.6, 0.);
          } else {
            float g = smoothstep(.5, .2, length(p)) * .42 * (1. - vT) * smoothstep(0., .12, vT);
            gl_FragColor = vec4(vTone * g, g);
          }
        }` })
    const cloud = new THREE.Points(points, dust)
    // ---- arrows and bolts: a short streak on an arc
    const streak = new THREE.InstancedBufferGeometry()
    streak.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3)); streak.setIndex([0, 1, 2, 0, 2, 3])
    for (const [name, attribute] of Object.entries(this.darts.attributes)) streak.setAttribute(name, attribute)
    const flight = new THREE.ShaderMaterial({ uniforms: { uTime: this.time, uScale: this.scale }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: `attribute vec3 from; attribute vec3 to; attribute vec3 tone; attribute vec3 info; uniform float uTime; varying vec3 vTone; varying float vAlong;
        vec3 at(float t) { vec3 p = mix(from, to, t); p.y += info.z * 4. * t * (1. - t); return p; }
        void main() {
          float t = (uTime - info.x) / info.y;
          vTone = tone; vAlong = position.x;
          if (t < 0. || t > 1.) { gl_Position = vec4(2., 2., 2., 1.); return; }
          float back = max(0., t - .62 / max(1., distance(from, to)));
          vec4 a = viewMatrix * vec4(at(back), 1.), b = viewMatrix * vec4(at(t), 1.);
          vec2 d = b.xy - a.xy; d = length(d) > .0001 ? normalize(d) : vec2(1., 0.);
          vec4 p = mix(a, b, position.x); p.xy += vec2(-d.y, d.x) * position.y * .05;
          gl_Position = projectionMatrix * p;
        }`,
      fragmentShader: 'varying vec3 vTone; varying float vAlong; void main() { gl_FragColor = vec4(mix(vTone * .8, vec3(1.), vAlong * .5), .25 + .75 * vAlong); }' })
    const arrows = new THREE.Mesh(streak, flight)
    // ---- marks on the ground
    const plate = new THREE.InstancedBufferGeometry()
    plate.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1], 3)); plate.setIndex([0, 2, 1, 0, 3, 2])
    for (const [name, attribute] of Object.entries(this.marks.attributes)) plate.setAttribute(name, attribute)
    const paint = new THREE.ShaderMaterial({ uniforms: { uTime: this.time }, transparent: true, depthWrite: false,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: `attribute vec4 spot; attribute vec3 tone; attribute vec3 info; uniform float uTime; varying vec2 vP; varying vec3 vTone; varying float vT; varying float vKind; varying float vSeed; varying float vAge;
        void main() {
          vAge = uTime - info.x; vT = vAge / info.y; vKind = info.z; vP = position.xz; vTone = tone; vSeed = spot.x * 3.7 + spot.z * 1.9;
          vec3 p = vec3(spot.x, spot.y, spot.z) + position * spot.w;
          gl_Position = vT < 0. || vT > 1. ? vec4(2., 2., 2., 1.) : projectionMatrix * viewMatrix * vec4(p, 1.);
        }`,
      fragmentShader: `uniform float uTime; varying vec2 vP; varying vec3 vTone; varying float vT; varying float vKind; varying float vSeed; varying float vAge;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
          return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y); }
        void main() {
          float r = length(vP), a = atan(vP.y, vP.x); vec3 c = vTone; float alpha = 0., glow = 0.;
          if (vKind < .5) { // shock ring
            float e = 1. - (1. - vT) * (1. - vT), w = .2 * (1. - vT) + .02;
            glow = smoothstep(w, 0., abs(r - e * .95)) * (1. - vT);
          } else if (vKind < 1.5) { // scorch
            float n = noise(vP * 3. + vSeed) * .45; alpha = smoothstep(.95, .3, r + n) * .5 * (1. - smoothstep(.6, 1., vT)); 
          } else if (vKind < 2.5) { // fire
            float n = noise(vP * 3.2 + vec2(vSeed, uTime * 2.2)), m = noise(vP * 7. - vec2(uTime * 3.1, vSeed));
            float f = smoothstep(1., .35, r + n * .35) * smoothstep(0., .1, vT) * (1. - smoothstep(.85, 1., vT));
            c = mix(vTone, vec3(1., .95, .6), m * f); glow = f * (.35 + m * .75); alpha = f * .35;
          } else if (vKind < 3.5) { // frost
            float n = noise(vP * 5. + vSeed), s = abs(sin(a * 3. + vSeed)); float f = smoothstep(1., .5, r + n * .3) * (1. - smoothstep(.6, 1., vT));
            c = mix(vTone, vec3(1.), step(.72, n + s * .2) * .7); alpha = f * .55; glow = f * .1;
          } else if (vKind < 4.5) { // rune circle
            float spin = a + uTime * .8, fade = smoothstep(0., .08, vT) * (1. - smoothstep(.75, 1., vT));
            float ring = smoothstep(.05, .01, abs(r - .93)) + smoothstep(.03, .005, abs(r - .74)) + step(.76, r) * step(r, .9) * step(.55, sin(spin * 18.)) * .7;
            float claw = smoothstep(.09, .03, abs(sin(spin * 1.5)) * r) * step(r, .72) * step(.2, r);
            glow = (ring + claw * .8) * fade; alpha = smoothstep(1., .9, r) * .18 * fade;
          } else if (vKind < 5.5) { // where somebody fell
            float n = noise(vP * 2.4 + vSeed) * .7; alpha = smoothstep(.95, .5, r + n) * .42 * (1. - smoothstep(.35, 1., vT));
          } else if (vKind < 6.5) { // rising light
            float f = 1. - vT; glow = smoothstep(1., .1, r) * f * .8;
          } else { // flash
            glow = smoothstep(1., 0., r) * (1. - vT) * (1. - vT) * 1.6;
          }
          if (alpha + glow < .004) discard;
          gl_FragColor = vec4(c * (alpha + glow), alpha);
        }` })
    const floor = new THREE.Mesh(plate, paint)
    for (const mesh of [cloud, arrows, floor]) mesh.frustumCulled = false
    floor.renderOrder = 2; arrows.renderOrder = 6; cloud.renderOrder = 7
    this.group.add(floor, arrows, cloud)
    this.trash.push(points, dust, streak, flight, plate, paint)
    // ---- lightning
    const spark = new THREE.ShaderMaterial({ uniforms: { uFade: { value: 1 }, uTone: { value: new THREE.Color(.6, .85, 1) } }, transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      vertexShader: 'attribute float across; varying float vA; void main() { vA = across; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }',
      fragmentShader: 'uniform float uFade; uniform vec3 uTone; varying float vA; void main() { float g = 1. - abs(vA); gl_FragColor = vec4(mix(uTone, vec3(1.), smoothstep(.55, .9, g)), smoothstep(0., .5, g) * uFade); }' })
    for (let i = 0; i < 10; i++) {
      const geometry = new THREE.BufferGeometry()
      geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(26 * 3), 3).setUsage(THREE.DynamicDrawUsage))
      geometry.setAttribute('across', new THREE.Float32BufferAttribute(Array.from({ length: 26 }, (_, k) => k % 2 ? 1 : -1), 1))
      const index: number[] = []
      for (let k = 0; k < 12; k++) index.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2)
      geometry.setIndex(index)
      const mesh = new THREE.Mesh(geometry, spark.clone())
      mesh.visible = false; mesh.frustumCulled = false; mesh.renderOrder = 8
      this.group.add(mesh); this.bolts.push({ mesh, until: 0 }); this.trash.push(geometry, mesh.material)
    }
    this.trash.push(spark)
  }

  get now() { return this.time.value }
  /** Advances the clock; `perMetre` is how many device pixels a metre covers. */
  update(dt: number, perMetre: number) {
    this.time.value += dt
    this.scale.value = perMetre
    for (const bolt of this.bolts) if (bolt.mesh.visible) {
      const left = bolt.until - this.time.value
      if (left <= 0) bolt.mesh.visible = false
      else bolt.mesh.material.uniforms.uFade.value = Math.min(1, left * 6) * (Math.random() < .25 ? .5 : 1)
    }
    this.bits.flush(); this.darts.flush(); this.marks.flush()
  }
  private bit(kind: number, x: number, y: number, z: number, vx: number, vy: number, vz: number, tone: RGB, life: number, size: number, delay = 0) {
    const i = this.bits.take()
    this.bits.set('position', i, x, y, z); this.bits.set('speed', i, vx, vy, vz); this.bits.set('tone', i, ...tone)
    this.bits.set('info', i, this.time.value + delay, life, size, kind)
  }
  private many(n: number) { const wanted = n * this.richness; return Math.floor(wanted) + (Math.random() < wanted % 1 ? 1 : 0) }

  shards(x: number, y: number, z: number, n: number, tone: RGB, speed: number, size: number, life = .55) {
    for (let k = this.many(n); k > 0; k--) {
      const a = Math.random() * 6.283, v = speed * (.4 + Math.random() * .8), dim = .75 + Math.random() * .5
      this.bit(SHARD, x, y, z, Math.cos(a) * v, speed * (.5 + Math.random() * .9), Math.sin(a) * v, [tone[0] * dim, tone[1] * dim, tone[2] * dim], life * (.7 + Math.random() * .6), size * (.7 + Math.random() * .7))
    }
  }
  glow(x: number, y: number, z: number, n: number, tone: RGB, speed: number, size: number, life = .5, delay = 0) {
    for (let k = this.many(n); k > 0; k--) {
      const a = Math.random() * 6.283, v = speed * Math.sqrt(Math.random())
      this.bit(GLOW, x + Math.cos(a) * size * .1, y, z + Math.sin(a) * size * .1, Math.cos(a) * v, speed * (Math.random() * .9), Math.sin(a) * v, tone, life * (.6 + Math.random() * .8), size * (.6 + Math.random() * .8), delay * Math.random())
    }
  }
  smoke(x: number, y: number, z: number, n: number, tone: RGB, spread: number, size: number, life = 1.4) {
    for (let k = this.many(n); k > 0; k--) {
      const a = Math.random() * 6.283, v = spread * Math.random()
      this.bit(SMOKE, x + Math.cos(a) * v * .5, y + Math.random() * .4, z + Math.sin(a) * v * .5, Math.cos(a) * v, .5 + Math.random() * .9, Math.sin(a) * v, tone, life * (.7 + Math.random() * .6), size * (.7 + Math.random() * .6), Math.random() * .15)
    }
  }
  /** A stream of sparks from one point to another, for breath and flame towers. */
  stream(x: number, y: number, z: number, tx: number, ty: number, tz: number, n: number, tone: RGB, size: number, seconds: number, wide = 1) {
    for (let k = this.many(n); k > 0; k--) {
      const life = seconds * (.7 + Math.random() * .5), jitter = wide * (Math.random() - .5) * 2, jz = wide * (Math.random() - .5) * 2
      // Undo the drag the shader applies so the sparks arrive.
      const reach = (1 - Math.exp(-life * .9)) / .9
      this.bit(GLOW, x, y, z, (tx + jitter - x) / reach, (ty - y + .6 * life * life) / reach, (tz + jz - z) / reach, tone, life, size * (.6 + Math.random() * .8), Math.random() * .22)
    }
  }
  /** Light drifting upwards from a circle, for blessings and new buildings. */
  motes(x: number, z: number, r: number, n: number, tone: RGB, size = .5, life = 1.1) {
    for (let k = this.many(n); k > 0; k--) {
      const a = Math.random() * 6.283, d = r * Math.sqrt(Math.random())
      this.bit(GLOW, x + Math.cos(a) * d, .2, z + Math.sin(a) * d, 0, 2 + Math.random() * 3, 0, tone, life * (.6 + Math.random() * .7), size * (.6 + Math.random() * .7), Math.random() * .35)
    }
  }
  dart(x: number, y: number, z: number, tx: number, ty: number, tz: number, tone: RGB, seconds: number, arc: number) {
    const i = this.darts.take()
    this.darts.set('from', i, x, y, z); this.darts.set('to', i, tx, ty, tz); this.darts.set('tone', i, ...tone); this.darts.set('info', i, this.time.value, seconds, arc)
  }
  mark(kind: Mark, x: number, z: number, r: number, tone: RGB, seconds: number, y = .06, delay = 0) {
    const i = this.marks.take()
    this.marks.set('spot', i, x, y, z, r); this.marks.set('tone', i, ...tone); this.marks.set('info', i, this.time.value + delay, seconds, MARKS[kind])
  }
  lightning(x: number, y: number, z: number, tx: number, ty: number, tz: number, seconds = .26, wide = .16) {
    const bolt = this.bolts.find(b => !b.mesh.visible) ?? this.bolts[0], at = bolt.mesh.geometry.attributes.position as THREE.BufferAttribute
    for (let k = 0; k <= 12; k++) {
      const t = k / 12, bend = k && k < 12 ? .75 : 0, w = wide * (1.3 - t * .6)
      const px = x + (tx - x) * t + (Math.random() - .5) * bend * 2, py = y + (ty - y) * t + (Math.random() - .5) * bend * .6, pz = z + (tz - z) * t + (Math.random() - .5) * bend
      at.setXYZ(k * 2, px - w, py, pz); at.setXYZ(k * 2 + 1, px + w, py, pz)
    }
    at.needsUpdate = true
    bolt.mesh.visible = true; bolt.until = this.time.value + seconds
  }
  dispose() { this.trash.forEach(item => item.dispose()) }
}
