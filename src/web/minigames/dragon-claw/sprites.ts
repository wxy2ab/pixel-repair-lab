// Two thousand soldiers in one draw call. Every troop type is photographed once from five sides and in four poses into
// an atlas; the battlefield then shows flat cut-outs that always face the camera. The camera never tilts, so the
// photographs match the real 3D buildings around them.
import * as THREE from 'three'
import { UNITS } from './content'
import { figure } from './buildings'
import { FLING, type Battle } from './engine'
import type { Dye, Kit, Part } from './kit'
import { SCHOOLS } from './schools'
import { uniform, type Award } from './wardrobe'

/** How far the camera looks down, in radians. */
export const TILT = 54 * Math.PI / 180
const DIRS = 5, POSES = 4, COLS = 17, SIZE = 2048, CELL = Math.floor(SIZE / COLS)

export interface Pose {
  /** Rough size in metres, for the bounce of the step and the shadow. */
  size: number
  /** Below this height legs swing; `beast` legs swing diagonally. */
  hem: number; swing: number; beast?: boolean
  parts: (flap: number) => Part[]
}
const still = (parts: Part[]) => () => parts
const wings = (m: string, dye: Dye, s: number, mount: readonly [number, number, number]) => (flap: number): Part[] => {
  const x = mount[0] * s, y = mount[1] * s, z = mount[2] * s
  return [{ m, j: ['body'], s, dye }, { m, j: ['wing'], s, dye, at: [x, y, z], tilt: [0, flap] }, { m, j: ['wing'], s: [-s, s, s], dye, at: [-x, y, z], tilt: [0, -flap] }]
}
export const LOOKS: Record<string, Pose> = {
  talon: { size: 1.75, hem: .26, swing: .17, parts: still([{ m: 'footman', s: 1.12, dye: 'bluetroop' }]) },
  galer: { size: 1.75, hem: .3, swing: .16, parts: still([{ m: 'elf', s: 1.12, dye: 'bluetroop' }]) },
  wolf: { size: 2.5, hem: .42, swing: .3, beast: true,
    parts: still([{ m: 'wolf', s: 1.75, dye: 'bluetroop' }, { m: 'footman', s: .92, at: [0, .52, -.02], dye: 'bluetroop' }]) },
  ram: { size: 3.1, hem: 0, swing: 0, parts: still([{ m: 'ram', s: 1.18, dye: 'blue' }]) },
  tide: { size: 2.1, hem: .2, swing: .1, parts: still([{ m: 'sorceress', j: ['body'], s: .98 }, { m: 'sorceress', j: ['arm'], s: .98, at: [.3, .74, .05] }]) },
  falcon: { size: 2.6, hem: 0, swing: 0, parts: wings('crow', 'bluetroop', 3.1, [.06, .03, 0]) },
  colossus: { size: 3.6, hem: .62, swing: .34, parts: still([{ m: 'golem', s: 1.65, dye: 'bluetroop' }]) },
  warden: { size: 1.8, hem: .28, swing: .16, parts: still([{ m: 'legionary', s: 1.1, dye: 'redtroop' }]) },
  gunner: { size: 1.9, hem: .28, swing: .16, parts: still([{ m: 'crossbow', s: 1.12, dye: 'redtroop' }]) },
  bomber: { size: 1.3, hem: .16, swing: .16, parts: still([{ m: 'imp', s: 1.3, dye: 'redtroop' }]) },
  boar: { size: 2.5, hem: .34, swing: .26, beast: true, parts: still([{ m: 'boarrider', s: 1.22, dye: 'redtroop' }]) },
  drummer: { size: 2.0, hem: .28, swing: .16, parts: still([{ m: 'drummer', s: 1.14, dye: 'redtroop' }]) },
  bat: { size: 2.1, hem: 0, swing: 0, parts: wings('bat', 'redtroop', 1.75, [.1, .04, 0]) },
  magma: { size: 3.7, hem: .6, swing: .34, parts: still([{ m: 'magmabrute', s: 1.6 }]) },
}

/** Flags, shoulder plates, golden wings and a halo that go on top of a soldier. */
const marks = (dye: Dye, s: number, wear: readonly ('flags' | 'plate' | 'halo' | 'wings')[], at: readonly [number, number, number] = [0, 0, 0]): Part[] => [
  { m: 'honor', j: wear, s, dye, at }, ...(wear.includes('wings') ? [{ m: 'honor', j: ['wings'], s: [-s, s, s], dye, at } as Part] : [])]
const shard = (x: number, y: number, z: number, s: number, dye: Dye = 'none'): Part => ({ m: 'shard', s, at: [x, y, z], dye })
/** How the same troops look once their camp has reached level 2, and at level 4. */
export const VETERANS: Record<string, readonly [Pose, Pose]> = {
  talon: [{ size: 1.95, hem: .28, swing: .17, parts: still(figure('hero', 1.02, 'bluetroop')) },
    { size: 2.5, hem: .3, swing: .18, parts: still([...figure('hero', 1.14, 'bluetroop'), ...marks('bluetroop', 1.2, ['flags', 'wings', 'halo'])]) }],
  galer: [{ size: 1.95, hem: .3, swing: .16, parts: still(figure('ranger', 1.04, 'bluetroop')) },
    { size: 2.45, hem: .32, swing: .17, parts: still([...figure('ranger', 1.14, 'bluetroop'), ...marks('bluetroop', 1.15, ['wings', 'halo'])]) }],
  wolf: [{ size: 2.9, hem: .46, swing: .32, beast: true, parts: still([{ m: 'wolf', s: 1.95, dye: 'bluetroop' }, { m: 'knight', s: .92, at: [0, .56, -.02], dye: 'bluetroop' }]) },
    { size: 3.4, hem: .5, swing: .34, beast: true, parts: still([{ m: 'wolf', s: 2.2, dye: 'ice' }, { m: 'aegis', s: .95, at: [0, .64, -.02], dye: 'bluetroop' }, ...marks('bluetroop', 1.05, ['flags', 'wings'], [0, .64, -.02])]) }],
  ram: [{ size: 3.5, hem: 0, swing: 0, parts: still([{ m: 'ram', s: 1.28, dye: 'blue', grade: 3 }, { m: 'standard', s: .62, dye: 'blue', at: [.62, .75, -.7] }, { m: 'standard', s: .62, dye: 'blue', at: [-.62, .75, -.7] }]) },
    { size: 3.9, hem: 0, swing: 0, parts: still([{ m: 'ram', s: 1.4, dye: 'blue', grade: 4 }, { m: 'standard', s: .72, dye: 'blue', at: [.68, .8, -.8] }, { m: 'standard', s: .72, dye: 'blue', at: [-.68, .8, -.8] }, shard(0, 1.95, 0, .8), shard(.5, 1.6, .4, .5), shard(-.5, 1.6, .4, .5)]) }],
  tide: [{ size: 2.2, hem: .2, swing: .1, parts: still(figure('priestess', 1.02, 'bluetroop')) },
    { size: 2.6, hem: .2, swing: .1, parts: still([{ m: 'angel', s: 1.3, dye: 'bluetroop' }, shard(.72, 1.1, .1, .4), shard(-.72, 1.1, .1, .4)]) }],
  falcon: [{ size: 3.1, hem: 0, swing: 0, parts: wings('crow', 'ice', 3.7, [.06, .03, 0]) },
    { size: 3.7, hem: 0, swing: 0, parts: wings('phoenix', 'bluetroop', 1.15, [.14, .08, 0]) }],
  colossus: [{ size: 4.2, hem: .66, swing: .36, parts: still([{ m: 'golem', s: 1.82, dye: 'bluetroop', grade: 3 }, shard(1.05, 2.75, 0, .75), shard(-1.05, 2.75, 0, .75)]) },
    { size: 4.9, hem: .72, swing: .38, parts: still([{ m: 'golem', s: 2.02, dye: 'ice' }, shard(1.15, 3.05, 0, 1), shard(-1.15, 3.05, 0, 1), shard(0, 3.6, -.3, .9), ...marks('bluetroop', 2, ['halo'], [0, .55, 0])]) }],
  warden: [{ size: 1.95, hem: .3, swing: .17, parts: still([{ m: 'knight', s: 1.08, dye: 'redtroop' }]) },
    { size: 2.5, hem: .32, swing: .18, parts: still([{ m: 'aegis', s: 1.22, dye: 'redtroop' }, ...marks('redtroop', 1.22, ['flags', 'plate'])]) }],
  gunner: [{ size: 2.2, hem: .3, swing: .17, parts: still([{ m: 'crossbow', s: 1.2, dye: 'redtroop' }, ...marks('redtroop', 1.1, ['flags'])]) },
    { size: 2.6, hem: .32, swing: .17, parts: still([...figure('engineer', 1.16, 'redtroop'), ...marks('redtroop', 1.16, ['plate', 'halo'])]) }],
  bomber: [{ size: 1.6, hem: .18, swing: .17, parts: still([{ m: 'emberling', s: 1.75, dye: 'redtroop' }]) },
    { size: 2.1, hem: .2, swing: .18, parts: still([{ m: 'emberling', s: 2.05, dye: 'redtroop' }, { m: 'lavarock', s: .42, at: [0, 1.2, 0] }]) }],
  boar: [{ size: 2.9, hem: .38, swing: .28, beast: true, parts: still([{ m: 'boarrider', s: 1.36, dye: 'redtroop' }, ...marks('redtroop', 1.15, ['flags', 'plate'], [0, .5, -.12])]) },
    { size: 3.7, hem: .5, swing: .32, beast: true, parts: still([{ m: 'warlord', s: 1.02, dye: 'redtroop' }, ...marks('redtroop', 1.2, ['wings'], [0, 1.1, -.2])]) }],
  drummer: [{ size: 2.4, hem: .3, swing: .17, parts: still([{ m: 'drummer', s: 1.24, dye: 'redtroop' }, ...marks('redtroop', 1.2, ['flags'])]) },
    { size: 2.7, hem: .32, swing: .18, parts: still([{ m: 'drummer', s: 1.36, dye: 'redtroop' }, ...marks('redtroop', 1.3, ['flags', 'wings', 'halo'])]) }],
  bat: [{ size: 2.8, hem: 0, swing: 0, parts: wings('gargoyle', 'redtroop', 1.8, [.12, .16, 0]) },
    { size: 3.5, hem: 0, swing: 0, parts: wings('wyvern', 'crimson', 1.3, [.18, .18, 0]) }],
  magma: [{ size: 4.2, hem: .66, swing: .36, parts: still([{ m: 'magmabrute', s: 1.78 }, { m: 'lavarock', s: .55, at: [1.05, 2.1, 0] }, { m: 'lavarock', s: .55, at: [-1.05, 2.1, 0] }]) },
    { size: 5.1, hem: .75, swing: .38, parts: still([{ m: 'demon', s: 1.2 }, ...marks('redtroop', 2.1, ['halo'], [0, .8, 0])]) }],
}
/** Three looks: recruits from level 1 camps, veterans from levels 2 and 3, the elite from level 4. Level 5 adds the glowing ring of its direction. */
export const LOOK_AT = [0, 1, 1, 2, 2] as const
export const lookOf = (id: string, look: number) => look ? VETERANS[id][look - 1] : LOOKS[id]
/** Soldiers of every level also stand a little taller. */
const STATURE = [1, 1, 1.08, 1.06, 1.14] as const

/** Both the codex and the battlefield use these poses. The iron head moves with its beam,
 * while the pavilion and wheels stay firmly planted during a siege. */
export function marchParts(id: string, look: Pose, frame: number, armor?: Award): Part[] {
  const parts = [...look.parts([38, 4, -34, 20][frame]), ...uniform(armor, id, look.size, frame === 3)]
  if (id === 'ram') {
    const cart = parts[0]
    const size = typeof cart.s === 'number' ? cart.s : 1
    parts[0] = { ...cart, j: ['root'] }
    const draw = [-.08, 0, -.18, .48][frame] * size
    parts.push({ ...cart, j: ['beam'], at: [0, draw * draw * .18, draw] })
  }
  return parts
}

/** Bends the legs of a standing model into a step and leans it into a blow. */
export function pose(geometry: THREE.BufferGeometry, look: Pose, frame: number) {
  if (!look.hem) { geometry.computeVertexNormals(); return } // wings and the beam have already moved at the joints
  const at = geometry.attributes.position as THREE.BufferAttribute, step = frame === 0 ? 1 : frame === 2 ? -1 : 0
  const bob = frame === 1 ? .05 : 0
  for (let i = 0; i < at.count; i++) {
    let x = at.getX(i), y = at.getY(i), z = at.getZ(i)
    if (look.hem && y < look.hem && step) {
      const leg = (x >= 0 ? 1 : -1) * (look.beast ? z >= 0 ? 1 : -1 : 1) * step, low = 1 - y / look.hem
      z += leg * look.swing * low
      if (leg > 0) y += .07 * low
    }
    if (look.hem) x += step * .03 * y
    y += bob * look.size * .5
    if (frame === 3) {
      // Lean forward from the feet and put the shoulder into it.
      const a = look.size > 3 ? .3 : .38, py = y * Math.cos(a) - z * Math.sin(a) * .4
      z = z + y * Math.sin(a) * .8 + .04 * look.size; y = py
      const turn = .3 * Math.min(1, Math.max(0, y)), nx = x * Math.cos(turn) + z * Math.sin(turn) * .4
      x = nx
    }
    at.setXYZ(i, x, y, z)
  }
  at.needsUpdate = true
  geometry.computeVertexNormals()
}

/** Which photograph shows a body walking or striking in a direction, seen from a camera turned by `turn`. */
export function facing(heading: number, turn: number): { dir: number; flip: number } {
  const c = Math.cos(heading - turn), s = Math.sin(heading - turn)
  return { dir: Math.round(Math.atan2(s, Math.abs(c)) / (Math.PI / 4)) + 2, flip: c < -.05 ? -1 : 1 }
}

/** How many metres one photograph has to cover so that no pose, seen from any side, is cut off, and how high its middle lies. */
function frame(poses: readonly THREE.BufferGeometry[]): [size: number, lift: number] {
  let wide = 0, low = Infinity, high = -Infinity
  const up = Math.cos(TILT), away = Math.sin(TILT)
  for (let dir = 0; dir < DIRS; dir++) {
    const turn = Math.PI / 2 - (dir - 2) * Math.PI / 4, cos = Math.cos(turn), sin = Math.sin(turn)
    for (const { attributes: { position } } of poses) {
      const v = position.array
      for (let k = 0; k < v.length; k += 3) {
        const x = Math.abs(v[k] * cos + v[k + 2] * sin), y = v[k + 1] * up - (v[k + 2] * cos - v[k] * sin) * away
        if (x > wide) wide = x
        if (y < low) low = y
        if (y > high) high = y
      }
    }
  }
  return [Math.max(wide * 2, high - low), (high + low) / 2 / up]
}
export interface Sheet { target: THREE.WebGLRenderTarget; frames: [size: number, lift: number][] }
/** Photographs every troop type in one of its three looks. Returns a ready texture in display colours with a dark army-coloured outline. */
export function bakeAtlas(renderer: THREE.WebGLRenderer, kit: Kit, rank = 0, side?: number, armor?: Award): Sheet {
  const raw = new THREE.WebGLRenderTarget(SIZE, SIZE, { samples: 4, depthBuffer: true, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter })
  const material = new THREE.ShaderMaterial({
    vertexColors: true, uniforms: { cell: { value: new THREE.Vector4() } },
    // `cell` holds the middle of a photograph in the atlas, half the metres it covers and how high its middle lies.
    vertexShader: `attribute float glow; uniform vec4 cell; varying vec3 vColor2; varying vec3 vN; varying float vG; varying vec2 vAt;
      void main(){ vColor2 = color; vG = glow; vN = normalize(mat3(modelMatrix) * normal);
        vec4 at = projectionMatrix * viewMatrix * (modelMatrix * vec4(position, 1.) - vec4(0., cell.w, 0., 0.));
        vAt = at.xy / cell.z; gl_Position = vec4(cell.xy + vAt * ${(CELL / SIZE).toFixed(8)}, at.zw); }`,
    fragmentShader: `varying vec3 vColor2; varying vec3 vN; varying float vG; varying vec2 vAt;
      void main(){
        if (max(abs(vAt.x), abs(vAt.y)) > 1.) discard;
        float sun = max(0., dot(vN, normalize(vec3(-.42, .8, .5)))), sky = .5 + .5 * vN.y;
        vec3 c = vColor2 * (sun * 1.02 + mix(.36, .62, sky));
        c = mix(c, vColor2 * 1.3, vG);
        gl_FragColor = vec4(pow(clamp(c, 0., 1.), vec3(1. / 2.2)), 1.);
      }` })
  const scene = new THREE.Scene(), camera = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 40), poses: THREE.BufferGeometry[] = []
  camera.position.set(0, Math.sin(TILT) * 12, Math.cos(TILT) * 12); camera.lookAt(0, 0, 0)
  const frames = UNITS.map((unit, type): [number, number] => {
    const look = lookOf(unit.id, rank), own = [0, 1, 2, 3].map(step => {
      const geometry = kit.build(marchParts(unit.id, look, step, side === unit.side ? armor : undefined)).toNonIndexed()
      pose(geometry, look, step)
      return geometry
    })
    poses.push(...own)
    // Six pixels of air all round leave room for the outline and keep the smaller copies of the sheet clean.
    const [size, lift] = frame(own), whole = size * CELL / (CELL - 12), half = whole / 2
    for (const [step, geometry] of own.entries()) {
      for (let dir = 0; dir < DIRS; dir++) {
        const n = type * DIRS * POSES + dir * POSES + step, mesh = new THREE.Mesh(geometry, material)
        const cell = new THREE.Vector4((n % COLS + .5) * CELL / SIZE * 2 - 1, (Math.floor(n / COLS) + .5) * CELL / SIZE * 2 - 1, half, lift)
        mesh.rotation.y = Math.PI / 2 - (dir - 2) * Math.PI / 4
        mesh.frustumCulled = false
        mesh.onBeforeRender = () => { material.uniforms.cell.value.copy(cell); material.uniformsNeedUpdate = true }
        scene.add(mesh)
      }
    }
    return [whole, lift]
  })
  const before = { target: renderer.getRenderTarget(), auto: renderer.autoClear, color: renderer.getClearColor(new THREE.Color()).clone(), alpha: renderer.getClearAlpha() }
  // One render for all of them: the renderer resolves the whole atlas after each, which takes seconds without a graphics card.
  renderer.setRenderTarget(raw); renderer.setClearColor(0, 0); renderer.clear(); renderer.autoClear = false
  renderer.render(scene, camera)
  poses.forEach(geometry => geometry.dispose())
  // Second pass: a one-pixel outline keeps single soldiers readable inside a crowd.
  const out = new THREE.WebGLRenderTarget(SIZE, SIZE, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter })
  const flat = new THREE.ShaderMaterial({
    uniforms: { map: { value: raw.texture }, rows: { value: new Float32Array(UNITS.map(u => u.side)) } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy * 2., 0., 1.); }',
    fragmentShader: `uniform sampler2D map; uniform float rows[${UNITS.length}]; varying vec2 vUv;
      void main(){
        vec4 c = texture2D(map, vUv);
        float near = c.a; vec2 px = vec2(1.6 / ${SIZE}.);
        for (int i = 0; i < 8; i++) { float a = float(i) * .7854; near = max(near, texture2D(map, vUv + vec2(cos(a), sin(a)) * px).a); }
        vec2 g = floor(vUv * ${SIZE}. / ${CELL}.);
        int type = int(floor((g.y * ${COLS}. + g.x) / ${DIRS * POSES}.));
        float side = 0.;
        for (int i = 0; i < ${UNITS.length}; i++) if (i == type) side = rows[i];
        vec3 edge = mix(vec3(.03, .09, .3), vec3(.3, .03, .04), side);
        vec3 body = c.rgb / max(c.a, .01); body *= mix(vec3(.86, .98, 1.2), vec3(1.08, .95, .92), side);
        gl_FragColor = vec4(mix(edge, body, c.a), max(c.a, near));
      }`, depthTest: false, depthWrite: false })
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), flat)
  quad.frustumCulled = false
  const stage = new THREE.Scene()
  stage.add(quad)
  renderer.setRenderTarget(out); renderer.clear(); renderer.render(stage, camera)
  renderer.setRenderTarget(before.target); renderer.autoClear = before.auto; renderer.setClearColor(before.color, before.alpha)
  raw.dispose(); material.dispose(); flat.dispose(); quad.geometry.dispose()
  return { target: out, frames }
}

const LIMIT = 3000
const SCHOOL_TONE: Readonly<Record<string, readonly [number, number, number] | undefined>> = Object.fromEntries(Object.entries(SCHOOLS).map(([id, school]) => [id, school.tone]))
const FLY = 3.1
export class Army {
  readonly group = new THREE.Group()
  private readonly geometry = new THREE.InstancedBufferGeometry()
  private readonly path = new THREE.InstancedBufferAttribute(new Float32Array(LIMIT * 4), 4).setUsage(THREE.DynamicDrawUsage)
  private readonly look = new THREE.InstancedBufferAttribute(new Float32Array(LIMIT * 4), 4).setUsage(THREE.DynamicDrawUsage)
  private readonly tint = new THREE.InstancedBufferAttribute(new Float32Array(LIMIT * 4), 4).setUsage(THREE.DynamicDrawUsage)
  private readonly bulk = new THREE.InstancedBufferAttribute(new Float32Array(LIMIT * 3), 3).setUsage(THREE.DynamicDrawUsage)
  /** Colour of the ring at a soldier's feet; black for none. */
  private readonly ring = new THREE.InstancedBufferAttribute(new Float32Array(LIMIT * 3), 3).setUsage(THREE.DynamicDrawUsage)
  private readonly uniforms = { atlas: { value: null as THREE.Texture | null }, atlas1: { value: null as THREE.Texture | null }, atlas2: { value: null as THREE.Texture | null }, mixing: { value: 1 }, enlarge: { value: 1 }, sway: { value: 0 } }
  private readonly gaze = new Float32Array(8192)
  private readonly materials: THREE.ShaderMaterial[] = []
  private readonly quads: THREE.BufferGeometry[] = []
  /** One sheet of photographs per look; the later ones follow when there is a quiet moment. */
  private readonly sheets: (Sheet | null)[] = [null, null, null]
  /** Turn of the camera around the vertical axis. */
  turn = 0

  constructor(private readonly renderer: THREE.WebGLRenderer, private readonly kit: Kit, private readonly side?: number, private readonly armor?: Award) {
    this.bake(0)
    const quad = new THREE.PlaneGeometry(1, 1)
    this.quads.push(quad)
    this.geometry.index = quad.index
    this.geometry.setAttribute('position', quad.attributes.position)
    this.geometry.setAttribute('uv', quad.attributes.uv)
    this.geometry.setAttribute('path', this.path); this.geometry.setAttribute('look', this.look); this.geometry.setAttribute('tint', this.tint); this.geometry.setAttribute('bulk', this.bulk); this.geometry.setAttribute('ring', this.ring)
    this.geometry.instanceCount = 0
    const place = `attribute vec4 path; attribute vec4 look; attribute vec4 tint; attribute vec3 bulk;
      uniform float mixing; uniform float enlarge;
      vec3 spot() { vec2 p = mix(path.xy, path.zw, mixing); return vec3(p.x, look.w, p.y); }`
    // Both faces: a soldier walking left is the mirrored picture, and mirroring turns the quad's back to the camera.
    const body = new THREE.ShaderMaterial({ uniforms: this.uniforms, side: THREE.DoubleSide,
      vertexShader: `${place} varying vec2 vUv; varying vec4 vTint; varying float vLook;
        void main() {
          vec4 at = viewMatrix * vec4(spot(), 1.);
          at.xy += position.xy * vec2(look.y, 1.) * bulk.x * enlarge + vec2(0., bulk.y * ${Math.cos(TILT).toFixed(4)} * enlarge);
          at.z += .5;
          gl_Position = projectionMatrix * at;
          float cell = look.x, col = mod(cell, ${COLS}.), row = floor(cell / ${COLS}.);
          vUv = (vec2(col, row) + uv) * ${(CELL / SIZE).toFixed(8)};
          vTint = tint; vLook = look.z;
        }`,
      fragmentShader: `uniform sampler2D atlas; uniform sampler2D atlas1; uniform sampler2D atlas2; varying vec2 vUv; varying vec4 vTint; varying float vLook;
        void main() {
          vec4 c = vLook < .5 ? texture2D(atlas, vUv) : vLook < 1.5 ? texture2D(atlas1, vUv) : texture2D(atlas2, vUv);
          if (c.a < .5) discard;
          gl_FragColor = vec4(mix(c.rgb, vTint.rgb, vTint.a), 1.);
        }` })
    const shade = new THREE.ShaderMaterial({ uniforms: this.uniforms, side: THREE.DoubleSide, transparent: true, depthWrite: false,
      vertexShader: `${place} attribute vec3 ring; varying vec2 vUv; varying float vDim; varying vec3 vRing;
        void main() {
          vec3 p = spot(); float high = p.y;
          vRing = ring; bool lit = ring.x + ring.y + ring.z > 0.;
          vec2 r = position.xy * bulk.z * enlarge * (high > 1. ? .5 : .56) * (lit ? 1.25 : 1.);
          gl_Position = projectionMatrix * viewMatrix * vec4(p.x + r.x * 1.1 + .1 + high * .35, .05, p.z + r.y * (lit ? 1.02 : .82) + .04 + high * .2, 1.);
          vUv = uv - .5; vDim = high > 1. ? .24 : .4;
        }`,
      fragmentShader: `varying vec2 vUv; varying float vDim; varying vec3 vRing; void main() {
        float r = length(vUv); gl_FragColor = vec4(.03, .04, .09, vDim * smoothstep(.5, .16, r));
        float on = smoothstep(.09, .02, abs(r - .39)); if (vRing.x + vRing.y + vRing.z > 0.) gl_FragColor = mix(gl_FragColor, vec4(vRing, .8), on); }` })
    this.materials.push(body, shade)
    const shadows = new THREE.Mesh(this.geometry, shade), bodies = new THREE.Mesh(this.geometry, body)
    shadows.renderOrder = 3; bodies.renderOrder = 4
    shadows.frustumCulled = bodies.frustumCulled = false
    this.group.add(shadows, bodies)
  }
  /** The graphics context came back empty, so take the photographs again. */
  rebake() { this.sheets.forEach((sheet, look) => { if (sheet) this.bake(look) }) }
  private bake(look: number) {
    this.sheets[look]?.target.dispose()
    const sheet = this.sheets[look] = bakeAtlas(this.renderer, this.kit, look, this.side, this.armor)
    this.uniforms[(['atlas', 'atlas1', 'atlas2'] as const)[look]].value = sheet.target.texture
  }
  /** Photographs one more look. Returns whether there is anything left to do. */
  prepare() {
    const next = this.sheets.indexOf(null)
    if (next >= 0) this.bake(next)
    return this.sheets.includes(null)
  }
  set enlarge(value: number) { this.uniforms.enlarge.value = value }

  /** Copies the state of the battle after a step. */
  sync(battle: Battle) {
    const { x, y, px, py, type, side, alive, heading, fighting, slow, drum, gen, time, sides, rank, primed, flung, brood, kin, burning, marked } = battle, ring = this.ring.array as Float32Array
    const path = this.path.array as Float32Array, look = this.look.array as Float32Array, tint = this.tint.array as Float32Array, bulk = this.bulk.array as Float32Array
    let n = 0
    for (let i = 0; i < battle.top && n < LIMIT; i++) {
      if (!alive[i]) continue
      let which: number = LOOK_AT[rank[i] - 1]
      while (!this.sheets[which]) which--
      const def = UNITS[type[i]], pose = lookOf(def.id, which), stature = STATURE[rank[i] - 1], air = def.armor === 'air', own = sides[side[i]]
      let turn = heading[i] - this.gaze[i]
      turn -= Math.round(turn / (Math.PI * 2)) * Math.PI * 2
      this.gaze[i] += turn * .4
      const { dir, flip } = facing(this.gaze[i], this.turn)
      const beat = time * (air ? 5.5 : 1.6 + def.speed * .75) + i * .37 + gen[i] * .11
      const moved = Math.abs(x[i] - px[i]) + Math.abs(y[i] - py[i]) > .02
      const strike = fighting[i] && (beat * (def.range > 3 ? .75 : 1.2)) % 1 < .45
      const frame = strike ? 3 : air || moved || fighting[i] ? [0, 1, 2, 1][Math.floor(beat * 2) % 4] : 1
      const k = n * 4
      path[k] = px[i]; path[k + 1] = py[i]; path[k + 2] = x[i]; path[k + 3] = y[i]
      look[k] = type[i] * DIRS * POSES + dir * POSES + frame; look[k + 1] = flip; look[k + 2] = which
      // Whoever was hit by a charge sails through the air.
      const left = (flung[i] - time) / FLING
      look[k + 3] = air ? FLY + Math.sin(time * 3 + i) * .18 : left > 0 ? Math.sin(left * Math.PI) * 1.1 : 0
      // Tints: invincible, frenzied, frozen, drummed on.
      let r = 1, g = 1, b = 1, a = 0
      if (time < own.safeUntil) { r = 1; g = .88; b = .45; a = .34 + .14 * Math.sin(time * 12 + i) }
      else if (time < slow[i]) { r = .62; g = .9; b = 1; a = .42 }
      else if (time < burning[i]) { r = 1; g = .5; b = .12; a = .24 + .12 * Math.sin(time * 14 + i) }
      else if (time < marked[i]) { r = .72; g = .4; b = 1; a = .28 }
      else if (time < own.rageUntil) { if (side[i]) { r = 1; g = .3; b = .1 } else { r = .4; g = 1; b = 1 } a = .26 + .12 * Math.sin(time * 10 + i) }
      else if (time < own.guardUntil) { r = 1; g = .75; b = .5; a = .22 }
      else if (time < battle.sheltered[i]) { r = .35; g = 1; b = .78; a = .25 }
      else if (time < drum[i]) { r = 1; g = .85; b = .5; a = .1 }
      // A charge that is still to come shimmers.
      else if (primed[i]) { r = 1; g = .95; b = .7; a = .1 + .1 * Math.sin(time * 7 + i) }
      tint[k] = r; tint[k + 1] = g; tint[k + 2] = b; tint[k + 3] = a
      const [size, lift] = this.sheets[which]!.frames[type[i]]
      bulk[n * 3] = size * stature; bulk[n * 3 + 1] = lift * stature; bulk[n * 3 + 2] = pose.size * stature
      const tone = SCHOOL_TONE[kin[brood[i]]?.school ?? '']
      ring[n * 3] = tone?.[0] ?? 0; ring[n * 3 + 1] = tone?.[1] ?? 0; ring[n * 3 + 2] = tone?.[2] ?? 0
      n++
    }
    this.geometry.instanceCount = n
    for (const attribute of [this.path, this.look, this.tint, this.bulk, this.ring]) {
      attribute.clearUpdateRanges(); attribute.addUpdateRange(0, n * attribute.itemSize); attribute.needsUpdate = true
    }
  }
  /** `mix` runs from 0 to 1 between two steps of the simulation. */
  blend(mix: number) { this.uniforms.mixing.value = mix }
  dispose() {
    this.sheets.forEach(sheet => sheet?.target.dispose()); this.geometry.dispose()
    this.quads.forEach(q => q.dispose()); this.materials.forEach(m => m.dispose())
  }
}
