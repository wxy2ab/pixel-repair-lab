// Everything on the battlefield that is there to be read: health and levels, who holds a place and how far somebody has come
// with taking it, what is selected, and where something is about to be built or to come down.
import * as THREE from 'three'

/** Kinds of circles on the ground. */
export const SITE = 0, DUTY = 1, CHOSEN = 2, ZONE = 3, REACH = 4, AIM = 5, FOOT = 6, SHIELD = 7
export type Hue = readonly [number, number, number]
const PLATE = new THREE.PlaneGeometry(1, 1)

/** One flat square drawn many times, each with a few numbers of its own. */
class Batch {
  readonly mesh: THREE.Mesh
  private readonly geometry = new THREE.InstancedBufferGeometry()
  private readonly fields: THREE.InstancedBufferAttribute[]
  private count = 0
  constructor(names: readonly string[], private readonly limit: number, private readonly material: THREE.ShaderMaterial, order: number) {
    this.geometry.index = PLATE.index; this.geometry.setAttribute('position', PLATE.attributes.position); this.geometry.setAttribute('uv', PLATE.attributes.uv)
    this.fields = names.map(name => { const field = new THREE.InstancedBufferAttribute(new Float32Array(limit * 4), 4).setUsage(THREE.DynamicDrawUsage); this.geometry.setAttribute(name, field); return field })
    this.mesh = new THREE.Mesh(this.geometry, material); this.mesh.frustumCulled = false; this.mesh.renderOrder = order
  }
  add(...values: readonly (readonly [number, number, number, number])[]) {
    if (this.count >= this.limit) return
    values.forEach((v, k) => this.fields[k].setXYZW(this.count, ...v)); this.count++
  }
  flush() {
    this.geometry.instanceCount = this.count
    for (const field of this.fields) { field.clearUpdateRanges(); field.addUpdateRange(0, this.count * 4); field.needsUpdate = true }
    this.count = 0
  }
  dispose() { this.geometry.dispose(); this.material.dispose() }
}

export class Signs {
  readonly group = new THREE.Group()
  private readonly rings: Batch
  private readonly bars: Batch
  private readonly uniforms = { uTime: { value: 0 }, uPx: { value: .1 }, uRight: { value: new THREE.Vector2(1, 0) }, uAhead: { value: new THREE.Vector2(0, -1) } }
  constructor() {
    this.rings = new Batch(['disc', 'hue', 'more'], 96, new THREE.ShaderMaterial({ uniforms: this.uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      // disc: middle, radius, kind. more: how far a capture is and the colour of whoever is at it, or strength and seed.
      vertexShader: `attribute vec4 disc; attribute vec4 hue; attribute vec4 more; varying vec2 vP; varying vec4 vHue; varying vec4 vMore; flat varying float vKind; flat varying float vR;
        void main() { vP = position.xy * 2.3; vHue = hue; vMore = more; vKind = disc.w; vR = disc.z; gl_Position = projectionMatrix * viewMatrix * vec4(disc.x + vP.x * disc.z, .11, disc.y + vP.y * disc.z, 1.); }`,
      fragmentShader: `varying vec2 vP; varying vec4 vHue; varying vec4 vMore; flat varying float vKind; flat varying float vR; uniform float uTime; uniform float uPx; uniform vec2 uRight; uniform vec2 uAhead;
        /** Metres in one pixel, more of them the farther away from a camera with depth. */
        float px;
        /** A line around radius \`at\`, so many metres wide but never thinner than a pixel and a half. */
        float line(float r, float at, float metres) { float w = max(metres, px * 1.5) / vR * .5, soft = px / vR; return smoothstep(w + soft, w - soft * .3, abs(r - at)); }
        /** Honeycomb: 0 in the middle of a cell, .5 at its edge. */
        float comb(vec2 p) {
          vec2 s = vec2(1.73205, 1.); vec4 c = floor(vec4(p, p - vec2(.86603, .5)) / s.xyxy) + .5, h = vec4(p - c.xy * s, p - vec2(.86603, .5) - c.zw * s);
          vec2 q = abs(dot(h.xy, h.xy) < dot(h.zw, h.zw) ? h.xy : h.zw); return max(dot(q, vec2(.86603, .5)), q.y);
        }
        void main() {
          px = uPx / gl_FragCoord.w; float r = length(vP), turn = atan(dot(vP, uRight), dot(vP, uAhead)) / 6.28319; turn = turn < 0. ? turn + 1. : turn;
          vec3 c = vHue.rgb; float a = 0.;
          if (vKind < .5) {
            float held = vHue.a, dash = mix(smoothstep(.42, .5, abs(fract(turn * 26. + uTime * .06) - .5) + .24), 1., held);
            a = line(r, .97, .26) * dash * mix(.55, .9, held) + (r < .97 ? smoothstep(.45, .97, r) * mix(.07, .26, held) : 0.);
            if (vMore.x > 0.) { float arc = line(r, .97, .75) * step(turn, vMore.x); c = mix(c, vMore.yzw, arc); a = max(a, arc); float fill = (r < .97 ? 1. : 0.) * step(turn, vMore.x) * .2; c = mix(c, vMore.yzw, fill * 3.); a = max(a, fill); }
          } else if (vKind < 1.5) a = line(r, 1., .22) * step(.45, fract(turn * 14. - uTime * .12)) * .95;
          else if (vKind < 2.5) { float beat = .5 + .5 * sin(uTime * 5.), tick = step(abs(fract(turn * 4. + .5) - .5), .07); a = line(r, 1.02 + beat * .02, .2) + line(r, 1.08 + beat * .02, .5) * tick; }
          else if (vKind < 3.5) { a = line(r, 1., .22) * (.55 + .45 * step(.4, fract(turn * 60. + uTime * .25))) + (r < 1. ? smoothstep(.72, 1., r) * .16 + .035 : 0.); }
          else if (vKind < 4.5) a = line(r, 1., .16) * .75 + (r < 1. ? .045 : 0.);
          else if (vKind < 5.5) { a = line(r, 1., .24) + line(r, .8, .14) * step(.5, fract(turn * 16. + uTime * .5)) + (r < 1. ? .12 + .1 * smoothstep(.35, 1., r) : 0.); vec2 q = abs(vP); a = max(a, step(min(q.x, q.y), max(.1, px * 1.2) / vR) * step(r, .3)); }
          else if (vKind < 6.5) a = line(r, 1., .18) + (r < 1. ? .26 : 0.);
          else {
            // The shield of a base: a rim of honeycomb that lights up while somebody storms it, and fades as it wears off.
            float left = vMore.x, busy = vMore.y, rim = r < 1. ? smoothstep(.72, 1., r) : 0., cell = smoothstep(.36, .47, comb(vP * vR / 2.6));
            float wave = smoothstep(.16, 0., abs(fract(r * 3. - uTime * .45) - .5));
            a = left * (line(r, 1., .22) * (.3 + .6 * busy) + rim * cell * (.1 + .5 * busy + .35 * busy * wave) + rim * rim * .16 * busy);
          }
          a *= vKind > .5 ? vHue.a : 1.;
          if (a < .01) discard;
          gl_FragColor = vec4(c, min(a, 1.));
        }` }), 2)
    this.bars = new Batch(['info', 'tone', 'span'], 170, new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false,
      vertexShader: `attribute vec4 info; attribute vec4 tone; attribute vec4 span; varying vec2 vUv; varying vec4 vTone; varying float vFill; varying float vThick;
        void main() { vUv = uv; vTone = tone; vFill = info.w; vThick = span.z; vec4 at = viewMatrix * vec4(info.xyz, 1.); at.xy += position.xy * span.xy; gl_Position = projectionMatrix * at; }`,
      fragmentShader: `varying vec2 vUv; varying vec4 vTone; varying float vFill; varying float vThick;
        void main() {
          if (vFill < -1.5) {
            // An arrow that points down at somebody.
            vec2 p = vec2(abs(vUv.x - .5) * 2., vUv.y); float in_ = min(p.y - p.x * .92, 1. - p.y); if (in_ < 0.) discard;
            gl_FragColor = vec4(in_ < .14 ? vec3(.12, .08, .02) : vTone.rgb * (.8 + .3 * p.y), 1.); return;
          }
          if (vUv.y > .46) {
            // Diamonds above the bar count the level.
            if (vTone.a < 1.5) discard;
            float x = (vUv.x - .5) * vThick + vTone.a * .5, k = floor(x); if (k < 0. || k >= vTone.a) discard;
            vec2 p = abs(vec2(fract(x) - .5, (vUv.y - .74) / .26 * .5)); if (p.x + p.y > .46) discard;
            gl_FragColor = vec4(p.x + p.y > .3 ? vec3(.2, .13, .05) : vec3(1., .84, .4), 1.); return;
          }
          if (vFill < 0.) discard;
          vec2 p = vec2(vUv.x, vUv.y / .46);
          if (p.x < .03 || p.x > .97 || p.y < .17 || p.y > .83) { gl_FragColor = vec4(.03, .03, .07, .85); return; }
          float x = (p.x - .03) / .94; vec3 c = x < vFill ? vTone.rgb * (p.y > .5 ? 1.15 : .88) : vec3(.13, .12, .18);
          gl_FragColor = vec4(c, 1.);
        }` }), 12)
    this.group.add(this.rings.mesh, this.bars.mesh)
  }
  ring(kind: number, x: number, y: number, r: number, [cr, cg, cb]: Hue, a = 1, more: readonly [number, number, number, number] = [0, 0, 0, 0]) { this.rings.add([x, y, r, kind], [cr, cg, cb, a], more) }
  /** Points out one of many. */
  arrow(x: number, high: number, y: number, [r, g, b]: Hue, size: number) { this.bars.add([x, high, y, -2], [r, g, b, 1], [size, size * .8, 1, 0]) }
  /** `share` below 0 leaves the bar out and only shows the level. */
  bar(x: number, high: number, y: number, share: number, [r, g, b]: Hue, level: number, wide: number, tall: number) { this.bars.add([x, high, y, share], [r, g, b, level], [wide, tall, wide / tall * 1.9, 0]) }
  flush(time: number, px: number, right: THREE.Vector3) {
    this.uniforms.uTime.value = time; this.uniforms.uPx.value = px; this.uniforms.uRight.value.set(right.x, right.z); this.uniforms.uAhead.value.set(right.z, -right.x)
    this.rings.flush(); this.bars.flush()
  }
  dispose() { this.rings.dispose(); this.bars.dispose() }
}
