// What the gods of the seasons let fall over the town: petals, leaves of gold and snow that glitters. Every piece turns over
// in the air as a thing of its own; all of it is worked out on the graphics card.
import * as THREE from 'three'
import { dice, TREE } from '../world'
import { loose } from './loose'
import type { Look } from './look'

export type Falling = 'petal' | 'ginkgo' | 'snow' | 'spark' | 'gold'
const KINDS: Readonly<Record<Falling, number>> = { petal: 0, ginkgo: 1, snow: 2, spark: 3, gold: 4 }
const quad = () => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g }
/** Four numbers of its own for every piece. */
const owned = (n: number, seed: number) => { const roll = dice(seed), v = new Float32Array(n * 4); for (let i = 0; i < v.length; i++) v[i] = roll(); return new THREE.InstancedBufferAttribute(v, 4) }

const TURN = /* glsl */`
  mat3 about(vec3 a, float t) { float c = cos(t), s = sin(t), k = 1. - c; return mat3(a.x * a.x * k + c, a.x * a.y * k + a.z * s, a.x * a.z * k - a.y * s, a.x * a.y * k - a.z * s, a.y * a.y * k + c, a.y * a.z * k + a.x * s, a.x * a.z * k + a.y * s, a.y * a.z * k - a.x * s, a.z * a.z * k + c); }`
/** Shape, colour and light of one piece. `vSoft` blurs whatever is right before the lens. */
const PIECE = /* glsl */`
  varying vec2 vP; varying vec3 vNorm, vAt; varying vec4 vOwn; varying float vA, vSoft;
  void main() {
    if (vA < .004) discard; vec2 p = vP;
    #if KIND == 3
      // A spark: a point of light with a soft glow round it.
      float d = length(p); if (d > 1.) discard; float beat = .65 + .35 * sin(uTime * (1.6 + 2.4 * vOwn.x) + vOwn.y * 40.); show(mix(uAura, vec3(1.5, 1.3, .8), vOwn.z * .5) * (exp(-d * d * 9.) * .75 + smoothstep(.2, .06, d) * 1.6) * (1. - d) * vA * beat * mix(1., .4, vSoft), 0.); return;
    #endif
    vec3 n = normalize(vNorm), eye = normalize(cameraPosition - vAt), col; if (dot(n, eye) < 0.) n = -n; float a, blur = mix(max(length(fwidth(vP)) * .8, .03), .55, vSoft), facing = max(dot(n, uSun), 0.), through = max(dot(-n, uSun), 0.), flash = pow(max(dot(reflect(-eye, n), uSun), 0.), 18.);
    #if KIND == 0
      // A cherry petal: broad and notched at the tip, a deeper pink towards its foot.
      float y = p.y * .5 + .5, wide = sqrt(max(0., 1. - pow(abs(y * 1.86 - 1.06), 2.2))) * (.42 + .36 * y); a = smoothstep(0., blur, wide - abs(p.x)) * smoothstep(0., blur, .985 - .17 * exp(-p.x * p.x * 60.) - y);
      col = mix(vec3(.95, .34, .48), vec3(1., .78, .82), smoothstep(-.1, .8, y + (vOwn.x - .5) * .7)); col = mix(col, vec3(1., .94, .93), step(.72, vOwn.y) * .6); col *= .93 + .07 * sin(p.x * 26. / (.4 + y));
      col *= uSky * .95 + uSunCol * (.16 + .5 * facing + .34 * through) + .1; col += uSunCol * flash * .16;
    #elif KIND == 1
      // A ginkgo leaf: a fan with a wavy rim and one deep notch on a long stalk.
      vec2 q = p - vec2(0., -.52); float ang = atan(q.x, q.y), r = length(q), rim = 1.36 - .1 * abs(sin(ang * 6.5 + vOwn.x * 9.)) - .52 * exp(-ang * ang * 130.) - .2 * ang * ang; a = max(smoothstep(0., blur, 1.02 - abs(ang)) * smoothstep(0., blur, rim - r) * step(.0, q.y), smoothstep(blur + .035, .03, abs(p.x + .08 * sin(p.y * 4.))) * step(p.y, -.5) * step(-.99, p.y));
      float veins = .88 + .12 * sin(ang * 58.); col = mix(vec3(1., .62, .06), vec3(1., .82, .22), smoothstep(.2, 1.2, r + (vOwn.y - .5) * .8)) * veins; col = mix(col, vec3(.75, .72, .16), smoothstep(.5, .0, r) * .35);
      col *= uSky * .8 + uSunCol * (.16 + .52 * facing + .46 * through) + .06; col += vec3(1.5, 1.1, .5) * uSunCol * flash * .75;
    #elif KIND == 4
      // A scrap of gold leaf: hardly there, until it turns into the sun.
      a = smoothstep(1., 1. - blur * 2., length(p * vec2(1.7 + vOwn.z, 1.)) + .22 * sin(atan(p.y, p.x) * 3. + vOwn.x * 9.)); float glint = pow(abs(sin(uTime * (1. + vOwn.x * 1.6) + vOwn.y * 40.)), 10.); a *= .3 + .7 * glint; col = vec3(1., .52, .07) * (uSky * .5 + uSunCol * (.2 + .4 * facing)) + vec3(1.3, .95, .36) * (glint * .7 + flash * .6);
    #else
      // A crystal with six arms. From afar only its flashes are left.
      float ang = atan(p.y, p.x), r = length(p), arm = abs(mod(ang + .5236, 1.0472) - .5236), x = r * cos(arm), y = r * sin(arm), star = smoothstep(blur + .05, .02, y) * step(x, .96), twig = smoothstep(blur + .05, .02, abs(y - (x - .42) * .8)) * step(.42, x) * step(x, .72) + smoothstep(blur + .05, .02, abs(y - (x - .68) * .8)) * step(.68, x) * step(x, .86);
      float far = smoothstep(.1, .5, length(fwidth(vP))); a = mix(clamp(star + twig + exp(-r * r * 9.) * .5, 0., 1.), exp(-r * r * 3.2), max(far, vSoft)); float glint = pow(abs(sin(uTime * (1.2 + vOwn.x * 2.) + vOwn.y * 40.)), 14.);
      col = mix(vec3(.72, .86, 1.), vec3(.95, .9, 1.), vOwn.z) * (uSky * 1.5 + uSunCol * .55 + .1) + mix(vec3(.7, 1., 1.3), vec3(1.2, .9, 1.4), vOwn.w) * glint * (1.1 + 1.6 * flash);
    #endif
    a *= vA; if (a < .01) discard; lay(col, a, mix(1., .75, vSoft));
  }`
const PASS = /* glsl */`
  attribute vec4 own; varying vec2 vP; varying vec3 vNorm, vAt; varying vec4 vOwn; varying float vA, vSoft; ${TURN}
  uniform vec4 uFace;
  uniform float uMuch, uLeast;
  void put(vec3 at, vec3 up, float tumble, float flat_, float size) {
    // Pieces far away are drawn a little larger, so that none of them falls between two pixels.
    float far = distance(cameraPosition, at); size = max(size, far * uLeast * (.75 + .5 * own.w)); vec3 axis = normalize(vec3(own.x - .5, (own.y - .5) * .5, own.z - .5) + .001); mat3 m = about(axis, tumble); vec3 n = m * vec3(0., 0., 1.), u = m * vec3(1., 0., 0.), v = m * vec3(0., 1., 0.);
    // Soften a whole petal as it passes between the lens and the face. Compare angular sizes in camera space.
    if (uFace.w > 0.) {
      vec3 face = (viewMatrix * vec4(uFace.xyz, 1.)).xyz, p = (viewMatrix * vec4(at, 1.)).xyz;
      if (face.z < p.z && p.z < -.01) {
        float gap = distance(face.xy / face.z, p.xy / p.z), radius = uFace.w / -face.z + size / -p.z;
        vA *= mix(.08, 1., smoothstep(radius * .85, radius * 1.7, gap));
      }
    }
    if (flat_ > 0.) { vec3 a = normalize(cross(up, vec3(own.x - .5, .1, own.y - .5))); u = normalize(mix(u, a, flat_)); v = normalize(mix(v, cross(up, a), flat_)); n = normalize(mix(n, up, flat_)); }
    vP = position.xy; vNorm = n; vOwn = own; vec3 w = at + (u * position.x + v * position.y) * size; vAt = w; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);
  }`

/** Zhuming's fireflies. Some hover in grass, others climb in a loose spiral past the roofs.
 * The same swarm on a smaller scale is the gift left behind on clear nights. */
export class Fireflies {
  readonly mesh: THREE.Mesh
  readonly much = { value: 0 }
  readonly span = { value: new THREE.Vector3(58, 37, 37) }
  constructor(look: Look, n: number, direct: boolean, seed: number, calm = false) {
    const g = quad(); g.setAttribute('own', owned(n, seed)); g.instanceCount = n
    this.mesh = new THREE.Mesh(g, loose(look, {
      direct, extra: { uMuch: this.much, uSpan: this.span, uPace: { value: calm ? .32 : 1 } },
      vertex: /* glsl */`
        attribute vec4 own;
        uniform float uMuch, uPace; uniform vec3 uSpan; uniform vec4 uFace;
        varying vec2 vP; varying vec4 vC;
        void main() {
          float t = uTime * uPace, id = fract(own.x * 7.31 + own.w);
          // Short flights are brightest at the edge of the meadow. The tallest ones light up last.
          float height = mix(.075, 1., smoothstep(.24, .8, own.w));
          float cycle = fract(own.z + t * mix(.028, .057, own.y));
          float threshold = id * .7 + cycle * height * .3;
          float lit = smoothstep(threshold, threshold + .14, uMuch * 1.14);
          lit *= smoothstep(0., .12, cycle) * (1. - smoothstep(.85, 1., cycle));
          if (lit < .002) { gl_Position = vec4(2., 2., 2., 1.); return; }
          vec2 spot = (own.xy * 2. - 1.) * uSpan.xz + vec2(0., 23. - uSpan.z);
          vec2 uv = (spot - uBox.xy) * uBox.zw;
          float ground = all(greaterThan(uv, vec2(0.))) && all(lessThan(uv, vec2(1.))) ? max(.02, texture2D(uAo, uv).g * 14. - 2.) : .02;
          float phase = own.w * 31. + t * (.55 + .35 * own.x);
          float rise = cycle * height * uSpan.y;
          vec3 at = vec3(spot.x, ground + .7 + rise, spot.y);
          at.xz += vec2(sin(phase) + .28 * sin(2.3 * phase), cos(phase * .86)) * (.65 + 1.15 * height);
          at.y += .36 * sin(phase * 1.54 + own.z * 35.);
          vec4 v = viewMatrix * vec4(at, 1.);
          float size = min(-v.z * .024, max(.54, -v.z * .0075)) * (.74 + .6 * fract(own.y * 41.));
          lit *= smoothstep(2., 12., -v.z);
          if (uFace.w > 0.) {
            vec3 face = (viewMatrix * vec4(uFace.xyz, 1.)).xyz;
            if (face.z < v.z && v.z < -.01) {
              float gap = distance(face.xy / face.z, v.xy / v.z), radius = uFace.w / -face.z + size / -v.z;
              lit *= smoothstep(.68 * radius, 1.65 * radius, gap);
            }
          }
          float pulse = .5 + .5 * sin(t * (1.6 + own.x * 1.2) + own.z * 43.);
          vec3 hue = mix(vec3(1.5, .82, .075), vec3(.8, 1.25, .18), smoothstep(.1, .83, own.z));
          vC = vec4(hue, lit * (.18 + .82 * pulse * pulse));
          vP = position.xy; v.xy += vP * size; gl_Position = projectionMatrix * v;
        }`,
      fragment: /* glsl */`
        varying vec2 vP; varying vec4 vC;
        void main() {
          float d = dot(vP, vP); if (d > 1.) discard;
          float core = exp(-d * 68.), haze = exp(-d * 5.) * (1. - d);
          show((mix(vC.rgb, vec3(1.4, 1.28, .58), .36) * core * 5. + vC.rgb * haze * .48) * vC.a, 0.);
        }`
    }))
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 61; this.mesh.visible = false
  }
  set(share: number) { this.much.value = share; this.mesh.visible = share > .004 }
  dispose() { this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose() }
}

/** A whole sky of it. The pieces keep their places in the world; whatever leaves the box on one side comes back on the other, so the box may follow the camera. */
export class Rain {
  readonly mesh: THREE.Mesh
  /** Share of the pieces that are in the air, middle and half size of the box, and how far the wind carries them. */
  readonly much = { value: 0 }; readonly at = { value: new THREE.Vector3(0, 22, 0) }; readonly half = { value: new THREE.Vector3(60, 22, 50) }; readonly blow = { value: new THREE.Vector3(.7, .3, .35) }; private readonly least = { value: .0012 }
  /** How far the wind has carried them by now. It is added up picture by picture: the wind changes, and nothing in the air may jump when it does. */
  private readonly gone = { value: new THREE.Vector2() }; private readonly time: { value: number }; private last = 0
  constructor(look: Look, kind: Falling, n: number, direct: boolean, options: { size: number; fall: number; seed: number }) {
    const g = quad(); g.setAttribute('own', owned(n, options.seed)); g.instanceCount = n; this.time = look.uTime
    this.mesh = new THREE.Mesh(g, loose(look, { direct, defines: { KIND: KINDS[kind] }, extra: { uMuch: this.much, uAt: this.at, uHalf: this.half, uBlow: this.blow, uGone: this.gone, uLeast: this.least, uSize: { value: options.size }, uFall: { value: options.fall } },
      vertex: /* glsl */`
        uniform vec3 uAt, uHalf, uBlow; uniform vec2 uGone; uniform float uSize, uFall; ${PASS}
        void main() {
          float quick = mix(.72, 1.38, own.w), t = uTime, high = uHalf.y * 2., y = uAt.y - uHalf.y + mod(own.z * 173. - t * uFall * quick - uAt.y + uHalf.y, high), down = uAt.y + uHalf.y - y; vec2 p = (own.xy * 2. - 1.) * uHalf.xz;
          // Everything leans with the wind, and slow gusts carry whole swarms along.
          float gust = nz(vec2(own.x * .3 + t * .011, own.y * .3)).r - .5; p += uGone + uBlow.xy * gust * 7. + vec2(sin(t * .95 * quick + own.x * 40.), cos(t * .8 * quick + own.y * 40.)) * .75;
          p = uAt.xz + mod(p - uAt.xz + uHalf.xz, uHalf.xz * 2.) - uHalf.xz; vec2 uv = (p - uBox.xy) * uBox.zw; bool in_ = uv.x > 0. && uv.x < 1. && uv.y > 0. && uv.y < 1.; float ground = in_ ? max(texture2D(uAo, uv).g * 14. - 2., -1.15) : -1.15, lies = clamp((ground - y) / 2.6, 0., 1.);
          vA = step(fract(own.w * 7.31 + own.x), uMuch) * smoothstep(0., 3., down) * (1. - lies) * step(ground - 2.6, y) * smoothstep(5., 11., distance(cameraPosition, vec3(p.x, y, p.y))); vSoft = 0.; if (vA < .004) { gl_Position = vec4(2., 2., 2., 1.); return; }
          put(vec3(p.x, max(y, ground + .05), p.y), vec3(0., 1., 0.), (t * (1.3 + own.y * 2.2) + own.x * 20.), smoothstep(0., .12, lies), uSize * (.72 + .6 * own.y));
        }`, fragment: PIECE })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 62; this.mesh.visible = false
  }
  /** `share` 0 to 1. Call it for every picture. */
  set(share: number) {
    const t = this.time.value, k = Math.min(.25, Math.max(0, t - this.last)) * 5, b = this.blow.value, h = this.half.value, d = this.gone.value; this.last = t; d.set((d.x + b.x * b.z * k) % (h.x * 2), (d.y + b.y * b.z * k) % (h.z * 2)); this.much.value = share; this.mesh.visible = share > .003
  }
  dispose() { this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose() }
}

/** A few large pieces that drift by right before the lens, far out of focus: they give the picture its depth. */
export class Close {
  readonly mesh: THREE.Mesh; readonly much = { value: 0 }
  constructor(look: Look, kind: Falling, n: number, direct: boolean, seed: number) {
    const g = quad(); g.setAttribute('own', owned(n, seed)); g.instanceCount = n
    this.mesh = new THREE.Mesh(g, loose(look, { direct, defines: { KIND: KINDS[kind] }, extra: { uMuch: this.much, uLeast: { value: 0 } },
      vertex: /* glsl */`${PASS}
        void main() {
          // In the space of the camera: they cross the picture from one side to the other.
          float deep = mix(7., 20., own.z), t = fract(uTime * mix(.05, .1, own.w) + own.y * 7.), tall = deep / projectionMatrix[1][1], wide = deep / projectionMatrix[0][0]; vec3 v = vec3(mix(-1.25, 1.25, fract(t * (.5 + own.x * .5) + own.x * 3.7)) * wide + sin(uTime * .8 + own.y * 30.) * .3, mix(1.25, -1.25, t) * tall, -deep);
          vec3 w = (inverse(viewMatrix) * vec4(v, 1.)).xyz; vA = uMuch * step(fract(own.x * 5.7), uMuch) * (.35 + .4 * own.w) * smoothstep(0., .12, t) * smoothstep(1., .88, t); vSoft = mix(1., .3, own.z); if (vA < .004) { gl_Position = vec4(2., 2., 2., 1.); return; } put(w, vec3(0., 1., 0.), uTime * (.7 + own.y) + own.x * 20., 0., deep * mix(.011, .02, own.w));
        }`, fragment: PIECE })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 70; this.mesh.visible = false
  }
  set(share: number) { this.much.value = share; this.mesh.visible = share > .01 }
  dispose() { this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose() }
}

/** What falls from the sleeves of a god along its way: it hangs in the air for a while, spreads and sinks. */
export class Wake {
  readonly mesh: THREE.Mesh; private readonly p = { value: -1 }; private readonly long = { value: 48 }; private readonly much = { value: 1 }; private readonly born: THREE.InstancedBufferAttribute; private key = ''
  constructor(look: Look, kind: Falling, private readonly n: number, direct: boolean, options: { size: number; seed: number; /** Seconds in the air. */ life: number; fall: number }) {
    const g = quad(); g.setAttribute('own', owned(n, options.seed)); this.born = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); g.setAttribute('born', this.born); g.instanceCount = n
    this.mesh = new THREE.Mesh(g, loose(look, { direct, defines: { KIND: KINDS[kind] }, extra: { uMuch: this.much, uP: this.p, uLong: this.long, uLeast: { value: .0013 }, uSize: { value: options.size }, uLife: { value: options.life }, uFall: { value: options.fall } },
      vertex: /* glsl */`
        attribute vec4 born; uniform float uP, uLong, uSize, uLife, uFall; ${PASS}
        void main() {
          float age = (uP - born.w) * uLong, life = uLife * mix(.6, 1.25, own.w); vA = uMuch * step(0., age) * smoothstep(0., .5, age) * smoothstep(life, life * .6, age); vSoft = 0.; if (vA < .004) { gl_Position = vec4(2., 2., 2., 1.); return; }
          float t = uTime, wide = 1. + 1.5 * sqrt(age); vec3 at = born.xyz + (own.xyz - .5) * wide * vec3(1.3, 1., 1.3); at.y -= uFall * age * mix(.5, 1.3, own.y) + .02 * age * age; at.xz += uWind.xy * (.25 + uWind.z) * age * .8 + vec2(sin(t * 1.1 + own.x * 40.), cos(t * .9 + own.y * 40.)) * .4 * min(1., age);
          put(at, vec3(0., 1., 0.), t * (1.5 + own.y * 2.) + own.x * 20., 0., uSize * (.65 + .7 * own.x));
        }`, fragment: PIECE })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 61; this.mesh.visible = false
  }
  /** Lays the pieces along the way. `spans` are the parts of the visit during which something is strewn. */
  lay(key: string, way: (p: number, out: THREE.Vector3) => void, spans: readonly (readonly [from: number, to: number])[], wide: number) {
    if (this.key === key) return; this.key = key; const all = spans.reduce((a, [from, to]) => a + to - from, 0), roll = dice(77), v = new THREE.Vector3()
    for (let i = 0; i < this.n; i++) { let rest = (i + roll()) / this.n * all, p = spans[0][0]; for (const [from, to] of spans) { p = from + Math.min(rest, to - from); if (rest <= to - from) break; rest -= to - from } way(p, v); const a = roll() * 6.28, r = Math.sqrt(roll()) * wide; this.born.setXYZW(i, v.x + (roll() - .7) * wide, v.y + Math.sin(a) * r * .7, v.z + Math.cos(a) * r, p) } this.born.needsUpdate = true
  }
  /** How far the visit has gone, and how many seconds all of it takes. */
  set(p: number, seconds: number, share = 1) { this.p.value = p; this.long.value = seconds; this.much.value = share; this.mesh.visible = p >= 0 && share > .01 }
  dispose() { this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose() }
}

/** A rising spiral round the great tree that in the end bursts over the whole town. */
export class Whirl {
  readonly mesh: THREE.Mesh; readonly much = { value: 0 }; /** Foot and height of the tree, and how far it has burst. */ readonly tree = { value: new THREE.Vector3(1, 12, 0) }
  constructor(look: Look, kind: Falling, n: number, direct: boolean, size: number, seed: number) {
    const g = quad(); g.setAttribute('own', owned(n, seed)); g.instanceCount = n
    this.mesh = new THREE.Mesh(g, loose(look, { direct, defines: { KIND: KINDS[kind] }, extra: { uMuch: this.much, uTree: this.tree, uLeast: { value: .0013 }, uSize: { value: size } },
      vertex: /* glsl */`
        uniform vec3 uTree; uniform float uSize; ${PASS}
        void main() {
          float t = uTime, up = fract(own.y + t * mix(.045, .08, own.w)), high = uTree.y, band = floor(own.z * 3.), r = high * (.2 + .34 * sin(min(up * 1.15, 1.) * 2.75)) * (1. + .28 * (fract(own.z * 3.) - .5)) + 1.2, a = band * 2.094 + up * 9.4 + t * .34 + (own.x - .5) * mix(.5, 1.5, own.w), out_ = uTree.z * (12. + 34. * own.w);
          vec3 p = vec3(${TREE.x.toFixed(1)} + cos(a) * (r + out_), uTree.x + up * high * 1.12 + uTree.z * (9. * own.x - 14. * uTree.z * own.w), ${TREE.z.toFixed(1)} + sin(a) * (r + out_)); p += vec3(sin(t * 1.3 + own.x * 40.), sin(t * 1.1 + own.y * 40.), cos(t * 1.2 + own.z * 40.)) * .4;
          vA = step(fract(own.w * 7.31 + own.x), uMuch) * smoothstep(0., .08, up) * smoothstep(1., .9, up) * smoothstep(1., .55, uTree.z); vSoft = 0.; if (vA < .004) { gl_Position = vec4(2., 2., 2., 1.); return; } put(p, vec3(0., 1., 0.), t * (1.4 + own.y * 1.5) + own.x * 20., 0., uSize * (.75 + .6 * own.y));
        }`, fragment: PIECE })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 62; this.mesh.visible = false
  }
  set(share: number, foot: number, high: number, burst: number) { this.much.value = share; this.tree.value.set(foot, high, burst); this.mesh.visible = share > .003 && burst < .995 }
  dispose() { this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose() }
}
