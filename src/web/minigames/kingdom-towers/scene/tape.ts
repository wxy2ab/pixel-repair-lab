// All motions of all skeletons lie side by side in one picture, a column pair for every bone and a line for every moment. The graphics
// card reads from it how a body is bent. A second, small picture holds the poses that are worked out anew for every frame: towers
// that aim and recoil, and whatever else has a will of its own.
import { Constants } from '@babylonjs/core/Engines/constants'
import type { Engine } from '@babylonjs/core/Engines/engine'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { Vector2 } from '@babylonjs/core/Maths/math.vector'
import type { Scene } from '@babylonjs/core/scene'
import { type Body, type ClipName, type Quat, type Rig, spun, times } from '../art/moves'
import type { Vec } from '../art/smith'

const WIDE = 1024, COLUMNS = WIDE / 2, LINES = 64
const real = new Float32Array(1), bits = new Uint32Array(real.buffer)
export function toHalf(v: number) {
  real[0] = v; const b = bits[0], sign = b >>> 16 & 0x8000, e = (b >>> 23 & 255) - 112, m = b >>> 13 & 1023
  return e <= 0 ? sign : e >= 31 ? sign | 0x7bff : sign | e << 10 | m
}
export function fromHalf(h: number) { const low = h & 0x7fff; if (!low) return 0; bits[0] = (h & 0x8000) << 16 | (low << 13) + 0x38000000; return real[0] }

/** One motion: its first line, how many frames it has, whether it goes round and round, and whether it has been laid down yet. */
interface Part { readonly name: ClipName; readonly line: number; readonly frames: number; readonly loop: boolean; done: boolean }
/** Where the motions of one skeleton lie. Each has its place from the start, but is only worked out when somebody first moves that way,
 *  or when there is a moment to spare: a hero's cloak carried through two dozen motions at once would hold up the battle. */
export class Tape {
  readonly clips: Partial<Record<ClipName, Part>> = {}
  constructor(readonly rig: Rig, readonly column: number, private readonly bake: (tape: Tape, part: Part) => void) {}
  /** The line of a motion at a share of it. */
  line(name: ClipName, when: number) {
    const part = this.clips[name] ?? this.clips.idle!; if (!part.done) this.bake(this, part)
    return part.line + (part.loop ? when - Math.floor(when) : Math.max(0, Math.min(1, when))) * part.frames
  }
}

export class Moves {
  private data = new Uint16Array(0); private rows = 0; private texture: RawTexture | null = null
  private readonly live: Uint16Array; private liveTexture: RawTexture; private readonly size = new Vector2(WIDE, 1)
  /** How far down each column is taken, and how many live columns of how many lines this frame has used. */
  private readonly floor = new Uint32Array(COLUMNS); private line = 0; private column = 0
  private readonly tapes = new Map<Rig, Tape>(); private readonly users = new Set<ShaderMaterial>(); private readonly waiting: [Tape, Part][] = []; private rest = 0
  constructor(private readonly scene: Scene) {
    this.live = new Uint16Array(WIDE * LINES * 4)
    this.liveTexture = this.picture(this.live, LINES, Constants.TEXTURE_NEAREST_SAMPLINGMODE); this.grow(1024)
  }
  private picture(data: Uint16Array, rows: number, sampling: number) {
    const texture = new RawTexture(data, WIDE, rows, Constants.TEXTUREFORMAT_RGBA, this.scene, false, false, sampling, Constants.TEXTURETYPE_HALF_FLOAT)
    texture.wrapU = texture.wrapV = Constants.TEXTURE_CLAMP_ADDRESSMODE; return texture
  }
  private grow(rows: number) {
    const data = new Uint16Array(WIDE * rows * 4), old = this.texture; data.set(this.data); this.data = data; this.rows = rows
    this.texture = this.picture(data, rows, Constants.TEXTURE_BILINEAR_SAMPLINGMODE); this.size.y = rows
    for (const material of this.users) this.tell(material)
    old?.dispose()
  }
  private tell(material: ShaderMaterial) { material.setTexture('uMoves', this.texture!).setTexture('uLive', this.liveTexture).setVector2('uMovesSize', this.size) }
  /** Gives a material both pictures, now and whenever there is a larger one. */
  serve(material: ShaderMaterial) { this.users.add(material); this.tell(material); material.onDisposeObservable.addOnce(() => { this.users.delete(material) }); return material }

  /** Writes one bone down. Bones that turn with the shoulders are kept in the space of the hips. */
  private static write(into: Uint16Array, at: number, pose: Body, rig: Rig, bone: number, home: Quat, away: Vec, last: Float32Array | null) {
    let q = pose.turned(bone), p: Vec = [pose.p[bone * 3], pose.p[bone * 3 + 1], pose.p[bone * 3 + 2]]
    if (rig.upper.has(bone)) { q = times(home, q); p = spun(home, [p[0] - away[0], p[1] - away[1], p[2] - away[2]]) }
    // The same turn can be written down in two ways; frames next to each other have to agree on one.
    if (last) { if (q[0] * last[bone * 4] + q[1] * last[bone * 4 + 1] + q[2] * last[bone * 4 + 2] + q[3] * last[bone * 4 + 3] < 0) q = [-q[0], -q[1], -q[2], -q[3]]; last.set(q, bone * 4) }
    for (let k = 0; k < 4; k++) into[at + k] = toHalf(q[k])
    for (let k = 0; k < 3; k++) into[at + 4 + k] = toHalf(p[k])
    into[at + 7] = toHalf(pose.s[bone])
  }
  /** Gives the motions of a skeleton their place, unless they have one already. */
  record(rig: Rig): Tape {
    const known = this.tapes.get(rig)
    if (known) return known
    const list = Object.entries(rig.clips) as [ClipName, NonNullable<Rig['clips'][ClipName]>][], tall = list.reduce((sum, [, clip]) => sum + clip.frames + 1, 0)
    // The place where it lies highest up.
    let column = 0, line = Infinity
    for (let x = 0; x + rig.bones <= COLUMNS; x++) { let low = 0; for (let k = 0; k < rig.bones && low < line; k++) low = Math.max(low, this.floor[x + k]); if (low < line) { line = low; column = x } }
    while (line + tall > this.rows) this.grow(this.rows * 2)
    this.floor.fill(line + tall, column, column + rig.bones)
    const tape = new Tape(rig, column, this.bake)
    for (const [name, { frames, loop }] of list) { const part: Part = { name, line, frames, loop, done: false }; tape.clips[name] = part; this.waiting.push([tape, part]); line += frames + 1 }
    this.tapes.set(rig, tape)
    return tape
  }
  /** Works one motion out and sends its lines to the graphics card. */
  private readonly bake = ({ rig, column }: Tape, part: Part) => {
    part.done = true
    const { line, frames, loop } = part, clip = rig.clips[part.name]!, last = new Float32Array(rig.bones * 4), wide = rig.bones * 8, lines = new Uint16Array(wide * (frames + 1))
    for (let k = 0; k <= frames; k++) {
      const pose = clip.at(loop ? k % frames / frames : frames < 2 ? 0 : k / frames), h = pose.turned(0), home: Quat = [-h[0], -h[1], -h[2], h[3]], away: Vec = [pose.p[0], pose.p[1], pose.p[2]], at = ((line + k) * WIDE + column * 2) * 4
      for (let b = 0; b < rig.bones; b++) Moves.write(this.data, at + b * 8, pose, rig, b, home, away, last)
      lines.set(this.data.subarray(at, at + wide), k * wide)
    }
    const inner = this.texture!.getInternalTexture()
    if (inner) (this.scene.getEngine() as Engine).updateTextureData(inner, lines, column * 2, line, rig.bones * 2, frames + 1)
  }
  /** Works out what is still waiting, one motion at a time. After each it lets the picture run on for five times as long as that took. */
  learn(now = performance.now()) {
    if (now < this.rest) return
    for (let spent = 0; spent < 3;) {
      let next = this.waiting.shift(); while (next?.[1].done) next = this.waiting.shift()
      if (!next) return
      this.bake(...next); spent = performance.now() - now; this.rest = now + spent * 6
    }
  }

  // ---- poses of this very moment ---------------------------------------------------------------------
  begin() { this.line = this.column = 0 }
  /** Lays a pose down for this frame only. Gives back its line (below zero, so that nobody mixes it up) and its first column. */
  lay(pose: Body, rig: Rig, out: number[]) {
    if (this.column + rig.bones > COLUMNS) { this.column = 0; this.line++ }
    if (this.line >= LINES) { this.line = LINES - 1; this.column = 0 }
    const h = pose.turned(0), home: Quat = [-h[0], -h[1], -h[2], h[3]], away: Vec = [pose.p[0], pose.p[1], pose.p[2]]
    for (let b = 0; b < rig.bones; b++) Moves.write(this.live, (this.line * WIDE + (this.column + b) * 2) * 4, pose, rig, b, home, away, null)
    out[0] = -1 - this.line; out[1] = this.column; this.column += rig.bones
  }
  end() {
    const inner = this.liveTexture.getInternalTexture(), many = this.column ? this.line + 1 : this.line
    if (inner && many) (this.scene.getEngine() as Engine).updateTextureData(inner, this.live.subarray(0, many * WIDE * 4), 0, 0, WIDE, many)
  }

  // ---- reading a bone back -----------------------------------------------------------------------------
  /** Turn, spot and size of a bone at a line, which may lie between two frames. */
  read(column: number, line: number, q: number[], p: number[]) {
    if (line < 0) { const at = ((-line - 1) * WIDE + column * 2) * 4; for (let k = 0; k < 4; k++) { q[k] = fromHalf(this.live[at + k]); p[k] = fromHalf(this.live[at + 4 + k]) } return }
    const { data } = this, r = Math.floor(line), f = line - r, a = (r * WIDE + column * 2) * 4, b = (Math.min(this.rows - 1, r + 1) * WIDE + column * 2) * 4
    for (let k = 0; k < 4; k++) { const u = fromHalf(data[a + k]), v = fromHalf(data[a + 4 + k]); q[k] = f ? u + (fromHalf(data[b + k]) - u) * f : u; p[k] = f ? v + (fromHalf(data[b + 4 + k]) - v) * f : v }
  }
  dispose() { this.texture?.dispose(); this.liveTexture.dispose() }
}
