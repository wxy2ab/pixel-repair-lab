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
/** Bolts and twigs of lightning that can flash at once, and the kinks in each. */
const BOLTS = 200, JOINTS = 22
export type Mark = 'ring' | 'scorch' | 'burn' | 'frost' | 'rune' | 'splat' | 'beam' | 'flash'
const MARKS: Record<Mark, number> = { ring: 0, scorch: 1, burn: 2, frost: 3, rune: 4, splat: 5, beam: 6, flash: 7 }

export class Effects {
  readonly group = new THREE.Group()
  private readonly time = { value: 0 }
  private readonly scale = { value: 1 }
  private readonly bits = new Ring(7000, { position: 3, speed: 3, tone: 3, info: 4 }, false)
  private readonly darts = new Ring(1400, { from: 3, to: 3, tone: 3, info: 3 }, true)
  private readonly marks = new Ring(700, { spot: 4, tone: 3, info: 3 }, true)
  private readonly forks = new Ring(BOLTS * JOINTS * 2, { position: 3, ahead: 3, tone: 3, info: 4 }, false)
  private readonly pillars = new Ring(90, { spot: 4, tone: 3, info: 3 }, true)
  private readonly rubble = new Ring(420, { from: 3, speed: 3, tone: 3, info: 4 }, true)
  private readonly trash: { dispose(): void }[] = []
  /** Share of particles to keep; lower on slow machines. */
  richness = 1
  /** Reduced motion: nothing is thrown about. */
  still = false

  constructor() {
    // ---- particles
    const points = new THREE.BufferGeometry()
    for (const [name, attribute] of Object.entries(this.bits.attributes)) points.setAttribute(name, attribute)
    const dust = new THREE.ShaderMaterial({ uniforms: { uTime: this.time, uScale: this.scale }, transparent: true, depthWrite: false,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: `attribute vec3 speed; attribute vec3 tone; attribute vec4 info; uniform float uTime; uniform float uScale;
        varying vec3 vTone; varying float vT; varying float vKind; varying float vSpin; varying float vSeed;
        void main() {
          float age = uTime - info.x, t = age / info.y;
          vTone = tone; vT = t; vKind = floor(info.w); vSpin = position.x * 7.3 + age * 6.; vSeed = position.x * 5.1 + position.z * 3.3 + info.x * 9.;
          float drag = vKind > 1.5 ? 1.4 : .9, gravity = vKind < .5 ? 11. : vKind < 1.5 ? 1.2 : -.7;
          vec3 p = position + speed * (1. - exp(-age * drag)) / drag;
          p.y = max(.06, p.y - .5 * gravity * age * age);
          float size = info.z * (vKind > 1.5 ? .6 + t * 1.5 : vKind > .5 ? 1. - t * .6 : 1. - t * t);
          gl_Position = t < 0. || t > 1. ? vec4(2., 2., 2., 1.) : projectionMatrix * viewMatrix * vec4(p, 1.);
          gl_PointSize = size * uScale;
        }`,
      fragmentShader: `varying vec3 vTone; varying float vT; varying float vKind; varying float vSpin; varying float vSeed;
        void main() {
          vec2 p = gl_PointCoord - .5;
          if (vKind < .5) {
            float c = cos(vSpin), s = sin(vSpin); p = mat2(c, -s, s, c) * p;
            if (max(abs(p.x), abs(p.y)) > .34) discard;
            float a = 1. - smoothstep(.75, 1., vT);
            gl_FragColor = vec4(vTone * (p.y > 0. ? .8 : 1.1) * a, a);
          } else if (vKind < 1.5) {
            // Light that covers a little as well: a dense stream keeps its colour instead of burning out to white.
            float g = smoothstep(.5, 0., length(p)); g *= g * (1. - vT);
            gl_FragColor = vec4(vTone * g * 1.5, g * .62);
          } else {
            // A puff with a ragged rim, lit from the upper left like everything else on the field.
            float n = sin(p.x * 13. + vSeed) * sin(p.y * 11. - vSeed * 1.7) * .07 + sin((p.x + p.y) * 21. + vSeed * 3.1) * .025;
            float g = smoothstep(.5, .17, length(p) + n) * .46 * (1. - vT) * smoothstep(0., .12, vT);
            gl_FragColor = vec4(vTone * (.98 - (p.x * .45 + p.y) * .6) * g, g);
          }
        }` })
    const cloud = new THREE.Points(points, dust)
    // ---- arrows and bolts: a short streak on an arc
    const streak = new THREE.InstancedBufferGeometry()
    streak.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3)); streak.setIndex([0, 1, 2, 0, 2, 3])
    for (const [name, attribute] of Object.entries(this.darts.attributes)) streak.setAttribute(name, attribute)
    const flight = new THREE.ShaderMaterial({ uniforms: { uTime: this.time, uScale: this.scale }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: `attribute vec3 from; attribute vec3 to; attribute vec3 tone; attribute vec3 info; uniform float uTime; uniform float uScale; varying vec3 vTone; varying float vAlong;
        vec3 at(float t) { vec3 p = mix(from, to, t); p.y += info.z * 4. * t * (1. - t); return p; }
        void main() {
          float t = (uTime - info.x) / info.y;
          vTone = tone; vAlong = position.x;
          if (t < 0. || t > 1.) { gl_Position = vec4(2., 2., 2., 1.); return; }
          float back = max(0., t - .62 / max(1., distance(from, to)));
          vec4 a = viewMatrix * vec4(at(back), 1.), b = viewMatrix * vec4(at(t), 1.);
          vec2 d = b.xy - a.xy; d = length(d) > .0001 ? normalize(d) : vec2(1., 0.);
          vec4 p = mix(a, b, position.x); p.xy += vec2(-d.y, d.x) * position.y * max(.05, 1.2 / uScale) * (.35 + .65 * position.x);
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
      vertexShader: `attribute vec4 spot; attribute vec3 tone; attribute vec3 info; uniform float uTime; varying vec2 vP; varying vec3 vTone; varying float vT; varying float vKind; varying float vSeed; varying float vAge; varying float vSize;
        void main() {
          vSize = spot.w; vAge = uTime - info.x; vT = vAge / info.y; vKind = info.z; vP = position.xz; vTone = tone; vSeed = spot.x * 3.7 + spot.z * 1.9;
          vec3 p = vec3(spot.x, spot.y, spot.z) + position * spot.w;
          gl_Position = vT < 0. || vT > 1. ? vec4(2., 2., 2., 1.) : projectionMatrix * viewMatrix * vec4(p, 1.);
        }`,
      fragmentShader: `uniform float uTime; varying vec2 vP; varying vec3 vTone; varying float vT; varying float vKind; varying float vSeed; varying float vAge; varying float vSize;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
          return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y); }
        // Distance to the two nearest of some scattered points: thin where cells meet.
        float cracks(vec2 p) { vec2 i = floor(p), f = fract(p); float one = 9., two = 9.;
          for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec2 o = vec2(float(x), float(y)); float h = hash(i + o); vec2 d = o + vec2(h, fract(h * 57.3)) - f; float l = dot(d, d);
            if (l < one) { two = one; one = l; } else if (l < two) two = l; }
          return sqrt(two) - sqrt(one); }
        void main() {
          float r = length(vP), a = atan(vP.y, vP.x); vec3 c = vTone; float alpha = 0., glow = 0.;
          if (vKind < .5) { // shock ring: a crisp front with a wake, never wider than a metre and a half
            float e = 1. - (1. - vT) * (1. - vT), k = min(1., 7. / vSize), w = (.24 * (1. - vT) + .03) * k, d = e * .95 - r;
            float front = smoothstep(.035 * k + .012, 0., abs(d)), wake = d > 0. ? smoothstep(w, 0., d) : 0.;
            glow = (front * .85 + wake * wake * .5) * (1. - vT); alpha = glow * .6; c = mix(vTone, vec3(1.), front * .3);
          } else if (vKind < 1.5) { // scorch
            float n = noise(vP * 3. + vSeed) * .45; alpha = smoothstep(.95, .3, r + n) * .5 * (1. - smoothstep(.6, 1., vT)); 
          } else if (vKind < 2.5) { // fire
            // Tongues licking up the screen over a bed of embers.
            vec2 q = vP * 2.6 + vec2(vSeed, uTime * 1.7); q += (noise(q * 1.7 - uTime) - .5) * .9;
            float n = noise(q) * .62 + noise(q * 2.3 + vec2(0., uTime * 1.4)) * .38, f = smoothstep(1.02, .3, r + (n - .5) * .7) * smoothstep(0., .1, vT) * (1. - smoothstep(.85, 1., vT));
            float heat = smoothstep(.28, .78, n * (.55 + f * .75));
            c = mix(vTone * vec3(.55, .32, .3), vTone * 1.15, heat); c = mix(c, min(vec3(1.), vTone + vec3(.35, .42, .3)), smoothstep(.62, .95, heat)); alpha = f * (.42 + heat * .42); glow = f * heat * .22;
          } else if (vKind < 3.5) { // frost
            // The sheet of ice shoots outwards, cracked like a frozen pond.
            float n = noise(vP * 5. + vSeed), grown = min(1., vAge * 5.), f = smoothstep(1., .72, r / max(.01, grown) + n * .34) * (1. - smoothstep(.6, 1., vT));
            float line = smoothstep(.1, .015, cracks(vP * 3.1 + vSeed)); c = mix(vTone * vec3(.62, .8, .92), vec3(1.), line * .8 + step(.8, n) * .25); alpha = f * (.44 + line * .34); glow = f * line * .16;
          } else if (vKind < 4.5) { // rune circle
            // Two rings of script turning against each other around three curved talons. The hand that draws it takes a moment.
            float spin = a + uTime * .5, fade = 1. - smoothstep(.72, 1., vT), drawn = smoothstep(0., .22, vAge), hand = step(fract((a + 1.571) / 6.2832), drawn);
            float ring = smoothstep(.03, .006, abs(r - .955)) + smoothstep(.02, .004, abs(r - .79)) * .8 + smoothstep(.014, .003, abs(r - .3)) * .6;
            float cell = floor(spin * 5.73), part = fract(spin * 5.73), high = (r - .82) / .1;
            float script = step(0., high) * step(high, 1.) * step(.16, part) * step(part, .84) * step(.42, hash(vec2(cell, floor(high * 3.) + floor(part * 3.) * 7.)));
            float swirl = mod(a - uTime * .75 + r * 2.1, 2.0944) - 1.0472, talon = smoothstep(.016, 0., abs(swirl) * r - .115 * smoothstep(.76, .34, r)) * step(.34, r) * step(r, .75);
            glow = (ring * .8 + script * .6 + talon * .5) * hand * fade; alpha = glow * .55 + smoothstep(1., .9, r) * .2 * fade * drawn; c = mix(vTone, vec3(1.), .1 * ring);
          } else if (vKind < 5.5) { // where somebody fell
            float n = noise(vP * 2.4 + vSeed) * .7; alpha = smoothstep(.95, .5, r + n) * .42 * (1. - smoothstep(.35, 1., vT));
          } else if (vKind < 6.5) { // rising light
            float f = 1. - vT; glow = smoothstep(1., .1, r) * f * .8;
          } else if (vKind < 7.5) { // flash
            float g = smoothstep(1., 0., r) * (1. - vT) * (1. - vT); glow = g * .75; alpha = g * .7; c = mix(vTone, vec3(1.), g * g * .7);
          } else { // parallel hoof scrapes along the rider's actual heading
            vec2 d = vec2(cos(vKind - 12.), sin(vKind - 12.));
            float across = abs(dot(vP,vec2(-d.y,d.x))), along = abs(dot(vP,d));
            alpha = (1. - smoothstep(.035, .14, abs(across - .23))) * (1. - smoothstep(.45, .94, along)) * .5 * (1. - vT);
          }
          if (alpha + glow < .004) discard;
          gl_FragColor = vec4(c * (alpha + glow), alpha);
        }` })
    const floor = new THREE.Mesh(plate, paint)
    for (const mesh of [cloud, arrows, floor]) mesh.frustumCulled = false
    floor.renderOrder = 2; arrows.renderOrder = 6; cloud.renderOrder = 7
    this.group.add(floor, arrows, cloud)
    this.trash.push(points, dust, streak, flight, plate, paint)
    // ---- lightning: strips that face the camera whichever way they run, with a glow around a white core
    const strips = new THREE.BufferGeometry(), index: number[] = []
    for (const [name, attribute] of Object.entries(this.forks.attributes)) strips.setAttribute(name, attribute)
    for (let bolt = 0; bolt < BOLTS; bolt++) for (let k = 0; k < JOINTS - 1; k++) { const at = (bolt * JOINTS + k) * 2; index.push(at, at + 1, at + 2, at + 1, at + 3, at + 2) }
    strips.setIndex(index)
    const spark = new THREE.ShaderMaterial({ uniforms: { uTime: this.time, uScale: this.scale }, transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: `attribute vec3 ahead; attribute vec3 tone; attribute vec4 info; uniform float uTime; uniform float uScale; varying float vA; varying float vT; varying vec3 vTone; varying float vBlink;
        float hash(float n) { return fract(sin(n) * 43758.5453); }
        void main() {
          float age = uTime - info.x, t = age / info.y, beat = floor(uTime * 26.), wide = abs(info.z);
          vA = sign(info.z); vT = t; vTone = tone; vBlink = t < .3 || hash(beat * 7.7 + info.x * 31.) > .3 ? 1. : .35;
          if (t < 0. || t > 1.) { gl_Position = vec4(2., 2., 2., 1.); return; }
          vec4 p = viewMatrix * vec4(position, 1.); vec2 d = (viewMatrix * vec4(ahead, 0.)).xy; d = length(d) > .0001 ? normalize(d) : vec2(0., 1.);
          // It keeps writhing while it lasts; both ends stay where they are.
          p.xy += vec2(-d.y, d.x) * ((hash(beat + dot(position, vec3(3.1, 7.7, 5.3))) - .5) * .5 * info.w + vA * max(wide, 1.1 / uScale) * 5.);
          gl_Position = projectionMatrix * p;
        }`,
      fragmentShader: `varying float vA; varying float vT; varying vec3 vTone; varying float vBlink;
        void main() {
          float g = 1. - abs(vA), core = smoothstep(.76, .9, g), halo = g * g * g, fade = (1. - vT * vT) * vBlink;
          gl_FragColor = vec4((vTone * halo * .85 + mix(vTone, vec3(1.), .88) * core) * fade, (core * .8 + halo * .4) * fade);
        }` })
    const storm = new THREE.Mesh(strips, spark)
    // ---- columns of light: an open cylinder with streaks climbing its wall
    const wall = new THREE.CylinderGeometry(1, 1, 1, 36, 1, true).translate(0, .5, 0), rise = new THREE.InstancedBufferGeometry()
    rise.setAttribute('position', wall.attributes.position); rise.setAttribute('uv', wall.attributes.uv); rise.setIndex(wall.index)
    for (const [name, attribute] of Object.entries(this.pillars.attributes)) rise.setAttribute(name, attribute)
    const shine = new THREE.ShaderMaterial({ uniforms: { uTime: this.time }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: `attribute vec4 spot; attribute vec3 tone; attribute vec3 info; uniform float uTime; varying vec2 vUv; varying vec3 vTone; varying float vT; varying float vAge; varying float vGirth;
        void main() {
          vAge = uTime - info.x; vT = vAge / info.y; vUv = uv; vTone = tone; vGirth = floor(spot.w * 9. + .5);
          float up = 1. - exp(-vAge * 9.);
          vec3 p = vec3(spot.x, spot.y, spot.z) + vec3(position.x * spot.w, position.y * info.z * up, position.z * spot.w) * vec3(1. + .05 * position.y, 1., 1. + .05 * position.y);
          gl_Position = vT < 0. || vT > 1. ? vec4(2., 2., 2., 1.) : projectionMatrix * viewMatrix * vec4(p, 1.);
        }`,
      fragmentShader: `varying vec2 vUv; varying vec3 vTone; varying float vT; varying float vAge; varying float vGirth;
        float hash(float n) { return fract(sin(n * 91.7) * 43758.5453); }
        void main() {
          float lane = vUv.x * vGirth, id = floor(lane), h = hash(id + 3.), slide = fract(vUv.y * .8 - vAge * (.7 + h * 1.1) + h * 7.);
          float streak = smoothstep(.5, .1, abs(fract(lane) - .5)) * smoothstep(0., .55, slide) * smoothstep(1., .8, slide) * step(.3, h);
          float foot = smoothstep(.22, 0., vUv.y), fade = (1. - vUv.y) * (1. - vUv.y) * smoothstep(0., .06, vT) * (1. - smoothstep(.55, 1., vT));
          float g = (.2 + streak * .75 + foot * .35) * fade;
          gl_FragColor = vec4(mix(vTone, vec3(1.), streak * .35) * g, g * .5);
        }` })
    const lights = new THREE.Mesh(rise, shine)
    lights.frustumCulled = false; lights.renderOrder = 6; this.group.add(lights); this.trash.push(wall, rise, shine)
    // ---- rubble: blocks that tumble, bounce once and lie where they fell
    const block = new THREE.IcosahedronGeometry(.6), pile = new THREE.InstancedBufferGeometry()
    pile.setAttribute('position', block.attributes.position); pile.setAttribute('normal', block.attributes.normal)
    for (const [name, attribute] of Object.entries(this.rubble.attributes)) pile.setAttribute(name, attribute)
    const stone = new THREE.ShaderMaterial({ uniforms: { uTime: this.time },
      vertexShader: `attribute vec3 from; attribute vec3 speed; attribute vec3 tone; attribute vec4 info; uniform float uTime; varying vec3 vTone;
        const float G = 17.;
        vec3 spun(vec3 v, vec3 k, float a) { return v * cos(a) + cross(k, v) * sin(a) + k * dot(k, v) * (1. - cos(a)); }
        void main() {
          float age = uTime - info.x, rest = info.z * .4;
          if (age < 0. || age > info.y) { gl_Position = vec4(2., 2., 2., 1.); return; }
          float land = (speed.y + sqrt(speed.y * speed.y + 2. * G * max(0., from.y - rest))) / G, hop = .32 * (G * land - speed.y), up = min(max(0., age - land), 2. * hop / G);
          vec3 p = from + vec3(speed.x, 0., speed.z) * (min(age, land) + up * .5);
          p.y = age < land ? from.y + speed.y * age - .5 * G * age * age : rest + hop * up - .5 * G * up * up;
          vec3 axis = normalize(vec3(cos(info.w), .4, sin(info.w)));
          float turn = info.w * 3. + (min(age, land) + up) * (5. + fract(info.w * 7.) * 9.), size = info.z * (1. - smoothstep(.8, 1., age / info.y));
          vec3 n = spun(normal, axis, turn);
          vTone = tone * (.34 + .66 * max(0., dot(n, normalize(vec3(-.45, .82, .34)))));
          gl_Position = projectionMatrix * viewMatrix * vec4(p + spun(position * vec3(.55 + fract(info.w * 5.) * .5, .8, .8 + fract(info.w * 3.) * .7), axis, turn) * size, 1.);
        }`,
      fragmentShader: 'varying vec3 vTone; void main() { gl_FragColor = vec4(vTone, 1.); }' })
    const stones = new THREE.Mesh(pile, stone)
    storm.frustumCulled = stones.frustumCulled = false; storm.renderOrder = 8
    this.group.add(storm, stones); this.trash.push(strips, spark, block, pile, stone)
  }

  get now() { return this.time.value }
  /** Advances the clock; `perMetre` is how many device pixels a metre covers. */
  update(dt: number, perMetre: number) {
    this.time.value += dt
    this.scale.value = perMetre
    for (const ring of [this.bits, this.darts, this.marks, this.forks, this.pillars, this.rubble]) ring.flush()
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
  tracks(x: number, z: number, angle: number) {
    const i = this.marks.take()
    this.marks.set('spot', i, x, .061, z, .96); this.marks.set('tone', i, .22, .14, .12)
    this.marks.set('info', i, this.time.value, .85, 12 + angle)
  }
  /** A wall of light around a circle, for whatever has been raised, blessed or called. */
  column(x: number, z: number, r: number, high: number, tone: RGB, seconds: number, delay = 0) {
    if (this.still) return
    const i = this.pillars.take()
    this.pillars.set('spot', i, x, .08, z, r); this.pillars.set('tone', i, ...tone); this.pillars.set('info', i, this.time.value + delay, seconds, high)
  }
  /** Blocks thrown out of something that breaks. */
  chunks(x: number, y: number, z: number, n: number, tones: readonly RGB[], speed: number, size: number, life = 2.6, spread = 1) {
    for (let k = this.still ? 0 : this.many(n); k > 0; k--) {
      const i = this.rubble.take(), a = Math.random() * 6.283, v = speed * (.25 + Math.random() * .75), dim = .8 + Math.random() * .4, tone = tones[Math.floor(Math.random() * tones.length)]
      this.rubble.set('from', i, x + Math.cos(a) * spread * Math.random(), y * (.4 + Math.random() * .9), z + Math.sin(a) * spread * Math.random())
      this.rubble.set('speed', i, Math.cos(a) * v, speed * (.55 + Math.random() * .75), Math.sin(a) * v)
      this.rubble.set('tone', i, tone[0] * dim, tone[1] * dim, tone[2] * dim); this.rubble.set('info', i, this.time.value, life * (.7 + Math.random() * .6), size * (.5 + Math.random() * .9), Math.random() * 6.283)
    }
  }
  lightning(x: number, y: number, z: number, tx: number, ty: number, tz: number, seconds = .26, wide = .16, tone: RGB = [.42, .74, 1], delay = 0, twigs = 2) {
    const far = Math.hypot(tx - x, ty - y, tz - z), bend = far / JOINTS * .62, sway = Math.min(1.1, far * .055), path: [number, number, number][] = []
    // Kinks in proportion to the steps, on top of a slow sway: the bolt wanders and never folds back on itself.
    let bx = 0, by = 0, bz = 0
    for (let k = 0; k < JOINTS; k++) {
      const t = k / (JOINTS - 1), loose = Math.min(1, 6 * t, 6 * (1 - t))
      bx = bx * .82 + (Math.random() - .5) * sway; by = by * .82 + (Math.random() - .5) * sway * .5; bz = bz * .82 + (Math.random() - .5) * sway
      path.push([x + (tx - x) * t + (bx + (Math.random() - .5) * bend) * loose, y + (ty - y) * t + (by + (Math.random() - .5) * bend * .5) * loose, z + (tz - z) * t + (bz + (Math.random() - .5) * bend) * loose])
    }
    for (let k = 0; k < JOINTS; k++) for (const across of [-1, 1]) {
      const i = this.forks.take(), t = k / (JOINTS - 1), from = path[Math.max(0, k - 1)], to = path[Math.min(JOINTS - 1, k + 1)]
      this.forks.set('position', i, ...path[k]); this.forks.set('ahead', i, to[0] - from[0], to[1] - from[1], to[2] - from[2]); this.forks.set('tone', i, ...tone)
      this.forks.set('info', i, this.time.value + delay, seconds, across * wide * (1.25 - t * .6), k && k < JOINTS - 1 ? 1 : 0)
    }
    for (let n = 0; n < twigs && far > 2; n++) {
      const [px, py, pz] = path[3 + Math.floor(Math.random() * (JOINTS - 7))], a = Math.random() * 6.283, reach = Math.min(4, far * (.14 + Math.random() * .16))
      this.lightning(px, py, pz, px + (tx - x) / far * reach + Math.cos(a) * reach * .8, Math.max(.2, py + (ty - y) / far * reach), pz + (tz - z) / far * reach + Math.sin(a) * reach * .8, seconds * .75, wide * .5, tone, delay, 0)
    }
  }
  dispose() { this.trash.forEach(item => item.dispose()) }
}
