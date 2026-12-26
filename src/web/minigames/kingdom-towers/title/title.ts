// The title page: a real battle by the rules of the game, seen from beside the road. A host without end pours down the valley, the
// towers fire as they always do, and every other second something heavy comes down in the thick of it and throws people about.
import { Engine, type Enemy, type GameEvent, STEP } from '../../hero-towers/engine'
import type { EnemyDef } from '../../hero-towers/types'
import { heroXpFor } from '../../hero-towers/hero'
import { TOWER_ORDER } from '../../hero-towers/towers'
import { ARMS } from '../art/arms'
import { EMBER, FIRE, SMOKE } from '../scene/motes'
import { KingdomView } from '../battle/view'
import type { Quality } from '../scene/stage'
import { Cinema } from './cinema'
import { POST, POSTS, titleLevel, VIEW } from './field'
import { Heaven } from './heaven'

const { random, hypot, min, max, floor } = Math
/** Who marches, by how often he is to be seen. */
const HOST: readonly (readonly [kind: string, often: number])[] = [['grunt', 9], ['pikeling', 7], ['orc', 6], ['legionary', 5], ['wolf', 2], ['knight', 2.4], ['boarrider', 1.6], ['troll', 1.3], ['raider', 3], ['hurler', .25]]
const TOTAL = HOST.reduce((n, [, o]) => n + o, 0)
const pickOne = () => { let r = random() * TOTAL; for (const [kind, often] of HOST) if ((r -= often) <= 0) return kind; return 'grunt' }
/** How wide the host spreads to both sides of the road. */
const WIDE = 4.4
/** Things that burn beside the road. */
const FIRES: readonly (readonly [x: number, z: number, much: number])[] = [[19.6, 6.4, 1], [30.4, -1, 1.5], [40, 9, 1.3]]
/** How far down the valley the front runs at some place across the road; behind it the host presses on. */
const front = (x: number) => 18.6 + (x - 23) * .16

export interface TitleOptions { quality?: Quality; keep?: boolean; /** Nothing sways, flickers or falls: for people who asked their device for less motion. */ calm?: boolean }
export class Title {
  readonly engine: Engine; readonly view: KingdomView; readonly eye: Cinema; private readonly heaven: Heaven; private readonly calm: boolean
  private readonly quick = new Map<string, EnemyDef>(); private readonly was = new Map<Enemy, { x: number; z: number; dist: number; deep: number }>()
  private late = 0; private pour = 0; private shell = 1.2; private skill = 3; private readonly more: GameEvent[] = []; private clock = 0
  constructor(canvas: HTMLCanvasElement, { calm = false, ...options }: TitleOptions) {
    const engine = this.engine = new Engine({ ...titleLevel(), towers: [...TOWER_ORDER] }, 11, { hero: { id: 'knight', xp: heroXpFor(20) } }); this.calm = calm; engine.gold = 1e12
    POSTS.forEach((p, k) => { engine.build(k, p.kind); const t = engine.towers[k]; if (!t) return; for (let n = 1; n < p.level; n++) engine.upgrade(t.id); if (p.spec) engine.chooseSpec(t.id, p.spec); if (p.line) { t.rallyX = p.line.x; t.rallyZ = p.line.z }; t.buildT = t.works = 0 })
    const h = engine.hero.unit; h.x = POST.x; h.z = POST.z; engine.hero.home = { ...POST }
    let eye!: Cinema; this.view = new KingdomView(canvas, null, engine, { ...options, plain: true, grand: 1.6, eye: (stage, map) => eye = new Cinema(stage, map) }); this.eye = eye; eye.calm = calm; this.view.world.fallen.vivid = true; this.heaven = new Heaven(this.view.stage)
    // Low sun from the left, so that everything has a bright edge and a long shadow; the storm behind stays blue.
    const { light } = this.view.world; light.mood({ sun: '#ffc48c', sky: '#aab6e6', ground: '#8a7058', haze: '#c8a09a', way: [-.93, .52, -.2], strength: 1.9 }); light.air.y = .0075; this.view.stage.finish({ exposure: 1.16, contrast: 1.12, bloom: .55, vignette: [1.5, .06, .04, .1] })
    // The field is already full when the curtain rises.
    for (let k = 0; k < 330; k++) this.step(); engine.drainEvents(); this.more.length = 0
  }
  resize(width: number, height: number) { this.view.resize(width, height) }
  /** Where the pointer is, from -1 to 1. */
  point(x: number, y: number) { this.eye.pointer.x = x; this.eye.pointer.y = y }

  private step() {
    const { engine: e } = this; this.pour -= STEP; this.shell -= STEP; this.skill -= STEP; this.clock += STEP
    // Ranks of three to six, some of them ahead of the others.
    if (this.pour <= 0 && e.enemies.length < 120) { this.pour = .3 + random() * .3; const many = 3 + floor(random() * 4), kind = random() < .55 ? pickOne() : ''; for (let k = 0; k < many; k++) this.march(kind || pickOne()) }
    const u = e.hero.unit; u.hp = u.maxHp; if (hypot(u.x - POST.x, u.z - POST.z) > 1.5 && !e.hero.order) e.moveHero(POST.x, POST.z); for (const q of e.units) q.hp = q.maxHp
    if (this.shell <= 0) { this.shell = .8 + random() * 1.5; this.fire() }
    if (this.skill <= 0) { this.skill = 5 + random() * 4; this.show() }
    for (const [en, w] of this.was) if (en.dead) this.was.delete(en); else { w.x = en.x; w.z = en.z; w.dist = en.dist }
    e.step()
    // Whoever finds nobody to fight stops behind those who do.
    for (const [en, w] of this.was) if (!en.dead && en.blockUnit < 0 && en.z > front(en.x) - w.deep) { en.x = w.x; en.z = w.z; en.dist = w.dist }
  }
  /** One more of them comes down the valley, faster and sturdier than in the game. */
  private march(kind: string) {
    const en = this.engine.spawnEnemy(kind, 0, random() * 1.6, (random() - .5) * 2 * WIDE); let def = this.quick.get(kind); if (!def) this.quick.set(kind, def = { ...en.def, speed: 1.1 + en.def.speed * .75, haste: undefined, heal: undefined, regen: undefined })
    en.def = def; en.maxHp *= 3; en.hp = en.maxHp; en.bounty = 0; this.was.set(en, { x: en.x, z: en.z, dist: en.dist, deep: random() * random() * 5 })
  }
  /** Where it has burnt since the morning, and what drifts past the eye. */
  private smoulder() {
    const { fx } = this.view.world, w = this.view.world; for (const [x, z, much] of FIRES) {
      if (w.often(5 * much)) fx.motes.add(SMOKE, x + (random() - .5) * 1.4, .8, z + (random() - .5), .35 + random() * .3, 1.5 + random() * .7, .1, 4 + random() * 2, .5 * much, 2.6 * much, -.05, .1, random() < .5 ? 0x6e6664 : 0x8c807a, .3)
      if (w.often(4 * much)) fx.motes.add(FIRE, x + (random() - .5) * 1.8, .3, z + (random() - .5) * 1.2, .1, 1.5, 0, .7 + random() * .4, .4 * much, .85 * much, -.6, .5, 0xff8a34, 1.1)
    }
    if (!this.calm && w.often(7)) { const { at } = this.eye, d = 2.5 + random() * 7, a = random() * 1.3 - .55, fx_ = VIEW.to.x - VIEW.from.x, fz = VIEW.to.z - VIEW.from.z, l = hypot(fx_, fz), cx = fx_ / l, cz = fz / l; fx.motes.add(EMBER, at.x + (cx - cz * a) * d, .4 + random() * 3, at.z + (cz + cx * a) * d, -.5 + random() * .5, .35 + random() * .5, random() * .3, 2.4 + random() * 1.6, .022, .012, -.05, .1, 0xff9a48, 1.6) }
  }
  private slay(en: Enemy) { this.engine.damage(en, 1e15, 'physical', this.engine.towers[0], 1) }
  /** The thick of the crowd, in the part of the valley one can see well. */
  private thick(from = 7, to = 18.5) {
    const all = this.engine.enemies.filter(e => !e.dead && !e.def.flying && e.z > from && e.z < to); if (!all.length) return null
    let best = all[0], most = -1; for (let k = 0; k < 14; k++) { const a = all[floor(random() * all.length)]; let n = random() * 2 + a.z * .12; for (const b of all) if (hypot(a.x - b.x, a.z - b.z) < 2) n++; if (n > most) { most = n; best = a } } return best
  }
  private fire() {
    const { world: w } = this.view, at = this.thick(), sight = w.towers.get(0); if (!at || !sight) return
    const from = w.towers.muzzle(sight, { x: 0, y: 0, z: 0 }), ahead = .62, x = at.x, goal = min(19, at.z + (at.moving ? at.def.speed * at.hasteMul * ahead : 0)), z = goal - max(0, 9 - hypot(x - VIEW.from.x, goal - VIEW.from.z)); w.fx.muzzle(from.x, from.y, from.z, x - from.x, 1.5, z - from.z, 1.5, 0xffa040)
    w.debris.lob(ARMS.cannon, [from.x, from.y, from.z], [x, .2, z], ahead + .1, 1.1, { size: 1.9, trail: 'fire', along: true, land: () => this.boom(x, z, 2.1 + random() * .7) })
  }
  private boom(x: number, z: number, r: number) {
    const { engine, more, view } = this; more.push({ t: 'fx', name: 'explosion', x, z, r }); view.world.shake(this.calm ? 0 : .22)
    for (const en of [...engine.enemies]) if (!en.dead && hypot(en.x - x, en.z - z) < r) this.slay(en)
  }
  /** Now and then the heroine does what she is known for. */
  private show() { const { engine: e } = this, at = this.thick(15, 21); if (!at) return; const { kit } = e, { cds, ranks } = e.hero, id = kit[floor(random() * min(3, kit.length))]; ranks[id] = max(1, ranks[id] ?? 1); cds[id] = 0; e.castSkill(id, at.x, at.z) }

  frame(dt: number) {
    this.late = min(.12, this.late + dt); while (this.late >= STEP) { this.late -= STEP; this.step() }
    const events = this.engine.drainEvents().filter(ev => ev.t !== 'leak' && ev.t !== 'boss'); this.view.handle(this.more.length ? [...this.more.splice(0), ...events] : events); this.smoulder(); this.heaven.frame(dt, this.calm); this.view.frame(dt)
  }
  dispose() { this.heaven.dispose(); this.view.dispose() }
}
