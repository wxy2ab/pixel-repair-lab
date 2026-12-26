// A soft glow around everything that shines. The lights alone are drawn once more into a small picture, which is blurred in a
// few cheap steps and laid over the battlefield. Volleys light up their surroundings while soldiers and ground stay crisp.
import * as THREE from 'three'

/** Whatever is on this layer shines. */
export const SHINING = 1
/** The first picture has a quarter of the width and height of the screen, every further one half of the one before. */
const FIRST = 4, STEPS = 4
/** The most light a wide area can get. */
const HAZE = '.42'

const VERTEX = 'varying vec2 vUv; void main() { vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }'
const HEAD = 'uniform sampler2D uFrom; uniform sampler2D uSharp; uniform vec2 uHalf; uniform float uPower; varying vec2 vUv; vec3 at(float x, float y) { return texture2D(uFrom, vUv + uHalf * vec2(x, y)).rgb; }'
/** Eight samples around a spot, which rounds off the corners of the small pictures. */
const WIDEN = '(at(-2., 0.) + at(2., 0.) + at(0., -2.) + at(0., 2.) + (at(-1., 1.) + at(1., 1.) + at(1., -1.) + at(-1., -1.)) * 2.) / 12.'

export class Bloom {
  private readonly pictures: THREE.WebGLRenderTarget[]
  private readonly sheet = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))
  private readonly uniforms = { uFrom: { value: null as THREE.Texture | null }, uSharp: { value: null as THREE.Texture | null }, uHalf: { value: new THREE.Vector2() }, uPower: { value: 1 } }
  private readonly shrink = this.pass(`gl_FragColor = vec4((at(0., 0.) * 4. + at(-1., -1.) + at(1., 1.) + at(1., -1.) + at(-1., 1.)) / 8., 1.);`)
  private readonly spread = this.pass(`gl_FragColor = vec4(${WIDEN} * uPower, 1.);`, THREE.OneFactor)
  // Screened over the picture: light brightens what is dark, keeps its colour however dense it gets, and never burns out what is bright already.
  // A bright spot may shine as much as it likes. The haze around it may not: where a thousand guns fire side by side it would wash the armies white.
  private readonly lay = this.pass(`vec3 w = ${WIDEN}, s = max(vec3(0.), texture2D(uSharp, vUv).rgb - w * .35) * .3; float haze = max(max(w.r, w.g), max(w.b, .001)), spark = max(max(s.r, s.g), max(s.b, .001));
    vec3 a = w * (1. - exp(-haze * uPower / ${HAZE})) / haze * ${HAZE}, b = s * (1. - exp(-spark * uPower)) / spark * .92; gl_FragColor = vec4(a + b - a * b, 0.);`, THREE.OneMinusSrcColorFactor)
  private readonly mesh = new THREE.Mesh(this.sheet, this.shrink)
  private readonly scene = new THREE.Scene().add(this.mesh)
  private readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  private readonly black = new THREE.Color(0); private readonly before = new THREE.Color()
  private lit?: THREE.Scene

  constructor(renderer: THREE.WebGLRenderer) {
    const fine = renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float')
    this.pictures = Array.from({ length: STEPS }, () => new THREE.WebGLRenderTarget(4, 4, { type: fine ? THREE.HalfFloatType : THREE.UnsignedByteType, depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }))
    this.mesh.frustumCulled = false
  }
  private pass(main: string, over?: THREE.BlendingDstFactor) {
    return new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: VERTEX, fragmentShader: `${HEAD} void main() { ${main} }`, depthTest: false, depthWrite: false, transparent: over !== undefined,
      ...(over === undefined ? { blending: THREE.NoBlending } : { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: over }) })
  }
  /** Takes the size of the screen in real pixels. */
  resize(width: number, height: number) {
    this.pictures.forEach((picture, k) => picture.setSize(Math.max(2, Math.round(width / FIRST / 2 ** k)), Math.max(2, Math.round(height / FIRST / 2 ** k))))
  }
  private run(renderer: THREE.WebGLRenderer, material: THREE.ShaderMaterial, from: THREE.WebGLRenderTarget, to: THREE.WebGLRenderTarget | null, power = 1) {
    this.uniforms.uFrom.value = from.texture; this.uniforms.uHalf.value.set(.5 / from.width, .5 / from.height); this.uniforms.uPower.value = power
    this.mesh.material = material; renderer.setRenderTarget(to); renderer.render(this.scene, this.camera)
  }
  /** Lays the glow over the picture that has just been drawn. */
  draw(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, power: number) {
    const { pictures, shrink, spread, lay } = this, { background } = scene, auto = renderer.autoClear, alpha = renderer.getClearAlpha(), mask = camera.layers.mask
    // To a camera that does not see their layer the lights are gone, and three.js looks up the program of every lit material again
    // whenever a light comes or goes: a tenth of the time of a slow processor in a big battle. Nothing that shines takes any light.
    if (this.lit !== scene) { this.lit = scene; scene.traverse(o => { if (o instanceof THREE.Light) o.layers.enable(SHINING) }) }
    renderer.getClearColor(this.before); renderer.autoClear = false
    scene.background = null; camera.layers.set(SHINING)
    renderer.setClearColor(this.black, 0); renderer.setRenderTarget(pictures[0]); renderer.clear(); renderer.render(scene, camera)
    scene.background = background; camera.layers.mask = mask
    for (let k = 1; k < STEPS; k++) this.run(renderer, shrink, pictures[k - 1], pictures[k])
    for (let k = STEPS - 1; k > 1; k--) this.run(renderer, spread, pictures[k], pictures[k - 1], .9)
    this.uniforms.uSharp.value = pictures[0].texture
    this.run(renderer, lay, pictures[1], null, power)
    renderer.setClearColor(this.before, alpha); renderer.autoClear = auto
  }
  dispose() { this.pictures.forEach(picture => picture.dispose()); this.sheet.dispose(); [this.shrink, this.spread, this.lay].forEach(material => material.dispose()) }
}
