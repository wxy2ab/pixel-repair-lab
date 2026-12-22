// The miniature lens: sharp in the middle distance and soft before and behind it, lights that bloom, a dark rim.
import * as THREE from 'three'
import { TONE, type Look } from './look'

const QUAD = 'varying vec2 vUv; void main() { vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }'
const DOWN = /* glsl */`
  varying vec2 vUv; uniform sampler2D uFrom; uniform vec2 uStep; uniform float uKnee;
  void main() {
    vec4 s = vec4(0.); float far = 0.;
    for (int i = 0; i < 4; i++) { vec2 o = vec2(i == 0 || i == 2 ? -.5 : .5, i < 2 ? -.5 : .5) * uStep; vec4 t = texture2D(uFrom, vUv + o); t.rgb = min(t.rgb, vec3(14.)); s += t; far = max(far, t.a); }
    s *= .25;
    if (uKnee > 0.) { float l = max(s.r, max(s.g, s.b)); s.rgb *= smoothstep(uKnee * .7, uKnee * 1.9, l); }
    gl_FragColor = vec4(s.rgb, mix(s.a, far, .5));
  }`
const BLUR = /* glsl */`
  varying vec2 vUv; uniform sampler2D uFrom; uniform vec2 uStep; uniform float uKeep;
  void main() {
    vec4 sum = vec4(0.); float total = 0., a = 0., at = 0.;
    for (int i = -5; i <= 5; i++) { float x = float(i), g = exp(-x * x * .11); vec4 t = texture2D(uFrom, vUv + uStep * x); float w = g * mix(1., .04 + t.a, uKeep); sum.rgb += t.rgb * w; total += w; a += t.a * g; at += g; }
    gl_FragColor = vec4(sum.rgb / total, a / at);
  }`
const JOIN = /* glsl */`
  varying vec2 vUv; uniform sampler2D uSharp, uSoft, uSofter, uBloom, uBloomWide; uniform vec4 uLens; uniform vec3 uShadowTint, uLightTint; uniform float uExposure, uSeed, uFade;
  ${TONE}
  void main() {
    vec4 s = texture2D(uSharp, vUv), a = texture2D(uSoft, vUv), b = texture2D(uSofter, vUv);
    float c = max(s.a, a.a * .85);
    vec3 col = mix(s.rgb, a.rgb, smoothstep(.04, .42, c)); col = mix(col, b.rgb, smoothstep(.4, 1., c));
    col += texture2D(uBloom, vUv).rgb * uLens.x + texture2D(uBloomWide, vUv).rgb * uLens.y;
    vec2 q = vUv - .5; float rim = dot(q, q) * 2.; col *= 1. - uLens.z * smoothstep(.25, 1.05, rim);
    col = toScreen(col);
    float l = dot(col, vec3(.3, .59, .11)); col += uShadowTint * (1. - smoothstep(0., .5, l)) + uLightTint * smoothstep(.45, 1., l);
    float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy + uSeed, vec2(.06711056, .00583715)))); col += (grain - .5) / 160.;
    gl_FragColor = vec4(mix(col, vec3(0.), uFade), 1.);
  }`

export class Lens {
  private readonly scene = new THREE.Scene(); private readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  private readonly quad: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>
  private readonly passes: Record<'down' | 'blur' | 'join', THREE.ShaderMaterial>
  private readonly main: THREE.WebGLRenderTarget; private readonly half: THREE.WebGLRenderTarget[]; private readonly quarter: THREE.WebGLRenderTarget[]; private readonly glow: THREE.WebGLRenderTarget[]; private readonly wide: THREE.WebGLRenderTarget[]
  /** Bloom near and wide, dark rim. */
  readonly strength = new THREE.Vector4(.5, .42, .5, 0)
  readonly shadowTint = new THREE.Color(.012, .004, .03); readonly lightTint = new THREE.Color(.018, .008, -.012)
  constructor(private readonly renderer: THREE.WebGLRenderer, look: Look, samples: number) {
    const target = (depth: boolean, s = 0) => { const t = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: depth, samples: s, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false }); t.texture.colorSpace = THREE.NoColorSpace; return t }
    this.main = target(true, samples); this.half = [target(false), target(false)]; this.quarter = [target(false), target(false)]; this.glow = [target(false), target(false)]; this.wide = [target(false), target(false)]
    const pass = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>) => new THREE.ShaderMaterial({ vertexShader: QUAD, fragmentShader, uniforms, depthTest: false, depthWrite: false })
    this.passes = {
      down: pass(DOWN, { uFrom: { value: null }, uStep: { value: new THREE.Vector2() }, uKnee: { value: 0 } }), blur: pass(BLUR, { uFrom: { value: null }, uStep: { value: new THREE.Vector2() }, uKeep: { value: 1 } }),
      join: pass(JOIN, { uSharp: { value: this.main.texture }, uSoft: { value: this.half[0].texture }, uSofter: { value: this.quarter[0].texture }, uBloom: { value: this.glow[0].texture }, uBloomWide: { value: this.wide[0].texture }, uLens: { value: this.strength }, uShadowTint: { value: this.shadowTint }, uLightTint: { value: this.lightTint }, uExposure: look.uExposure, uSeed: { value: 0 }, uFade: { value: 0 } }),
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))
    this.quad = new THREE.Mesh(g, this.passes.down); this.quad.frustumCulled = false; this.scene.add(this.quad)
  }
  get fade() { return this.passes.join.uniforms.uFade as { value: number } }
  resize(w: number, h: number) {
    this.main.setSize(w, h)
    for (const [list, k] of [[this.half, 2], [this.quarter, 4], [this.glow, 4], [this.wide, 8]] as const) for (const t of list) t.setSize(Math.max(2, Math.round(w / k)), Math.max(2, Math.round(h / k)))
  }
  private run(material: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) { this.quad.material = material; this.renderer.setRenderTarget(to); this.renderer.render(this.scene, this.camera) }
  private down(from: THREE.WebGLRenderTarget, to: THREE.WebGLRenderTarget, knee = 0) { const u = this.passes.down.uniforms; u.uFrom.value = from.texture; u.uStep.value.set(1 / from.width, 1 / from.height); u.uKnee.value = knee; this.run(this.passes.down, to) }
  private blur(pair: THREE.WebGLRenderTarget[], reach: number, keep: number) {
    const u = this.passes.blur.uniforms; u.uKeep.value = keep
    u.uFrom.value = pair[0].texture; u.uStep.value.set(reach / pair[0].width, 0); this.run(this.passes.blur, pair[1])
    u.uFrom.value = pair[1].texture; u.uStep.value.set(0, reach / pair[0].height); this.run(this.passes.blur, pair[0])
  }
  render(scene: THREE.Scene, camera: THREE.Camera, to: THREE.WebGLRenderTarget | null = null) {
    const auto = this.renderer.autoClear; this.renderer.autoClear = true
    this.renderer.setRenderTarget(this.main); this.renderer.render(scene, camera)
    this.renderer.autoClear = false
    this.down(this.main, this.half[0]); this.down(this.half[0], this.glow[0], 1.05); this.blur(this.half, 1, 1)
    this.down(this.half[0], this.quarter[0]); this.blur(this.quarter, 1.25, 1)
    this.blur(this.glow, 1, 0); this.down(this.glow[0], this.wide[0]); this.blur(this.wide, 1.5, 0)
    this.passes.join.uniforms.uSeed.value = Math.random() * 64
    this.run(this.passes.join, to); this.renderer.setRenderTarget(null); this.renderer.autoClear = auto
  }
  dispose() { for (const t of [this.main, ...this.half, ...this.quarter, ...this.glow, ...this.wide]) t.dispose(); for (const p of Object.values(this.passes)) p.dispose(); this.quad.geometry.dispose() }
}
