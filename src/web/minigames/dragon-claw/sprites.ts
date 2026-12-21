// Two thousand soldiers in one draw call. Every troop type is photographed once from five sides and in four poses into
// an atlas; the battlefield then shows flat cut-outs that always face the camera. The camera never tilts, so the
// photographs match the real 3D buildings around them.
import * as THREE from 'three'
import { UNITS } from './content'
import type { Battle } from './engine'
import type { Dye, Kit, Part } from './kit'

/** How far the camera looks down, in radians. */
export const TILT = 54 * Math.PI / 180
const DIRS = 5, POSES = 4, COLS = 17, SIZE = 2048, CELL = Math.floor(SIZE / COLS)

export interface Pose {
  /** Metres one photograph covers, and how high above the feet its centre lies. */
  size: number; lift: number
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
  talon: { size: 1.75, lift: .6, hem: .26, swing: .17, parts: still([{ m: 'footman', s: 1.12, dye: 'bluetroop' }]) },
  galer: { size: 1.75, lift: .6, hem: .3, swing: .16, parts: still([{ m: 'elf', s: 1.12, dye: 'bluetroop' }]) },
  wolf: { size: 2.5, lift: .75, hem: .42, swing: .3, beast: true,
    parts: still([{ m: 'wolf', s: 1.75, dye: 'bluetroop' }, { m: 'footman', s: .92, at: [0, .52, -.02], dye: 'bluetroop' }]) },
  ram: { size: 3.1, lift: .7, hem: 0, swing: 0, parts: still([{ m: 'ram', s: 1.18, dye: 'blue' }]) },
  tide: { size: 2.1, lift: .8, hem: .2, swing: .1, parts: still([{ m: 'sorceress', j: ['body'], s: .98 }, { m: 'sorceress', j: ['arm'], s: .98, at: [.3, .74, .05] }]) },
  falcon: { size: 2.6, lift: 0, hem: 0, swing: 0, parts: wings('crow', 'bluetroop', 3.1, [.06, .03, 0]) },
  colossus: { size: 3.6, lift: 1.25, hem: .62, swing: .34, parts: still([{ m: 'golem', s: 1.65, dye: 'bluetroop' }]) },
  warden: { size: 1.8, lift: .6, hem: .28, swing: .16, parts: still([{ m: 'legionary', s: 1.1, dye: 'redtroop' }]) },
  gunner: { size: 1.9, lift: .6, hem: .28, swing: .16, parts: still([{ m: 'crossbow', s: 1.12, dye: 'redtroop' }]) },
  bomber: { size: 1.3, lift: .4, hem: .16, swing: .16, parts: still([{ m: 'imp', s: 1.3, dye: 'redtroop' }]) },
  boar: { size: 2.5, lift: .75, hem: .34, swing: .26, beast: true, parts: still([{ m: 'boarrider', s: 1.22, dye: 'redtroop' }]) },
  drummer: { size: 2.0, lift: .65, hem: .28, swing: .16, parts: still([{ m: 'drummer', s: 1.14, dye: 'redtroop' }]) },
  bat: { size: 2.1, lift: 0, hem: 0, swing: 0, parts: wings('bat', 'redtroop', 1.75, [.1, .04, 0]) },
  magma: { size: 3.7, lift: 1.3, hem: .6, swing: .34, parts: still([{ m: 'magmabrute', s: 1.6 }]) },
}

/** Bends the legs of a standing model into a step and leans it into a blow. */
function pose(geometry: THREE.BufferGeometry, look: Pose, frame: number) {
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

/** Photographs every troop type. Returns a ready texture in display colours with a dark army-coloured outline. */
export function bakeAtlas(renderer: THREE.WebGLRenderer, kit: Kit): THREE.WebGLRenderTarget {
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
  UNITS.forEach((unit, type) => {
    const look = LOOKS[unit.id], half = look.size / 2 * (CELL / (CELL - 4))
    for (let frame = 0; frame < POSES; frame++) {
      const geometry = kit.build(look.parts([38, 4, -34, 20][frame]))
      pose(geometry, look, frame); poses.push(geometry)
      for (let dir = 0; dir < DIRS; dir++) {
        const n = type * DIRS * POSES + dir * POSES + frame, mesh = new THREE.Mesh(geometry, material)
        const cell = new THREE.Vector4((n % COLS + .5) * CELL / SIZE * 2 - 1, (Math.floor(n / COLS) + .5) * CELL / SIZE * 2 - 1, half, look.lift)
        mesh.rotation.y = Math.PI / 2 - (dir - 2) * Math.PI / 4
        mesh.frustumCulled = false
        mesh.onBeforeRender = () => { material.uniforms.cell.value.copy(cell); material.uniformsNeedUpdate = true }
        scene.add(mesh)
      }
    }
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
  return out
}

const LIMIT = 3000
const FLY = 3.1
export class Army {
  readonly group = new THREE.Group()
  private readonly geometry = new THREE.InstancedBufferGeometry()
  private readonly path = new THREE.InstancedBufferAttribute(new Float32Array(LIMIT * 4), 4).setUsage(THREE.DynamicDrawUsage)
  private readonly look = new THREE.InstancedBufferAttribute(new Float32Array(LIMIT * 4), 4).setUsage(THREE.DynamicDrawUsage)
  private readonly tint = new THREE.InstancedBufferAttribute(new Float32Array(LIMIT * 4), 4).setUsage(THREE.DynamicDrawUsage)
  private readonly bulk = new THREE.InstancedBufferAttribute(new Float32Array(LIMIT * 2), 2).setUsage(THREE.DynamicDrawUsage)
  private readonly uniforms = { atlas: { value: null as THREE.Texture | null }, mixing: { value: 1 }, enlarge: { value: 1 }, sway: { value: 0 } }
  private readonly gaze = new Float32Array(8192)
  private readonly materials: THREE.ShaderMaterial[] = []
  private readonly quads: THREE.BufferGeometry[] = []
  private atlas: THREE.WebGLRenderTarget
  /** Turn of the camera around the vertical axis. */
  turn = 0

  constructor(private readonly renderer: THREE.WebGLRenderer, private readonly kit: Kit) {
    this.atlas = bakeAtlas(renderer, kit)
    this.uniforms.atlas.value = this.atlas.texture
    const quad = new THREE.PlaneGeometry(1, 1)
    this.quads.push(quad)
    this.geometry.index = quad.index
    this.geometry.setAttribute('position', quad.attributes.position)
    this.geometry.setAttribute('uv', quad.attributes.uv)
    this.geometry.setAttribute('path', this.path); this.geometry.setAttribute('look', this.look); this.geometry.setAttribute('tint', this.tint); this.geometry.setAttribute('bulk', this.bulk)
    this.geometry.instanceCount = 0
    const place = `attribute vec4 path; attribute vec4 look; attribute vec4 tint; attribute vec2 bulk;
      uniform float mixing; uniform float enlarge;
      vec3 spot() { vec2 p = mix(path.xy, path.zw, mixing); return vec3(p.x, look.w, p.y); }`
    // Both faces: a soldier walking left is the mirrored picture, and mirroring turns the quad's back to the camera.
    const body = new THREE.ShaderMaterial({ uniforms: this.uniforms, side: THREE.DoubleSide,
      vertexShader: `${place} varying vec2 vUv; varying vec4 vTint;
        void main() {
          vec4 at = viewMatrix * vec4(spot(), 1.);
          at.xy += position.xy * vec2(look.y, 1.) * bulk.x * enlarge + vec2(0., bulk.y * ${Math.cos(TILT).toFixed(4)} * enlarge);
          at.z += .5;
          gl_Position = projectionMatrix * at;
          float cell = look.x, col = mod(cell, ${COLS}.), row = floor(cell / ${COLS}.);
          vUv = (vec2(col, row) + uv) * ${(CELL / SIZE).toFixed(8)};
          vTint = tint;
        }`,
      fragmentShader: `uniform sampler2D atlas; varying vec2 vUv; varying vec4 vTint;
        void main() {
          vec4 c = texture2D(atlas, vUv);
          if (c.a < .5) discard;
          gl_FragColor = vec4(mix(c.rgb, vTint.rgb, vTint.a), 1.);
        }` })
    const shade = new THREE.ShaderMaterial({ uniforms: this.uniforms, side: THREE.DoubleSide, transparent: true, depthWrite: false,
      vertexShader: `${place} varying vec2 vUv; varying float vDim;
        void main() {
          vec3 p = spot(); float high = p.y;
          vec2 r = position.xy * bulk.x * enlarge * (high > 1. ? .5 : .56);
          gl_Position = projectionMatrix * viewMatrix * vec4(p.x + r.x * 1.1 + .1 + high * .35, .05, p.z + r.y * .82 + .04 + high * .2, 1.);
          vUv = uv - .5; vDim = high > 1. ? .24 : .4;
        }`,
      fragmentShader: 'varying vec2 vUv; varying float vDim; void main() { gl_FragColor = vec4(.03, .04, .09, vDim * smoothstep(.5, .16, length(vUv))); }' })
    this.materials.push(body, shade)
    const shadows = new THREE.Mesh(this.geometry, shade), bodies = new THREE.Mesh(this.geometry, body)
    shadows.renderOrder = 3; bodies.renderOrder = 4
    shadows.frustumCulled = bodies.frustumCulled = false
    this.group.add(shadows, bodies)
  }
  /** The graphics context came back empty, so take the photographs again. */
  rebake() {
    this.atlas.dispose()
    this.atlas = bakeAtlas(this.renderer, this.kit)
    this.uniforms.atlas.value = this.atlas.texture
  }
  set enlarge(value: number) { this.uniforms.enlarge.value = value }

  /** Copies the state of the battle after a step. */
  sync(battle: Battle) {
    const { x, y, px, py, type, side, alive, heading, fighting, slow, drum, gen, time, sides } = battle
    const path = this.path.array as Float32Array, look = this.look.array as Float32Array, tint = this.tint.array as Float32Array, bulk = this.bulk.array as Float32Array
    let n = 0
    for (let i = 0; i < battle.top && n < LIMIT; i++) {
      if (!alive[i]) continue
      const def = UNITS[type[i]], pose = LOOKS[def.id], air = def.armor === 'air', own = sides[side[i]]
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
      look[k] = type[i] * DIRS * POSES + dir * POSES + frame; look[k + 1] = flip; look[k + 2] = 0
      look[k + 3] = air ? FLY + Math.sin(time * 3 + i) * .18 : 0
      // Tints: invincible, frenzied, frozen, drummed on.
      let r = 1, g = 1, b = 1, a = 0
      if (time < own.safeUntil) { r = 1; g = .88; b = .45; a = .34 + .14 * Math.sin(time * 12 + i) }
      else if (time < slow[i]) { r = .62; g = .9; b = 1; a = .42 }
      else if (time < own.rageUntil) { if (side[i]) { r = 1; g = .3; b = .1 } else { r = .4; g = 1; b = 1 } a = .26 + .12 * Math.sin(time * 10 + i) }
      else if (time < own.guardUntil) { r = 1; g = .75; b = .5; a = .22 }
      else if (time < drum[i]) { r = 1; g = .85; b = .5; a = .1 }
      tint[k] = r; tint[k + 1] = g; tint[k + 2] = b; tint[k + 3] = a
      bulk[n * 2] = pose.size; bulk[n * 2 + 1] = pose.lift
      n++
    }
    this.geometry.instanceCount = n
    for (const attribute of [this.path, this.look, this.tint, this.bulk]) {
      attribute.clearUpdateRanges(); attribute.addUpdateRange(0, n * attribute.itemSize); attribute.needsUpdate = true
    }
  }
  /** `mix` runs from 0 to 1 between two steps of the simulation. */
  blend(mix: number) { this.uniforms.mixing.value = mix }
  dispose() {
    this.atlas.dispose(); this.geometry.dispose()
    this.quads.forEach(q => q.dispose()); this.materials.forEach(m => m.dispose())
  }
}
