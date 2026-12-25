import * as THREE from 'three'
import { BREW, brewing } from './brewing'
import type { Enemy, Engine } from './engine'
import { ENEMY_GLYPHS, enemyStatuses, rivalStance, type EnemyGlyph } from './enemyGlyphs'
import type { Effects } from './fx'
import type { TacticEvent } from './enemyTactics'
import { HORDE_COMMANDERS } from './hordeWaves'

type Flash = { glyph: EnemyGlyph; left: number; resisted: boolean }

const TAU = Math.PI * 2
const symbols = Object.keys(ENEMY_GLYPHS) as EnemyGlyph[]
const styles = Object.fromEntries(symbols.map((id, index) =>
  [id, { index, color: new THREE.Color(ENEMY_GLYPHS[id].color) }])) as Record<EnemyGlyph, { index: number; color: THREE.Color }>

/** Symbols to a row of the sheet, and rows. */
const CELLS = 6
// Rasterise the same field-guide shapes only once. The extra border keeps adjacent
// symbols from bleeding into one another under minification on a distant road.
export function glyphAtlas(paths: string[]) {
  if (typeof document === 'undefined' || typeof Path2D === 'undefined') return null
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = CELLS * 64
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  ctx.fillStyle = '#fff'
  paths.forEach((path, i) => {
    ctx.setTransform(3, 0, 0, 3, i % CELLS * 64 + 2, Math.floor(i / CELLS) * 64 + 2)
    ctx.fill(new Path2D(path), 'evenodd')
  })
  const map = new THREE.CanvasTexture(canvas)
  map.flipY = false
  return map
}

const shared = `
  varying vec2 p;
  varying vec4 data;
  varying vec3 ink;
`
const vertex = shared + `
  attribute vec4 anchor;
  attribute vec4 info;
  attribute vec3 tint;
  uniform vec2 pixel;
  void main(){
    p = position.xy;
    data = info;
    ink = tint;
    #ifdef GROUND
      vec3 centre = anchor.xyz + vec3(p.x, 0., -p.y) * anchor.w;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(centre, 1.);
    #else
      gl_Position = projectionMatrix * modelViewMatrix * vec4(anchor.xyz, 1.);
      gl_Position.xy += (p * anchor.w + info.xy) * pixel * gl_Position.w;
    #endif
  }
`
const crest = shared + `
  uniform sampler2D atlas;
  void main(){
    float r = length(p);
    float aa = max(.03, fwidth(r) * .6);
    if (r > 1.) discard;
    // Interpolation can turn slot 5 into 4.999999 on a tilted camera.
    float slot = floor(data.z + .5);
    vec2 cell = vec2(mod(slot, ${CELLS}.), floor(slot / ${CELLS}.));
    vec2 uv = vec2(p.x, -p.y) * .64 + .5;
    float glyph = texture2D(atlas, (cell + clamp(uv, 0., 1.)) / ${CELLS}.).a;
    float edge = smoothstep(.77-aa, .77+aa, r);
    float ring = 0.;
    if (data.w >= 0.) {
      float sweep = fract(atan(p.x, p.y) / 6.2831853 + 1.);
      ring = step(sweep, data.w);
    }
    vec3 backing = mix(vec3(.009, .015, .036), ink * .18, edge);
    vec3 color = mix(backing, ink, glyph);
    color = mix(color, data.w > 1. ? vec3(.22, .74, 1.) : ink, edge * ring);
    gl_FragColor = vec4(color, (.93 + .07 * glyph) * (1. - smoothstep(.98-aa, 1., r)));
    if (data.w < -1.5) gl_FragColor = vec4(mix(ink, vec3(1.), .45*(1.-r)), .94*(1.-smoothstep(.42,1.,r)));
    #include <colorspace_fragment>
  }
`
// At full radius the boundary stays fixed. Inbound teeth rotate and a second
// hoop contracts towards the caster, so the tell never misrepresents the reach.
const seal = shared + `
  void main(){
    float r = length(p);
    float aa = clamp(fwidth(r) * .75, .006, .065);
    if (r > 1.) discard;
    float angle = atan(p.y, p.x) / 6.2831853;
    float theta = angle + data.y;
    float tooth = abs(fract(theta * 8.) - .5);
    float band = 1. - smoothstep(.014, .014+aa, abs(r-.955));
    float dash = (1. - smoothstep(.018,.018+aa,abs(r-.852))) * step(.2, tooth);
    float arrow = 1. - smoothstep(.07,.07+aa,abs(r-.735) + 1.45 * tooth);
    float charge = 1. - smoothstep(.013,.013+aa,abs(r-(.69-.46*data.x)));
    float glow = .18 * smoothstep(.35, .98, r);
    float edge = max(max(band, dash * .68), max(arrow, charge * .78));
    vec3 color = mix(ink*.56, ink, edge) + vec3(.24 * arrow);
    gl_FragColor = vec4(color, min(1.,edge + glow) * data.z);
    #include <colorspace_fragment>
  }
`

/** Two bounded draws regardless of how many squads are present. */
export class Marks {
  readonly geometry = new THREE.InstancedBufferGeometry()
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>
  readonly pixel = new THREE.Vector2()
  private readonly anchor: THREE.InstancedBufferAttribute
  private readonly info: THREE.InstancedBufferAttribute
  private readonly tint: THREE.InstancedBufferAttribute
  private n = 0

  constructor(private capacity: number, ground: boolean, texture: THREE.Texture | null, groundShader = seal) {
    const g = this.geometry
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1,-1,0, 1,-1,0, 1,1,0, -1,1,0], 3))
    g.setIndex([0,1,2,0,2,3])
    const attribute = (name: string, size: number) => {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(capacity * size), size)
      a.setUsage(THREE.DynamicDrawUsage)
      g.setAttribute(name, a)
      return a
    }
    this.anchor = attribute('anchor', 4)
    this.info = attribute('info', 4)
    this.tint = attribute('tint', 3)
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { pixel: {value: this.pixel}, atlas: {value: texture} },
      defines: ground ? { GROUND: 1 } : {},
      vertexShader: vertex, fragmentShader: ground ? groundShader : crest,
      transparent: true, depthWrite: false, depthTest: ground,
      polygonOffset: ground, polygonOffsetFactor: -5, polygonOffsetUnits: -90,
    }))
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = ground ? 4 : 22
    this.mesh.name = ground ? 'Enemy cast ranges' : 'Enemy status crests'
    this.mesh.visible = false
    g.instanceCount = 0
  }
  begin() { this.n = 0 }
  put(id: EnemyGlyph | THREE.Color, x: number, y: number, z: number, radius: number, a: number, b: number, c: number, d: number) {
    if (this.n >= this.capacity) return
    const i = this.n++, color = typeof id === 'string' ? styles[id].color : id
    this.anchor.setXYZW(i, x, y, z, radius)
    this.info.setXYZW(i, a, b, c, d)
    this.tint.setXYZ(i, color.r, color.g, color.b)
  }
  end() {
    this.mesh.visible = this.n > 0
    this.geometry.instanceCount = this.n
    if (this.n) for (const attr of [this.anchor, this.info, this.tint]) {
      attr.clearUpdateRanges()
      attr.addUpdateRange(0, attr.itemSize * this.n)
      attr.needsUpdate = true
    }
  }
  dispose() {
    this.geometry.dispose()
    this.mesh.material.dispose()
  }
}

/** A long cast is read directly from the unit, so it follows a moving caster
 * and vanishes on the first interrupted frame. Only impact echoes need timers. */
export class EnemyVfx {
  readonly group = new THREE.Group()
  private readonly texture = glyphAtlas(symbols.map(id => ENEMY_GLYPHS[id].path))
  private readonly crests = new Marks(2048, false, this.texture)
  private readonly seals = new Marks(96, true, null)
  private readonly flashes = new Map<number, Flash>()
  private readonly states: EnemyGlyph[] = []
  private time = 0
  private diameter = 14
  private camera?: THREE.Camera
  private readonly projected = new THREE.Vector3()
  private readonly anchors = symbols.map(() => [] as number[])
  private crowded = false
  private impacts = 0
  private step = 0
  private trails = 0

  /** Whether old spells have a windup in this battle. */
  brews = false

  constructor(private fx: Pick<Effects, 'vfx' | 'reduced' | 'rune' | 'ring'>) {
    this.group.add(this.crests.mesh, this.seals.mesh)
  }

  begin(dt: number, width: number, height: number, count: number, distance: number, camera?: THREE.Camera) {
    this.camera = count >= 12 ? camera : undefined
    for (const points of this.anchors) points.length = 0
    this.crests.begin()
    this.seals.begin()
    this.crests.pixel.set(2 / width, 2 / height)
    this.crowded = count > 72
    this.diameter = THREE.MathUtils.clamp(height * .81 / distance, 12, 18) * (this.crowded ? .85 : 1)
    this.impacts = 0
    this.step = Math.max(0, dt)
    this.trails = 0
    if (dt <= 0) return
    this.time += dt
    for (const [id, echo] of this.flashes) if ((echo.left -= dt) <= 0) this.flashes.delete(id)
  }

  // Stagger emissions by unit rather than frame rate. No timers or particle
  // systems are retained per unit, even behind a mass charge.
  private trail(e: Enemy, x: number, y: number, z: number) {
    if (!this.step || this.trails >= 12) return
    const tick = (e.age + e.id * .067) * 9
    if (Math.floor(tick) === Math.floor(tick - this.step * 9)) return
    const side = Math.floor(tick) % 2 ? 1 : -1
    const dx = Math.sin(e.heading), dz = Math.cos(e.heading)
    const h = Math.max(.5, y - e.y - .35)
    const vfx = this.fx.vfx
    if (e.raged || (e.combat?.frenzyT ?? 0) > 0) {
      const a = 5 * e.age + side * Math.PI, radius = Math.min(2, h * .42)
      vfx.play('flame', { position: [x + radius*Math.sin(a), e.y + h*.22, z + radius*Math.cos(a)], count: 1,
        direction: [0,1,0], speed: [1.5, 2.6], colorStart: '#ffb635', colorEnd: '#e92739' })
    } else if (e.moving && (e.chargeT > 0 || e.hasteT > 0)) {
      vfx.play('ray', { position: [x + side*dz*.4, e.y + h*.37, z - side*dx*.4], count: 2,
        direction: [-dx,.05,-dz], spread: .1, colorStart: '#e2ffff', colorEnd: '#53f8ed' })
    } else if ((e.combat?.focusT ?? 0) > 0) {
      vfx.glow(x + dx*.54, e.y + h*.72, z + dz*.54, .68, '#ffda62', .19)
    } else return
    this.trails++
  }

  // Share a full crest only within a tight cluster of matching effects on screen.
  // Keep a coloured spark on each affected soldier, even when the roads overlap.
  private clustered(index: number, dx: number, dy: number) {
    const points = this.anchors[index]
    const px = this.projected.x / this.crests.pixel.x + dx
    const py = this.projected.y / this.crests.pixel.y + dy
    const limit = (1.7 * this.diameter) ** 2
    for (let i = 0; i < points.length; i += 2) {
      if ((points[i] - px) ** 2 + (points[i+1] - py) ** 2 < limit) return true
    }
    points.push(px, py)
    return false
  }

  draw(e: Enemy, x: number, y: number, z: number) {
    if (e.dead) return
    const cast = e.combat?.cast, echo = this.flashes.get(e.id)
    const states = enemyStatuses(e, this.states)
    const stance = e.rival && rivalStance(e), brew = this.brews && !cast ? brewing(e) : null
    if (!cast && !echo && !states.length && !stance && !brew) return
    if (echo) {
      const duplicate = states.indexOf(echo.glyph)
      if (duplicate >= 0 && !(echo.resisted && echo.glyph === 'poison')) {
        states.copyWithin(duplicate, duplicate + 1)
        states.pop()
      }
    }
    const reduced = this.fx.reduced
    if (!reduced) this.trail(e, x, y, z)
    const size = e.def.boss ? Math.max(16, this.diameter * 1.2) : this.diameter
    let top = 3
    // Fill short rows above the health bar. In a packed column retain both
    // control and protection, even when several DoTs are ticking at once.
    if (this.crowded && !e.def.boss && states.length > 3) {
      const buff = states.find(isBuff)
      if (buff && !isBuff(states[2])) states[2] = buff
      states.length = 3
    }
    const compact = this.camera && !cast && !brew && !echo && !e.def.boss && !HORDE_COMMANDERS.includes(e.kind)
    if (compact) this.projected.set(x,y,z).project(this.camera!)
    for (let start = 0; start < states.length; start += 4) {
      const row = Math.min(4, states.length - start)
      for (let i = 0; i < row; i++) {
        const id = states[start + i]
        const index = styles[id].index
        const dx = (i - (row - 1) / 2) * size, dy = top + size / 2
        if (compact && this.clustered(index, dx, dy)) {
          this.crests.put(id, x, y, z, size * .21, dx * .46, top + 1, index, -2)
        } else this.crests.put(id, x, y, z, size / 2, dx, dy, index, -1)
      }
      top += size
    }
    // The stance decides which tower to use now, so it gets a line of its own with its time running round it.
    if (stance) {
      const index = styles[stance.glyph].index, radius = size * (this.crowded ? .5 : .66)
      if (!compact || !this.clustered(index, 0, top + radius)) {
        this.crests.put(stance.glyph, x, y, z, radius, 0, top + radius, index, stance.ring)
        top += radius * 2
      } else this.crests.put(stance.glyph, x, y, z, size * .24, 0, top + 1, index, -2)
    }
    if (cast) {
      const progress = THREE.MathUtils.clamp(1 - cast.remaining / cast.duration, 0, 1)
      const radius = size * .88
      this.seals.put(cast.kind, e.x, .112, e.z, cast.r, reduced ? 0 : progress, reduced ? 0 : this.time * .13, .86, 0)
      this.crests.put(cast.kind, x, y, z, radius, 0, top + radius, styles[cast.kind].index, progress)
      if (echo?.resisted) this.crests.put(echo.glyph, x, y, z, size * .69, radius * 1.9, top + radius, styles[echo.glyph].index, 2)
      top += radius * 2
    } else if (brew) {
      // A spell of the old school. It reads the same way: the reach on the ground, the ring over the head, and motes that run together.
      const progress = 1 - brew.left / BREW, radius = size * .88, glyph = styles[brew.glyph]
      this.seals.put(brew.glyph, e.x, .112, e.z, brew.r, reduced ? 0 : progress, reduced ? 0 : this.time * .13, .86, 0)
      this.crests.put(brew.glyph, x, y, z, radius, 0, top + radius, glyph.index, progress)
      if (!reduced && this.step) {
        const { vfx } = this.fx, color = ENEMY_GLYPHS[brew.glyph].color, h = Math.max(.5, y - e.y - .35)
        if (brew.left > BREW - this.step) { vfx.rise(e.x, e.z, Math.min(1.25, brew.r * .74), color, 9); vfx.glow(e.x, e.y + h * .7, e.z, 1.45, color, .34) }
        else if (Math.floor(brew.left * 11) !== Math.floor((brew.left + this.step) * 11)) {
          const a = (e.id * 1.7 + brew.left * 9) % TAU, r = Math.min(2.4, brew.r) * .9
          vfx.streak('#ffffff', color, .07, .26, (k, out) => out.set(e.x + Math.cos(a) * r * (1 - k), .25 + e.y + h * k * .8, e.z + Math.sin(a) * r * (1 - k)))
        }
      }
      top += radius * 2
    } else if (echo) {
      const lift = reduced ? 0 : 6 * Math.max(0, 1 - echo.left * 2)
      const radius = size * (echo.resisted ? .69 : .84)
      this.crests.put(echo.glyph, x, y, z, radius, 0, top + radius + lift, styles[echo.glyph].index, echo.resisted ? 2 : 1)
      top += radius * 2 + lift
    }
    return top
  }
  end() { this.crests.end(); this.seals.end() }

  clear() {
    this.flashes.clear()
    this.time = this.impacts = 0
    this.crests.begin()
    this.seals.begin()
    this.end()
  }
  dispose() {
    this.clear()
    this.group.removeFromParent()
    this.crests.dispose()
    this.seals.dispose()
    this.texture?.dispose()
  }

  event(ev: TacticEvent, engine: Pick<Engine, 'enemy'>) {
    const { by, x, z, r, stage, kind } = ev
    const caster = engine.enemy(by)
    const y = ev.y + (caster?.def.height ?? 1.5) * .68
    const glyph = stage === 'interrupt' ? 'interrupt' : kind === 'arcane' ? 'veil' : kind
    const color = ENEMY_GLYPHS[glyph].color
    const { vfx, reduced } = this.fx
    if (stage === 'resist') {
      // A full column can meet one poison cloud in a single tick. Always give
      // each soldier a crest, without exhausting the shared spark budget.
      if (this.flashes.get(by)?.glyph !== 'interrupt') this.flashes.set(by, { glyph, left: .42, resisted: true })
      if (reduced || ++this.impacts > 8) return
      vfx.glow(x, y, z, 1.4, color)
      vfx.play('spark', { position: [x, y, z], count: 5, speed: [1.7, 3.8], colorStart: ['#fffdea',color], colorEnd: color })
      return
    }
    if (stage === 'windup') {
      this.flashes.delete(by)
      if (reduced) return
      vfx.rise(x, z, Math.min(1.25, r * .74), color, 9)
      vfx.glow(x, y, z, 1.45, color, .34)
      return
    }
    this.flashes.set(by, { glyph, left: stage === 'interrupt' ? .65 : .45, resisted: false })
    if (stage === 'interrupt') {
      if (reduced) return
      // Snap the seal inwards. No outward wave is sent to its targets.
      this.fx.ring(x, z, r, .18, color, .24, .84)
      vfx.play('shard', { position: [x, y, z], count: 14, colorStart: [color, '#fff5c2'], colorEnd: '#92254c' })
      for (const side of [-1, 1]) vfx.streak('#fff7ec', color, .15, .16, (k, out) =>
        out.set(x + side * (1.6*k - .8), y + .86 - 1.6*k, z + .4))
      return
    }

    // Pulse from the caster, then light only those who received this cast.
    this.fx.ring(x, z, reduced ? r : .26, r, color, .48, reduced ? .4 : .88)
    if (reduced) return
    vfx.glow(x, y, z, 2.3, color, .25)
    const heading = caster?.heading ?? 0
    switch (kind) {
      case 'focus':
        for (let i = 0; i < 4; i++) {
          const a = i * TAU / 4
          vfx.streak('#fffbdc', color, .12, .24, (k, out) =>
            out.set(x + Math.sin(a) * (1-k) * r, y + .28, z + Math.cos(a) * (1-k) * r))
        }
        break
      case 'warcry':
        for (let i = 0; i < 7; i++) {
          const a = i * TAU / 7, dx = Math.sin(a), dz = Math.cos(a)
          vfx.play('flame', { position: [x + dx*.7, .15, z + dz*.7], count: 4, direction: [dx*.34, 1, dz*.34], speed: [2, 4.2], spread: .1, colorStart: ['#ffcb50', color], colorEnd: '#ad173f' })
        }
        break
      case 'bastion':
        this.fx.rune(x, z, 1.16, color, .64, { spin: -.45 })
        vfx.play('shard', { position: [x, y, z], count: 15, direction: [0,1,0], spread: .7, colorStart: ['#f8ffff',color], colorEnd: '#3581f3' })
        break
      case 'purge':
        this.fx.ring(x, z, .18, r * .86, '#e1ffff', .68, .55, .32)
        vfx.rise(x, z, r, color, 20, r * .24, 1.15)
        break
      case 'veil':
        vfx.coil(x, z, 1.1, y + 1.35, '#ffdefe', color, .6, 1.25)
        break
      case 'march':
        for (const side of [-1,1]) {
          const dx = Math.sin(heading), dz = Math.cos(heading)
          vfx.streak('#fafffe', color, .22, .32, (k, out) => {
            const along = 2.75*k - 1.25
            out.set(x + along*dx + side*.52*dz, .18 + ev.y + k*k*.88, z + along*dz - side*.52*dx)
          })
        }
        break
    }
    let links = 0
    for (const id of ev.targets) {
      if (id === by) continue
      const ally = engine.enemy(id)
      if (!ally || ally.dead) continue
      const tx = ally.x, ty = ally.y + ally.def.height * .58, tz = ally.z
      vfx.play('mote', { position: [tx, ty, tz], count: 6, speed: [.8, 2.2], colorStart: [color, '#ffffff'], colorEnd: color })
      if (links++ < 2) vfx.streak('#fffdf5', color, .105, .23, (k, out) =>
        out.set(x + (tx - x)*k, y + (ty - y)*k + 2.6*k*(1-k), z + (tz - z)*k))
    }
  }
}

function isBuff(id: EnemyGlyph) {
  return id === 'bastion' || id === 'warcry' || id === 'march' || id === 'focus' || id === 'veil' || id === 'heal'
}
