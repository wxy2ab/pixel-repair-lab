// Small enamelled signs over heads: what somebody is about to cast, with a ring that fills, and the stance he holds. They keep their size
// on the page, however far away he is.
import { Constants } from '@babylonjs/core/Engines/constants'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { Vector4 } from '@babylonjs/core/Maths/math.vector'
import type { Scene } from '@babylonjs/core/scene'
import { Layer, QUAD } from '../../interstellar-defense/scene/layer'
import { ink } from './fx'
import { COMMON, type Daylight } from './light'

export type Glyphs = Readonly<Record<string, { path: string; color: string }>>
const CELL = 64, ROW = 8, MARGIN = 6
const VERTEX = COMMON + /* glsl */`
in vec3 position; in vec4 world0; in vec4 world1; in vec4 world2; in vec4 world3; uniform mat4 viewProjection; uniform vec4 uFrame; out vec2 vP; flat out vec4 vTone; flat out vec4 vMore; flat out float vPixel;
void main() { // world0 where, how large on the page; world1 colour, how clear; world2 which sign, ring, moved by; world3 flash
  vec4 at = viewProjection * vec4(world0.xyz, 1.); vec2 px = position.xy * world0.w * .5 + world2.zw; vP = position.xy; vTone = world1; vMore = vec4(world2.xy, world3.xy); vPixel = 2. / (world0.w * uFrame.w); gl_Position = vec4(at.xy + px * uFrame.w * 2. / uFrame.xy * at.w, 0., at.w); }`
const FRAGMENT = COMMON + /* glsl */`
in vec2 vP; flat in vec4 vTone; flat in vec4 vMore; flat in float vPixel; uniform sampler2D uSigns; uniform vec2 uGrid; layout(location = 0) out vec4 outColor;
void main() {
  float r = length(vP), w = vPixel, body = smoothstep(1., 1. - w * 1.5, r), ring = vMore.y; if (body < .01) discard;
  vec3 tone = vTone.rgb, c = mix(vec3(.05, .045, .06), vec3(.13, .12, .15), smoothstep(-.8, .9, vP.y));
  float rim = smoothstep(.72 - w, .72 + w, r); c = mix(c, ring < 0. ? tone * (.62 + .3 * vP.y) : vec3(.07, .06, .07), rim * smoothstep(1., .93, r));
  if (ring >= 0.) { float an = fract(atan(vP.x, vP.y) / 6.28318 + 1.), on = smoothstep(ring + .012, ring - .012, an); c = mix(c, tone * 1.35 + .1, rim * on * smoothstep(1., .93, r)); }
  vec2 cell = vec2(mod(vMore.x, uGrid.x), floor(vMore.x / uGrid.x)), q = vP * .5 / .74 + .5; if (q.x > 0. && q.x < 1. && q.y > 0. && q.y < 1.) { float s = texture(uSigns, (cell + vec2(q.x, 1. - q.y)) / uGrid).a; c = mix(c, tone * 1.1 + .16, smoothstep(.35, .65, s) * (1. - rim)); }
  c += tone * vMore.z * .9 + vMore.z * .4; float a = body * vTone.a; outColor = vec4(c * a, a);
}`
export class Crests {
  private readonly layer: Layer; private readonly which = new Map<string, { k: number; tone: readonly [number, number, number] }>(); private readonly frame = new Vector4(); private readonly atlas: RawTexture | null = null
  constructor(scene: Scene, light: Daylight, glyphs: Glyphs) {
    const names = Object.keys(glyphs), rows = Math.ceil(names.length / ROW), canvas = document.createElement('canvas'); canvas.width = CELL * ROW; canvas.height = CELL * rows
    const g = canvas.getContext('2d', { willReadFrequently: true })
    if (g) { g.fillStyle = '#fff'; names.forEach((name, k) => { const s = (CELL - MARGIN * 2) / 20; g.setTransform(s, 0, 0, s, (k % ROW) * CELL + MARGIN, Math.floor(k / ROW) * CELL + MARGIN); g.fill(new Path2D(glyphs[name].path), 'evenodd') }); this.atlas = new RawTexture(new Uint8Array(g.getImageData(0, 0, canvas.width, canvas.height).data.buffer), canvas.width, canvas.height, Constants.TEXTUREFORMAT_RGBA, scene, true, false, Constants.TEXTURE_TRILINEAR_SAMPLINGMODE, Constants.TEXTURETYPE_UNSIGNED_BYTE) }
    names.forEach((name, k) => this.which.set(name, { k, tone: ink(glyphs[name].color).l }))
    this.layer = new Layer(scene, light, 'crests', QUAD, 260, VERTEX, FRAGMENT, { mixed: true, order: 95, uniforms: ['uFrame', 'uGrid'], samplers: ['uSigns'] }); this.layer.material.disableDepthWrite = true; this.layer.material.depthFunction = 519
    if (this.atlas) this.layer.material.setTexture('uSigns', this.atlas); this.layer.material.setVector2('uGrid', { x: ROW, y: rows } as never)
  }
  begin() { this.layer.begin() }
  /** `size` in pixels of the page, `ring` from 0 to 1 or below 0 for none, `right` and `up` in pixels. */
  put(name: string, x: number, y: number, z: number, size: number, { ring = -1, right = 0, up = 0, fade = 1, flash = 0, tone }: { ring?: number; right?: number; up?: number; fade?: number; flash?: number; tone?: string | number } = {}) { const w = this.which.get(name); if (!w || fade <= 0) return; const c = tone === undefined ? w.tone : ink(tone).l; this.layer.push(x, y, z, size, c[0], c[1], c[2], fade, w.k, ring, right, up, flash, 0, 0, 0) }
  end(width: number, height: number, ratio: number) { this.frame.set(width, height, 0, ratio); this.layer.material.setVector4('uFrame', this.frame); this.layer.end() }
  dispose() { this.layer.dispose(); this.atlas?.dispose() }
}
