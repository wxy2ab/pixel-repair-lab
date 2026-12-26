// Real 3D bodies with walking legs, turning hulls and guns that kick back, one draw call per kind and level. The few really
// big ones are always drawn this way. Everybody else gets a body of their own as soon as a camera with depth comes close.
import * as THREE from 'three'
import { UNITS } from './content'
import { CAPACITY, FLY } from './crowd'
import type { Battle } from './engine'
import { RIG, SHEEN, type Kit, type Mood } from './kit'
import { faded, GROWTH, LEAN, SIZES, TEAM, TEAM_LIGHT, tintOf, type Fallen, type Lookout } from './sprites'

/** Bodies of one look that are drawn at most. */
const LIMIT = 512
/** From how close on a flat picture is not good enough, in metres. */
const NEAR = 30
/** Seconds: a walker has gone over, lies still, is under the ground; a flier comes down. */
const FALL = '.38', LIE = '.7', GONE = 1.6, DROP = .85
interface Troupe { geometry: THREE.InstancedBufferGeometry; shadow: THREE.Mesh; path: THREE.InstancedBufferAttribute; pose: THREE.InstancedBufferAttribute; mark: THREE.InstancedBufferAttribute; tint: THREE.InstancedBufferAttribute; n: number }

export class Bodies {
  readonly group = new THREE.Group()
  private readonly troupes = new Map<number, Troupe>()
  private readonly fall = new THREE.Vector2(...LEAN)
  private readonly uniforms: Record<string, { value: unknown }>
  private readonly paint: THREE.ShaderMaterial; private readonly shade: THREE.ShaderMaterial
  /** Heading, stride and pace of everybody, so turning, walking and halting stay smooth. */
  private readonly turn = new Float32Array(CAPACITY); private readonly walk = new Float32Array(CAPACITY); private readonly pace = new Float32Array(CAPACITY); private readonly born = new Uint16Array(CAPACITY)
  private readonly stages: Uint8Array
  /** Who is drawn here instead of as a picture. */
  readonly solid = new Uint8Array(CAPACITY)
  /** How far around the camera soldiers get bodies; shrinks when there are too many of them. */
  private reach = NEAR

  constructor(private readonly kit: Kit, light: Mood, private readonly most: number) {
    this.stages = Uint8Array.from({ length: UNITS.length * 4 }, (_, k) => kit.has(UNITS[k >> 2].id) ? kit.stageAt(UNITS[k >> 2].id, (k & 3) + 1) - 1 : 0)
    this.uniforms = { mixing: { value: 1 }, lean: { value: this.fall }, uTime: { value: 0 }, uClear: { value: 0 }, uTeams: { value: TEAM }, uLamps: { value: TEAM_LIGHT }, uSky: light.sky, uEarth: light.earth, uSunV: light.sun, uUp: light.up, uRim: light.rim }
    const place = `attribute vec4 skin; attribute vec3 pivot; attribute vec4 path; attribute vec4 pose; attribute vec4 mark; uniform float mixing; uniform float uTime; ${RIG}
      // pose: heading before and after, stride before and after. mark: last shot, height of a flier or pace of a walker, side and half of how far faded, size.
      // For the dead: when it happened, -1 for walkers and -2 for fliers.
      void body(out vec3 p, out vec3 n) {
        p = position; n = normal; float since = uTime - mark.x, high = mark.y > 1.5 ? mark.y : 0.; bool dead = mark.y < -.5;
        // Guns hang while walking and are held level while there is something to shoot at.
        rig(p, n, skin.w, pivot, uTime, mix(pose.z, pose.w, mixing), dead ? 0. : exp(-max(0., since) * 7.), 0., dead ? 1. : skin.w > 7.5 && skin.w < 8.5 ? smoothstep(1.2, 2.4, since) : high > 0. ? 1. : mark.y);
        p *= mark.w;
        if (dead) {
          // Walkers go over backwards or to one side and sink into the ground, fliers roll out of the sky.
          float own = fract(path.x * 3.7 + path.y * 5.3), t = min(1., since / ${FALL}), over = mark.y > -1.5 ? 1.45 * (1. - (1. - t) * (1. - t)) : 0., turn = own * 3.1416;
          if (mark.y < -1.5) { t = min(1., since / ${DROP}); p.xy = rigSpin(p.xy, t * t * 2.6 * sign(own - .5)); n.xy = rigSpin(n.xy, t * t * 2.6 * sign(own - .5)); p.yz = rigSpin(p.yz, -t * .7); high = ${FLY.toFixed(1)} * (1. - t * t); }
          else { p.xz = rigSpin(p.xz, turn); n.xz = rigSpin(n.xz, turn); p.yz = rigSpin(p.yz, over); n.yz = rigSpin(n.yz, over); p.xz = rigSpin(p.xz, -turn); n.xz = rigSpin(n.xz, -turn); p.y += .25 * mark.w * t - smoothstep(${LIE}, ${GONE}, since) * 2.2 * mark.w; }
        }
        float a = 1.5708 - mix(pose.x, pose.y, mixing); p.xz = rigSpin(p.xz, a); n.xz = rigSpin(n.xz, a);
        p.y += high + (high > 0. && !dead ? sin(uTime * 1.1 + path.x) * .22 : 0.); p.xz += mix(path.xy, path.zw, mixing);
      }`
    this.paint = new THREE.ShaderMaterial({ uniforms: this.uniforms,
      vertexShader: `attribute vec3 color; attribute vec4 tint; attribute float bulk; uniform float uClear; ${place} flat varying float vClose; varying vec3 vBase; varying vec4 vSkin; varying vec3 vN; varying float vHigh; flat varying float vSide; varying vec4 vTint; varying float vOver;
        void main() { vec3 p, n; body(p, n); vOver = p.y; vBase = color; vSkin = skin; vSide = mark.z; vHigh = position.y; vTint = tint;
          // Whoever passes right in front of a camera with depth fades instead of filling the picture, the big ones sooner.
          vec2 at = mix(path.xy, path.zw, mixing); vClose = uClear > 0. ? 1. - smoothstep(uClear * .62, uClear, -(viewMatrix * vec4(at.x, max(0., mark.y > 1.5 ? mark.y : 0.) + bulk * .7, at.y, 1.)).z / bulk) : 0.;
          vN = mat3(viewMatrix) * n; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
      fragmentShader: `varying vec3 vBase; varying vec4 vSkin; varying vec3 vN; varying float vHigh; flat varying float vSide; varying vec4 vTint; varying float vOver; uniform vec3 uTeams[3]; uniform vec3 uLamps[3]; uniform float uTime; flat varying float vClose;
        uniform vec3 uSky; uniform vec3 uEarth; uniform vec3 uSunV; uniform vec3 uUp; uniform vec3 uRim; ${SHEEN}
        void main() {
          // The ground hides nothing by itself, so whoever sinks into it is cut off here.
          if (vOver < -.06) discard;
          float gone = max(fract(vSide) * 2., vClose);
          if (gone > .01) { ivec2 g = ivec2(gl_FragCoord.xy) & 3; int k = (g.x ^ g.y) & 3; if ((float(((k & 1) << 3) | ((g.y & 1) << 2) | (k & 2) | (g.y >> 1)) + .5) / 16. < gone) discard; }
          int side = int(vSide); vec3 n = normalize(vN), base = vSkin.y > .01 ? (vSkin.x > .05 ? uLamps[side] : uTeams[side]) * vSkin.y : vBase;
          base *= .72 + .28 * smoothstep(0., .8, vHigh);
          vec3 lit = base * (max(0., dot(n, uSunV)) * 1.15 + mix(uEarth * 1.4, vec3(.52, .58, .72), .5 + .5 * dot(n, uUp))), c = pow(clamp(sheen(lit, base, n, vSkin.x, vSkin.z, uTime), 0., 1.), vec3(1. / 2.2));
          gl_FragColor = vec4(vTint.a < 0. ? c * mix(vec3(1.), .3 + vTint.rgb * 1.1, -vTint.a * .95) - vTint.rgb * vTint.a * .6 : mix(c, vTint.rgb, vTint.a), 1.);
        }` })
    // Their shadow is the body itself pressed flat along the light. The stencil sees to it that every spot is darkened once.
    this.shade = new THREE.ShaderMaterial({ uniforms: this.uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      stencilWrite: true, stencilRef: 1, stencilFunc: THREE.NotEqualStencilFunc, stencilZPass: THREE.ReplaceStencilOp,
      vertexShader: `${place} uniform vec2 lean; void main() { vec3 p, n; body(p, n); float high = max(0., p.y); gl_Position = projectionMatrix * viewMatrix * vec4(p.x + high * lean.x, .07, p.z + high * lean.y, 1.); }`,
      fragmentShader: 'void main() { gl_FragColor = vec4(.02, .015, .05, .42); }' })
  }
  private troupe(type: number, stage: number): Troupe {
    const key = type * 4 + stage, known = this.troupes.get(key)
    if (known) return known
    const mesh = this.kit.build(UNITS[type].id, stage + 1), geometry = new THREE.InstancedBufferGeometry(), field = (name: string) => { const own = new THREE.InstancedBufferAttribute(new Float32Array(LIMIT * 4), 4).setUsage(THREE.DynamicDrawUsage); geometry.setAttribute(name, own); return own }
    for (const [name, attribute] of Object.entries(mesh.attributes)) geometry.setAttribute(name, attribute)
    geometry.index = mesh.index; geometry.instanceCount = 0
    // How far it reaches to all sides, on average: one value for all of them.
    const { min, max } = mesh.boundingBox!
    geometry.setAttribute('bulk', new THREE.InstancedBufferAttribute(new Float32Array([(max.x - min.x + max.y - min.y + max.z - min.z) / 6 * SIZES[type]]), 1, false, LIMIT))
    const bodies = new THREE.Mesh(geometry, this.paint), shadow = new THREE.Mesh(geometry, this.shade), troupe: Troupe = { geometry, shadow, path: field('path'), pose: field('pose'), mark: field('mark'), tint: field('tint'), n: 0 }
    bodies.frustumCulled = shadow.frustumCulled = false; shadow.renderOrder = 2; bodies.renderOrder = 4
    this.troupes.set(key, troupe); this.group.add(shadow, bodies)
    return troupe
  }
  set lean([x, y]: readonly [number, number]) { this.fall.set(x, y) }
  /** Closer to the camera than so many times their own size, bodies begin to fade. 0 for a view without depth. */
  set clear(times: number) { this.uniforms.uClear.value = times }
  /** Copies the state of the battle after a step of so many seconds, 0 to look at the same moment from somewhere else. With a camera that has depth, everybody close to it is drawn here too. */
  sync(battle: Battle, seconds: number, lookout: Lookout | null, fallen: readonly Fallen[]) {
    const { crowd, time } = battle, { x, y, px, py, type, side, alive, heading, fired, gen, rank, veiled } = crowd, { solid, turn, walk, pace, born, stages, most } = this
    for (const troupe of this.troupes.values()) troupe.n = 0
    let close = 0
    const seen = (px: number, py: number, high: number) => {
      if (!lookout) return false
      const dx = px - lookout.x, dy = py - lookout.y, ahead = dx * lookout.ahead[0] + dy * lookout.ahead[2] + (high - lookout.high) * lookout.ahead[1]
      return ahead > -2 && ahead < this.reach && Math.abs(dx * lookout.right[0] + dy * lookout.right[2]) < ahead * lookout.wide + 4
    }
    for (let i = 0; i < crowd.top; i++) {
      if (!alive[i]) continue
      const kind = type[i], def = UNITS[kind], air = def.armor === 'air', moved = Math.hypot(x[i] - px[i], y[i] - py[i])
      if (born[i] !== gen[i]) { born[i] = gen[i]; turn[i] = heading[i]; walk[i] = i * .37 % 1; pace[i] = 0 }
      const before = turn[i], stride = walk[i]
      let to = heading[i] - before
      to -= Math.round(to / (Math.PI * 2)) * Math.PI * 2
      if (seconds) {
        turn[i] += def.giant ? Math.max(-.12, Math.min(.12, to * .3)) : Math.abs(to) > 2 ? to : to * .45
        // Wings beat all the time, the bigger the slower; legs only while somebody gets ahead.
        walk[i] += air ? seconds * 1.7 / Math.max(.6, def.r) : moved / (def.r * 2.6)
        pace[i] += ((moved > .02 ? 1 : 0) - pace[i]) * .35
      }
      if (walk[i] > 4000) walk[i] -= 4000
      solid[i] = 0
      if (!def.giant) {
        if (!seen(x[i], y[i], air ? FLY : .8) || ++close > most) continue
      }
      const troupe = this.troupe(kind, stages[kind * 4 + rank[i]])
      if (troupe.n >= LIMIT) continue
      const k = troupe.n++ * 4, a = troupe.path.array as Float32Array, b = troupe.pose.array as Float32Array, c = troupe.mark.array as Float32Array
      a[k] = px[i]; a[k + 1] = py[i]; a[k + 2] = x[i]; a[k + 3] = y[i]
      b[k] = before; b[k + 1] = turn[i]; b[k + 2] = stride; b[k + 3] = walk[i]
      c[k] = fired[i]; c[k + 1] = air ? FLY : Math.min(1, pace[i]); c[k + 2] = side[i] + faded(veiled[i], time, i) * .5; c[k + 3] = SIZES[kind] * (1 + rank[i] * GROWTH)
      tintOf(battle, i, troupe.tint.array as Float32Array, k, !!lookout)
      solid[i] = 1
    }
    for (const body of fallen) {
      const { type: kind, heading: way, at, rank: level } = body, air = UNITS[kind].armor === 'air', age = time - at, life = air ? DROP : GONE
      body.solid = false
      if (age > life || !seen(body.x, body.y, air ? FLY : .5)) continue
      const troupe = this.troupe(kind, stages[kind * 4 + level])
      if (troupe.n >= LIMIT) continue
      const k = troupe.n++ * 4, a = troupe.path.array as Float32Array, b = troupe.pose.array as Float32Array, c = troupe.mark.array as Float32Array, d = troupe.tint.array as Float32Array, slide = (s: number) => air ? s : s / (1 + s * 6), before = slide(Math.max(0, age - seconds)), now = slide(age)
      a[k] = body.x + body.dx * before; a[k + 1] = body.y + body.dy * before; a[k + 2] = body.x + body.dx * now; a[k + 3] = body.y + body.dy * now
      b[k] = b[k + 1] = way; b[k + 2] = b[k + 3] = .25; c[k] = at; c[k + 1] = air ? -2 : -1; c[k + 2] = body.side; c[k + 3] = SIZES[kind] * (1 + level * GROWTH)
      d[k] = .1; d[k + 1] = .08; d[k + 2] = .1; d[k + 3] = Math.min(.55, .1 + age * .8)
      body.solid = true
    }
    // Rather a smaller circle in which everybody has a body than a wide one with gaps.
    this.reach = close > most ? Math.max(8, this.reach * .93) : Math.min(NEAR, this.reach * 1.02)
    for (const { geometry, path, pose, mark, tint, n } of this.troupes.values()) {
      geometry.instanceCount = n
      if (n) for (const attribute of [path, pose, mark, tint]) { attribute.clearUpdateRanges(); attribute.addUpdateRange(0, n * 4); attribute.needsUpdate = true }
    }
  }
  frame(time: number, mix: number) { this.uniforms.uTime.value = time; this.uniforms.mixing.value = mix }
  dispose() { for (const { geometry } of this.troupes.values()) geometry.dispose(); this.paint.dispose(); this.shade.dispose() }
}
