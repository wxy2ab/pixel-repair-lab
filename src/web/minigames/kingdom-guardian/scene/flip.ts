// Plays the filmed effects of `fx/`: every one is a sheet of pictures, shown one after the other on a pane that faces the camera.
// They bring what loose sparks cannot: rolling fire, torn smoke, the folds of a rune. The sparks fly on top of them.
import { Constants } from '@babylonjs/core/Engines/constants'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { Vector2, Vector4 } from '@babylonjs/core/Maths/math.vector'
import type { Scene } from '@babylonjs/core/scene'
import { Layer, QUAD } from '../../interstellar-defense/scene/layer'
import { COMMON, type Light } from '../../interstellar-defense/scene/shade'
import arcane from '../fx/arcane.webp?url'
import blast from '../fx/blast.webp?url'
import burst from '../fx/burst.webp?url'
import dark from '../fx/dark.webp?url'
import gilded from '../fx/gilded.webp?url'
import inferno from '../fx/inferno.webp?url'
import nova from '../fx/nova.webp?url'
import pillar from '../fx/pillar.webp?url'
import slash from '../fx/slash.webp?url'
import smite from '../fx/smite.webp?url'
import thunder from '../fx/thunder.webp?url'
import { FLIPS, type FlipName } from '../fx/flips'

const SHEETS: Record<FlipName, string> = { blast, inferno, burst, smite, pillar, thunder, nova, dark, arcane, slash, gilded }
const VERTEX = COMMON + /* glsl */`
in vec3 position; in vec4 world0; in vec4 world1; in vec4 world2; in vec4 world3; uniform mat4 viewProjection; uniform vec4 uShape; out vec2 vUv; flat out vec4 vPlay; flat out vec3 vTint;
void main() {
  vec3 eye = normalize(uEye - world0.xyz), right = normalize(cross(vec3(0, 1, 0), eye)), up = cross(eye, right); vUv = vec2(position.x * world2.w, -position.y) * .5 + .5; vPlay = world1; vTint = world2.rgb;
  vec2 p = position.xy * .5 * uShape.xy; float c = cos(world1.w), s = sin(world1.w); p = mat2(c, s, -s, c) * p; p.y += uShape.y * .5 - uShape.z; p *= world0.w;
  gl_Position = viewProjection * vec4(world0.xyz + right * p.x + up * p.y, 1.);
  // The ground must not cut off its lower half, so all of it counts as being as near as the grass at its lower edge.
  float ahead = world0.w * uShape.z * sqrt(max(0., 1. - eye.y * eye.y)) / max(.2, eye.y) + .3; vec4 n = viewProjection * vec4(world0.xyz + eye * ahead, 1.); gl_Position.z = n.z / n.w * gl_Position.w;
}`
const FRAGMENT = COMMON + /* glsl */`
in vec2 vUv; flat in vec4 vPlay; flat in vec3 vTint; uniform sampler2D uSheet; uniform vec2 uGrid; layout(location = 0) out vec4 outColor;
vec4 cell(float k, vec2 uv) { vec2 at = (vec2(mod(k, uGrid.x), floor(k / uGrid.x)) + uv) / uGrid; return vec4(textureLod(uSheet, vec2(at.x, at.y * .5), 0.).rgb, textureLod(uSheet, vec2(at.x, at.y * .5 + .5), 0.).r); }
void main() {
  vec2 uv = clamp(vUv, .006, .994); float f = clamp(vPlay.x, 0., 1.) * (uGrid.x * uGrid.y - 1.001), k = floor(f); vec4 c = mix(cell(k, uv), cell(k + 1., uv), f - k);
  outColor = vec4(c.rgb * vTint * vPlay.y, min(1., c.a * vPlay.z));
}`

export interface Playing { power?: number; /** How much of what lies behind it is hidden: smoke 1, mere light 0. */ cover?: number; roll?: number; tint?: readonly [number, number, number]; speed?: number; flip?: boolean }
interface Play { x: number; y: number; z: number; size: number; at: number; long: number; power: number; cover: number; roll: number; tint: readonly [number, number, number]; flip: number }
interface Reel { layer: Layer; plays: Play[]; ready: boolean }
const PLAIN = [1, 1, 1] as const
/** Coloured light pales on bright grass unless it takes a little of what lies behind it away. */
const COVER: Partial<Record<FlipName, number>> = { dark: 1.9, arcane: 1.9, thunder: 1.4, nova: 1.3, smite: 1.2, pillar: 1.2, slash: 1.4, gilded: 1.6 }
/** Pixels across a whole sheet, by quality; without a graphics card there are none. */
const WIDE = [0, 510, 768, 1020]

export class Flips {
  private readonly reels = new Map<FlipName, Reel>(); private gone = false
  constructor(scene: Scene, light: Light, quality: number) {
    const wide = WIDE[quality]; if (!wide) return
    const names = Object.keys(FLIPS) as FlipName[]
    for (const name of names) {
      const { grid, size, low } = FLIPS[name], layer = new Layer(scene, light, 'flip ' + name, QUAD, 24, VERTEX, FRAGMENT, { mixed: true, order: 46, samplers: ['uSheet'], uniforms: ['uShape', 'uGrid'] })
      layer.material.setVector4('uShape', new Vector4(size[0], size[1], low, 0)).setVector2('uGrid', new Vector2(grid[0], grid[1])); this.reels.set(name, { layer, plays: [], ready: false })
    }
    // One after the other, while the battle is already on: until its sheet has come, an effect is only sparks.
    void (async () => {
      for (const name of names) {
        const image = new Image(); image.src = SHEETS[name]
        try { await image.decode() } catch { continue }
        if (this.gone) return
        const canvas = document.createElement('canvas'), w = canvas.width = Math.min(wide, image.naturalWidth), h = canvas.height = Math.round(w * image.naturalHeight / image.naturalWidth), pen = canvas.getContext('2d', { alpha: false, willReadFrequently: true })
        if (!pen) return
        pen.imageSmoothingQuality = 'high'; pen.drawImage(image, 0, 0, w, h)
        const sheet = RawTexture.CreateRGBATexture(new Uint8Array(pen.getImageData(0, 0, w, h).data.buffer), w, h, scene, false, false, Constants.TEXTURE_BILINEAR_SAMPLINGMODE); sheet.wrapU = sheet.wrapV = Constants.TEXTURE_CLAMP_ADDRESSMODE
        const reel = this.reels.get(name)!; reel.layer.material.setTexture('uSheet', sheet); reel.ready = true
        await new Promise(done => setTimeout(done, 40))
      }
    })()
  }
  get ready() { return [...this.reels.values()].every(reel => reel.ready) }
  /** Shows one of them at a spot, `size` times as large as it was filmed. Returns whether it can be seen. */
  play(name: FlipName, x: number, y: number, z: number, size: number, { power = 1, cover = COVER[name] ?? 1, roll = 0, tint = PLAIN, speed = 1, flip = false }: Playing = {}) {
    const reel = this.reels.get(name); if (!reel?.ready) return false
    const [from, to] = FLIPS[name].time; if (reel.plays.length >= reel.layer.room) reel.plays.shift()
    reel.plays.push({ x, y, z, size, at: 0, long: (to - from) / speed, power, cover, roll, tint, flip: flip ? -1 : 1 }); return true
  }
  frame(dt: number) {
    for (const { layer, plays, ready } of this.reels.values()) {
      if (!ready) continue
      let kept = 0; layer.begin()
      for (const p of plays) { const u = p.at / p.long; p.at += dt; if (u >= 1) continue; plays[kept++] = p; layer.push(p.x, p.y, p.z, p.size, u, p.power, p.cover, p.roll, p.tint[0], p.tint[1], p.tint[2], p.flip, 0, 0, 0, 0) }
      plays.length = kept; layer.end()
    }
  }
  dispose() { this.gone = true; for (const { layer } of this.reels.values()) layer.dispose() }
}
