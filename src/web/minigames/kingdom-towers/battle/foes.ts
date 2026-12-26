// The enemy on the march: everybody walks on his own legs, draws back before he strikes, flinches when he is hit, and shows what he is
// going through. Where he is and what he does comes from the rules; how it looks is made up here.
import { type Cameo, type Enemy, samplePath } from '../../hero-towers/engine'
import { ENEMIES } from '../../hero-towers/enemies'
import type { EnemyDef } from '../../hero-towers/types'
import type { ClipName } from '../art/moves'
import { Actor, blowAt } from '../scene/actor'
import type { Form } from '../scene/cast'
import { ink } from '../scene/fx'
import { REACH } from '../scene/marks'
import { DROP, DUST, GLOW, SPARK } from '../scene/motes'
import { FLASH } from '../scene/skin'
import { BUBBLE_, SHIELD } from '../scene/domes'
import { afflict, type Plight, signsOf } from './afflict'
import { type Blow, type Kill, SCHOOL_OF, styleOf } from './fallen'
import { clamp, cos, hypot, LOOK, max, min, random, type Shown, sin, some, STRIKE, type World, yawOf } from './world'

// How large bosses are drawn. The rules fight with the scale in a boss's own definition; on screen he is as big as his rank asks for.
type Tier = 1 | 2 | 3
const ROOM: Record<Tier, readonly [number, number, number]> = { 1: [3.8, 4.2, 4.6], 2: [6.2, 7, 7.4], 3: [7.2, 8.6, 8.8] }, SKY: Record<Tier, readonly [number, number, number]> = { 1: [5, 4, 5], 2: [9, 7, 8], 3: [12.6, 8, 9.8] }, GRAND: Record<string, number> = { demonKing: 1.2 }, CLEARANCE: Record<Tier, number> = { 1: 1.6, 2: 2.6, 3: 3 }
export interface Giant { scale: number; /** Metres he is drawn behind the spot he fights from, so that his front meets soldiers and walls. */ back: number; lift: number; w: number; h: number; tier: Tier }
export function giantOf(form: Form, def: EnemyDef): Giant | null {
  if (!def.boss) return null
  const tier = def.boss as Tier, [x0, x1, y0, y1, z0, z1] = form.box, [w, h, l] = (def.flying ? SKY : ROOM)[tier], low = def.flying ? max(0, y0) : 0, scale = min(w / (z1 - z0), h / (y1 - low), l / (x1 - x0)) * (GRAND[def.id] ?? 1)
  return { scale, tier, back: def.flying ? 0 : max(0, x1 * scale * .85 - (.62 + def.scale * .3)), lift: def.flying ? CLEARANCE[tier] - low * scale : 0, w: (z1 - z0) * scale, h: y1 * scale }
}
/** Metres of road over which a big boss comes out: no mouth is wide enough for him. */
export const COMES_OUT = 3.6

const DYES = new Map<string, number>()
/** The rules tell kinds apart by strong colours; here their bodies do that, so that a tint only has to lean that way. A pale violet would
 *  look pink in the evening sun. */
function dyed(tint: string, faded: number, giant: boolean) {
  const key = tint + (giant ? '!' : ''); let made = DYES.get(key); if (made !== undefined) return made
  // Even the darkest giant has a colour one can see.
  const n = ink(tint).p, most = Math.max(n >> 16 & 255, n >> 8 & 255, n & 255), up = giant ? Math.max(1, 104 / (most || 1)) : 1, r = (n >> 16 & 255) * up, g = (n >> 8 & 255) * up, b = (n & 255) * up, grey = r * .3 + g * .55 + b * .15, much = min(.85, faded + (r > g * 1.1 && b > g * 1.1 ? .22 : 0)), to = (v: number) => Math.round(v + (grey - v) * much)
  DYES.set(key, made = to(r) << 16 | to(g) << 8 | to(b)); return made
}
/** A second look or a changed stance somebody's own trick gives him. */
export interface Guise { model?: string; y?: number; aside?: number; pitch?: number; roll?: number; turn?: number; size?: number; high?: number; tone?: number; much?: number; hidden?: boolean; sink?: number; clip?: ClipName; rate?: number; plight?: Partial<Plight> }
export class Foe implements Shown {
  x = 0; y = 0; z = 0; tall = 1; wide = .4; seen = false; fresh = true; used = 0; speed = 0; ox = 0; oz = 0; giant: Giant | null
  hp: number; lag: number; hurtAt = -9; struckAt = -9; blow: ClipName = 'hit'; struck = 9; swings = 0; step = 0; gate = false; kill: Kill | null = null; how: Blow | null = null; /** He ran for his life and got away: nobody falls. */ fled = false; cry = -9; cold = 0; hexed = 0; lastX = 0; lastZ = 0; bump = 0; shield = 0; sunk = 0; lit = 0; readonly held: Plight = {}
  readonly actor: Actor; model: string; clips: ClipName[]
  constructor(readonly e: Enemy, form: Form, model: string, size: number, giant: Giant | null, seed: number) { this.model = model; this.giant = giant; this.actor = new Actor(form, size, seed); this.actor.side = 1; this.hp = this.lag = e.hp; this.clips = (['hit', 'hit2', 'hit3'] as ClipName[]).filter(c => this.actor.has(c)) }
}
const at = { x: 0, z: 0, dx: 0, dz: 1 }
const RED: readonly [number, number, number] = [.78, .2, .13], AMBER: readonly [number, number, number] = [.95, .62, .2], GRADES: readonly (readonly [number, number, number])[] = [[0, 0, 0], [.72, .3, .1], [.7, .78, .88], [1, .6, .06]]

export class Foes {
  readonly all = new Map<number, Foe>(); private tick = 0; private visitor: { a: Actor; giant: Giant | null; id: number; x: number; z: number; tall: number } | null = null
  /** What rivals and tricksters look like at the moment; set by whoever knows their arts. */
  guise: ((en: Enemy, f: Foe) => Guise | null) | null = null
  constructor(private readonly w: World) {}
  get(id: number) { return this.all.get(id) }
  /** The one of this kind who stands closest to a spot. */
  nearest(x: number, z: number, reach = 1.4, kind?: string) { let best: Foe | null = null, d = reach * reach; for (const f of this.all.values()) { if (kind && f.e.kind !== kind) continue; const q = (f.e.x - x) ** 2 + (f.e.z - z) ** 2; if (q < d) { d = q; best = f } } return best }
  /** Where a shot from somewhere meets the body that is drawn: on its surface, not in its middle. */
  surface(f: Foe, fromX: number, fromZ: number, out: { x: number; y: number; z: number }, high = .55) { const dx = fromX - f.x, dz = fromZ - f.z, d = hypot(dx, dz) || 1, r = f.wide * (f.giant ? .55 : .45); out.x = f.x + dx / d * r; out.z = f.z + dz / d * r; out.y = f.y + f.tall * (f.giant ? high * .8 : high); return out }
  /** Remembers who fell, and to what. */
  felled(ev: Kill, how: Blow) { let best: Foe | null = null, d = 1.5; for (const f of this.all.values()) { if (f.kill || !f.e.dead || f.e.kind !== ev.kind) continue; const q = hypot(f.e.x - ev.x, f.e.z - ev.z); if (q < d) { d = q; best = f } } if (best) { best.kill = ev; best.how = how } return best }

  private meet(en: Enemy): Foe {
    const { w } = this, def = en.def, name = def.chapterModels?.[0] ?? def.model, form = w.crowd.form(w.roster.foe(name)), giant = giantOf(form, def), size = giant ? giant.scale : def.scale * LOOK, f = new Foe(en, form, name, size, giant, (en.id * .618034) % 1)
    f.actor.yaw = yawOf(en.heading); f.actor.rank = giant ? 3 : en.grade; f.lastX = en.x; f.lastZ = en.z; return f
  }
  /** The rules let people march through each other. Whoever stands in somebody else is shoved aside a little, only in the picture. */
  private jostle() {
    const { w } = this, { dt } = w; if (dt <= 0) return; const cells = this.cells; cells.clear(); const list = this.crowded; list.length = 0
    for (const f of this.all.values()) { const { def } = f.e; if (f.e.dead || def.flying || f.giant || f.e.veiled || f.fresh) { f.ox = f.oz = 0; continue } list.push(f); const key = Math.floor(f.x) * 4096 + Math.floor(f.z), cell = cells.get(key); if (cell) cell.push(f); else cells.set(key, [f]) }
    const fixed = this.fixed; fixed.length = 0; for (const u of w.allies.all.values()) if (u.seen && u.y < 1) fixed.push(u)
    for (const f of list) {
      let px = 0, pz = 0; const cx = Math.floor(f.x), cz = Math.floor(f.z), a = yawOf(f.e.heading), ax = cos(a), az = sin(a)
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const g of cells.get((cx + i) * 4096 + cz + j) ?? []) {
        if (g === f) continue; let dx = f.x - g.x, dz = f.z - g.z; const need = (min(f.wide, .95) + min(g.wide, .95)) * .5, d = hypot(dx, dz); if (d >= need) continue; if (d < .04) { const s = f.e.id < g.e.id ? .04 : -.04; dx = -az * s; dz = ax * s }
        // Rather to the side than forward or back, or the order of a column would change.
        const along = dx * ax + dz * az, across = dz * ax - dx * az, side = across === 0 ? f.e.id < g.e.id ? 1 : -1 : Math.sign(across), push = (need - d) / need; px += (ax * along * .45 / (d + .1) - az * side * .8) * push; pz += (az * along * .45 / (d + .1) + ax * side * .8) * push
      }
      for (const g of fixed) { const dx = f.x - g.x, dz = f.z - g.z, need = (min(f.wide, .95) + min(g.wide, .95)) * .5; if (Math.abs(dx) > need || Math.abs(dz) > need) continue; const d = hypot(dx, dz); if (d >= need || d < .01) continue; const push = (need - d) / need * 1.4; px += dx / d * push; pz += dz / d * push }
      const free = Math.exp(-dt * 1.1); f.ox = (f.ox + clamp(px, -1, 1) * dt * 3.6) * free; f.oz = (f.oz + clamp(pz, -1, 1) * dt * 3.6) * free; const far = hypot(f.ox, f.oz), most = 1.05; if (far > most) { f.ox *= most / far; f.oz *= most / far }
    }
  }
  private readonly cells = new Map<number, Foe[]>(); private readonly crowded: Foe[] = []; private readonly fixed: Shown[] = []
  frame() {
    const { w } = this, { engine } = w; this.tick++; this.jostle()
    for (const en of engine.enemies) { if (en.dead) continue; let f = this.all.get(en.id); if (!f) this.all.set(en.id, f = this.meet(en)); f.used = this.tick; this.draw(f, en) }
    for (const [id, f] of this.all) if (f.used !== this.tick) { this.all.delete(id); this.bury(f) }
    this.cameo(engine.cameo)
  }
  /** Somebody is not there any more: he fell, he went through the gate, or he only stood in for another. */
  private bury(f: Foe) {
    const { w } = this, { e } = f, path = w.engine.paths[e.path]; if (e.def.sham && !f.kill) { w.fx.spray(DUST, f.x, f.y + f.tall * .5, f.z, 0xd8d0c0, 9, 1.6, { size: .22, end: .7, life: .8, power: .6 }); return }
    if (!f.kill && path && e.dist >= path.length - .8) return
    if (f.fled || (!f.kill && !e.dead)) return
    const { def } = e, model = def.model, bare = f.model.split(':')[0], ev = f.kill, tower = ev?.towerKind
    w.fallen.add(f, { style: styleOf(bare, !!def.flying, !!def.boss) ?? styleOf(model, !!def.flying, !!def.boss), blow: f.how ?? { dx: 0, dz: 0, force: 0, blast: false }, burning: e.burnT > 0 || tower === 'fire', frozen: f.cold > .55, poisoned: e.poisonT > 0, school: tower ? SCHOOL_OF[tower] : undefined, tier: def.boss, heading: e.heading, armoured: def.traits.includes('armored') })
  }

  /** What he is going through, eased so that nothing appears or vanishes from one picture to the next. */
  private plight(f: Foe, en: Enemy): Plight {
    const { dt } = this.w, p = f.held, go = (key: keyof Plight, on: number, rate = 5) => { const v = (p[key] as number | undefined) ?? 0, n = v < on ? min(on, v + dt * rate) : max(on, v - dt * rate); (p as Record<string, number>)[key] = n < .02 ? 0 : n }, c = en.combat, much = (dps: number) => clamp(.4 + dps / max(20, en.maxHp) * 9)
    go('burn', en.burnT > 0 ? much(en.burnDps) : 0); go('venom', en.poisonT > 0 ? much(en.poisonDps) : 0)
    // Slowed by frost one freezes; slowed by anything else one only walks slower.
    const cold = en.slowT > 0 && en.slowF < .97 && f.hexed < this.w.now ? clamp((1 - en.slowF) * 1.25 + .12) : 0; f.cold += (cold - f.cold) * min(1, dt * 4); p.ice = f.cold < .03 ? 0 : f.cold
    go('held', en.rootT > 0 ? 1 : 0, 7); go('stun', en.stunT > 0 ? 1 : 0, 9); go('shock', (p.shock ?? 0) > 0 ? 0 : 0, 2.4); go('mark', en.markT > 0 ? 1 : 0); go('shred', en.shredT > 0 && en.shred > 0 ? clamp(.35 + en.shred) : 0); go('bare', en.mrShredT > 0 && en.mrShred > 0 ? 1 : 0)
    go('haste', en.hasteT > 0 && en.hasteMul > 1 ? 1 : 0); go('rage', en.raged || (c?.frenzyT ?? 0) > 0 ? 1 : 0, 3); go('focus', (c?.focusT ?? 0) > 0 ? 1 : 0); go('charge', en.chargeT > 0 ? 1 : 0, 8); go('cheer', en.cheerT > 0 ? 1 : 0); go('brace', en.braceT > 0 || en.wardT > 0 || en.guard > 0 ? 1 : 0)
    go('ward', (c?.wardT ?? 0) > 0 ? 1 : 0); go('shield', en.shieldT > 0 || (c?.barrierT ?? 0) > 0 ? 1 : 0, 7); go('weary', en.weary ? 1 : 0); go('heal', en.mendT > 0 || (!!en.def.regen && en.hp < en.maxHp && en.burnT <= 0 && en.poisonT <= 0) ? 1 : 0); go('fog', en.fogT > 0 ? 1 : 0); go('ghost', en.ghost ? 1 : 0); go('veil', en.veiled ? 1 : 0, 6)
    return p
  }

  private draw(f: Foe, en: Enemy) {
    const { w } = this, { dt, now, engine } = w, { actor: a, giant } = f, def = en.def, path = engine.paths[en.path], guise = this.guise?.(en, f) ?? null
    if (guise?.model && guise.model !== f.model) { f.model = guise.model; a.become(w.crowd.form(w.roster.foe(guise.model))); f.clips = (['hit', 'hit2', 'hit3'] as ClipName[]).filter(c => a.has(c)) } else if (!guise?.model && f.model.includes(':')) { f.model = def.chapterModels?.[0] ?? def.model; a.become(w.crowd.form(w.roster.foe(f.model))) }
    // Where he is.
    let tx = en.x, ty = en.y, tz = en.z, heading = en.heading, dark = 0, scale = 1
    if (giant) { const back = giant.back * min(1, en.dist / COMES_OUT); samplePath(path, max(0, en.dist - back), at); if (back > .05) { tx = at.x - at.dz * en.lateral * .4; tz = at.z + at.dx * en.lateral * .4 } ty = def.flying ? giant.lift + max(0, en.y - 2.1) * 1.6 : 0 }
    else if (def.flying) ty = max(1.5, en.y) + sin(now * 1.7 + en.id) * .12
    else ty = (engine.evade?.height(en) ?? 0) * LOOK
    // A giant is drawn further back than he stands in the rules: he looks at whoever really holds him.
    if (giant && en.blockUnit >= 0) { const u = w.allies.get(en.blockUnit); if (u?.seen && hypot(u.x - tx, u.z - tz) > .4) heading = Math.atan2(u.x - tx, u.z - tz) }
    const tallNow = a.form.tall * (giant ? giant.scale : def.scale * LOOK), out = w.place.emerge(en.path, en.dist, en.lateral, tallNow, !!def.flying, !!giant)
    if (out) { tx += out.dx; ty += out.dy; tz += out.dz; dark = out.dark; scale = out.scale }
    if (guise) { ty += (guise.y ?? 0) - (guise.sink ?? 0) * tallNow; if (guise.aside) { tx += -cos(heading) * guise.aside; tz += sin(heading) * guise.aside } if (guise.turn) heading += guise.turn; if (guise.size) scale *= guise.size }
    tx += f.ox; tz += f.oz; const jump = hypot(tx - f.x, tz - f.z)
    if (f.fresh || jump > 2.2 + dt * 12) { f.x = tx; f.y = ty; f.z = tz; f.fresh = false; f.lastX = tx; f.lastZ = tz; if (!f.gate) { f.gate = true; if (en.dist < .6) w.place.arrive(en.path, !!def.boss) } }
    else { const k = 1 - Math.exp(-dt * 21); f.x += (tx - f.x) * k; f.y += (ty - f.y) * k; f.z += (tz - f.z) * k }
    if (dt > 0) { const v = hypot(f.x - f.lastX, f.z - f.lastZ) / dt; f.speed += (v - f.speed) * min(1, dt * 9); f.lastX = f.x; f.lastZ = f.z }
    // How large, and which way.
    const size = (giant ? giant.scale : def.scale * LOOK) * scale; a.n[3] = size; f.tall = a.form.tall * size; f.wide = min(a.form.wide, a.form.tall * .8) * size * .72
    if (dt > 0 || a.yaw === 0) a.face(yawOf(heading), dt, giant ? 5 : 11)
    // What he does.
    const p = this.plight(f, en); if (guise?.plight) Object.assign(p, guise.plight)
    const contact = en.blockUnit >= 0 || en.blockBarrier >= 0, interval = def.interval, windup = min(giant ? .6 : .38, interval * .5), left = contact ? en.attackT : def.ranged && !en.moving ? en.cds.shoot : 9, cast = en.duel?.cast ?? en.combat?.cast, blow = en.stunT > 0 || en.veiled ? 0 : blowAt(left, windup, en.attackAnim)
    if (en.attackAnim < f.struck - .05) { f.swings++; if (contact) this.lands(f, en) } f.struck = en.attackAnim; if (blow > 0 && blow < .1 && f.clips.length > 1) f.blow = f.clips[(en.id + f.swings) % f.clips.length]; else if (blow === 0 && f.clips.length) f.blow = f.clips[(en.id + f.swings) % f.clips.length]
    let loop: ClipName = 'idle', rate = .42, over: ClipName | null = blow > 0 ? f.blow : null, when = blow
    const slowed = clamp(1 - (p.ice ?? 0) * .8, .12)
    if (en.stunT > 0 && a.has('stun')) { loop = 'stun'; rate = .8; over = null } else if (f.speed > .18 && (en.moving || !contact)) { const pace = f.speed / size; loop = a.has('run') && (pace > 1.75 || en.chargeT > 0 || (en.hasteT > 0 && pace > 1.2)) ? 'run' : 'walk'; rate = f.speed } else if (contact && a.has('guard')) loop = 'guard'
    if (def.flying) { if (loop === 'idle' || loop === 'guard') rate = 1.1; else rate = max(rate, a.form.tape.rig.stride * size * .9) }
    if (cast) { const done = 1 - clamp(cast.remaining / max(.1, cast.duration)); over = a.has('cast') ? 'cast' : f.blow; when = STRIKE * done } else if (en.duel?.releasedAt !== undefined && en.age - en.duel.releasedAt < .5 && en.attackAnim > en.age - en.duel.releasedAt) { over = a.has('cast') ? 'cast' : f.blow; when = STRIKE + (1 - STRIKE) * (en.age - en.duel.releasedAt) * 2 }
    if (guise?.clip) { loop = guise.clip; rate = guise.rate ?? rate } if (en.mendT > 0 && a.has('channel')) loop = 'channel'; if (engine.evade?.ducking(en.id) && a.has('block')) { over = 'block'; when = .5 }
    a.tick(now, dt * (loop === 'idle' || loop === 'guard' ? slowed : 1), loop, rate, over, when)
    // Hit: he flinches, and flashes.
    if (en.hp < f.hp - en.maxHp * .004) { f.struckAt = now; const hard = (f.hp - en.hp) / en.maxHp; if (now - f.hurtAt > .5 && hard > .05 && !giant && blow === 0) { a.once('hurt', now, .3, true); f.hurtAt = now } if (f.bump < now) { f.bump = now + .22; a.jolt(-sin(heading), -cos(heading), min(.34, .06 + hard * .6) * (giant ? .25 : 1)) } } f.hp = en.hp; f.lag += (en.hp - f.lag) * min(1, dt * 3.4); if (f.lag < en.hp) f.lag = en.hp
    a.squash = guise?.high ?? 1; if (guise?.pitch || guise?.roll) { a.axisX = guise.pitch ? cos(heading) : sin(heading); a.axisZ = guise.pitch ? -sin(heading) : cos(heading); a.tumble = guise.pitch || guise.roll || 0 } else a.tumble = 0
    a.place(f.x, f.y, f.z); a.over(); const tone = guise?.tone; if (tone !== undefined) a.tint(tone, guise?.much ?? .6); else if (def.tint && !def.chapterModels) a.tint(dyed(def.tint, giant ? .28 : .6, !!giant), giant ? -.74 : .34); else a.tint(0, 0)
    if (dark > .02) a.wash(1 - dark, 1 - dark, 1 - dark); else a.n[31] = 0
    a.mood(p.ice ?? 0, p.burn ?? 0, p.venom ?? 0, p.stone ?? 0); a.marks(signsOf(p), max(0, min(1, en.flash * 5)), 0)
    // Whoever is hurt without a break does not stay white.
    f.lit = en.flash > 0 ? f.lit + dt : 0; a.n[FLASH] = min(f.lit > .25 ? .1 : .6, a.n[FLASH])
    f.sunk = guise?.sink ?? 0; if (guise?.hidden) { f.seen = false; return }
    f.seen = w.crowd.put(a.form, a.n); w.feet.push(f.x, f.z); if (!f.seen) return
    this.around(f, en, p, dark, heading)
    if (blow > .16 && blow < .8 && over && w.near(f.x, f.y, f.z)) { const tone = p.rage ? 0xff9a5a : 0xf2e6d2; w.trails.follow('e' + en.id, a, tone, { power: giant ? .7 : .42 }); if (a.form.points.tip2) w.trails.follow('f' + en.id, a, tone, { power: .42, name: '2' }) }
  }
  /** His blow has just come down on whoever is in his way. */
  private lands(f: Foe, en: Enemy) {
    const { w } = this, { fx } = w; if (!f.seen) return
    const u = en.blockUnit >= 0 ? w.allies.get(en.blockUnit) : null, wall = en.blockBarrier >= 0 ? w.engine.barriers.find(b => b.id === en.blockBarrier) : null, dx = sin(en.heading), dz = cos(en.heading)
    if (u) { fx.strike((u.x * .62 + f.x * .38), u.y + u.tall * .55, (u.z * .62 + f.z * .38), dx, dz, f.giant ? 9 : 4, 0xffd9a0, f.giant ? 1.6 : .8); u.actor.jolt(dx, dz, f.giant ? .4 : .16) } else if (wall) { fx.spray(SPARK, f.x + dx * .8, .8, f.z + dz * .8, 0xffd9a0, 4, 3, { size: .035, life: .3, gravity: 8, stretch: 4, power: 1.5 }); fx.wreck(f.x + dx * .85, .7, f.z + dz * .85, 0x9a7a50, 3, .5) }
    if (f.giant) { const r = .8 + f.giant.tier * .5; fx.skirt(f.x + dx * f.giant.w * .35, f.z + dz * f.giant.w * .35, r, 9); w.shake(.03 + f.giant.tier * .03); w.land.stir(f.x + dx, f.z + dz, r, .5, w.now) }
  }
  /** Everything about him that is not his body. */
  private around(f: Foe, en: Enemy, p: Plight, dark: number, heading: number) {
    const { w } = this, { fx, now, dt } = w, { marks, domes, motes } = fx, def = en.def, { giant } = f, top = f.y + f.tall
    marks.shade(f.x, f.z, max(.3, f.wide * (def.flying ? 1.1 : .95)), (def.flying ? .34 : .3) * (1 - dark))
    if (dark < .5) afflict(w, f, p, en.id, heading, f.speed)
    // Heavy feet and running feet raise dust.
    if (!def.flying && f.speed > .2) { f.step += f.speed * dt / (f.tall * .55); if (f.step > 1) { f.step = 0; const wet = w.chart.wetAt(f.x, f.z); if (wet) w.land.splash(f.x, f.z, now, min(1, f.tall * .3)); else if (giant && giant.tier > 1) { fx.skirt(f.x, f.z, giant.w * .22, 7); w.shake(giant.tier > 2 ? .1 : .05); w.land.stir(f.x, f.z, giant.w * .3, .5, now) } else if (f.tall > 1.9 || f.speed > 2.3) fx.add(DUST, f.x + some(.3), .08, f.z + some(.3), some(.3), .3, some(.3), .6, .1, .34, 0, 1.4, 0xcbb692, .42) } }
    // Those who guard others, and how far.
    if (def.guard && en.stunT <= 0) marks.put(REACH, f.x, f.z, def.guard.r, [.36, .5, .74], .3, {}); const field = def.ward ?? (en.reserve > 0 ? def.absorb : undefined); if (field) domes.ball(def.ward ? BUBBLE_ : SHIELD, f.x, 0, f.z, field.r, def.ward ? [.3, .62, .66] : [.95, .55, .2], .2, { high: .55, own: en.id * .3 % 1 })
    if (def.haste && en.hasteT <= 0 && w.often(.9)) motes.add(GLOW, f.x, top, f.z, 0, .4, 0, .6, .25, .6, 0, 0, 0xf0c060, .6)
    if (en.plate > 0) for (let k = 0; k < min(4, en.plate); k++) { const q = now * 1.4 + k * 6.28 / min(4, en.plate); motes.add(SPARK, f.x + cos(q) * f.wide * 1.2, f.y + f.tall * .55, f.z + sin(q) * f.wide * 1.2, 0, 0, 0, .05, .09, .09, 0, 0, 0xc8d4e0, 1) }
    if (def.regen && p.heal && random() < dt * 2) fx.heal(f.x, f.y + f.tall * .4, f.z, .8, 1)
    // How much life he has left, and how long his kind has been marching. In a crowd only those who were hit a moment ago show it, or the
    // bars would cover everybody.
    const near = w.eye.distance < 11, share = clamp(en.hp / en.maxHp), hurt = share < .999, y = top + (giant ? .35 : .2), clear = giant ? 1 : clamp(1.3 - (now - f.struckAt) * .22, this.all.size > 60 ? 0 : .3, 1); if ((hurt || giant) && clear > .03 && !en.veiled && dark < .4 && f.sunk < .4) { const wide = giant ? .8 + giant.tier * .45 : min(.62, .3 + f.wide * .32) * (this.all.size > 60 ? .74 : 1); domes.bar(f.x, y, f.z, wide, share, giant ? RED : share > .5 ? RED : AMBER, { lost: clamp(f.lag / en.maxHp), shield: en.combat?.barrier ? clamp(en.combat.barrier / en.maxHp) : 0, high: giant ? .11 : .062, marks: giant ? 3 : 0, fade: clear }) }
    if (en.grade && (near || giant) && !en.veiled && dark < .4) domes.chevrons(f.x, y + .12, f.z, en.grade, GRADES[en.grade], giant ? .13 : .075)
    if (giant && !def.flying && giant.tier > 1) w.eye.tall.push({ x: f.x, z: f.z, top: top + .6 })
    if (giant && giant.tier === 3 && w.often(3)) { const a = random() * 6.28; motes.add(DROP, f.x + cos(a) * f.wide, f.y + random() * f.tall, f.z + sin(a) * f.wide, 0, .5, 0, .8, .03, .03, -.3, .3, 0x7a3a5a, .7) }

  }
  /** The last boss pays an early visit: nobody can touch him, and one can see through him. */
  private cameo(c: Cameo | null) {
    const { w } = this; if (!c) { this.visitor = null; return }
    const def = ENEMIES[c.kind]; if (!def) return
    if (this.visitor?.id !== c.id) { const form = w.crowd.form(w.roster.foe(def.chapterModels?.[0] ?? def.model)), giant = giantOf(form, def), a = new Actor(form, giant?.scale ?? def.scale * LOOK, .4); a.side = 1; a.rank = 3; a.yaw = yawOf(c.heading); this.visitor = { a, giant, id: c.id, x: c.x, z: c.z, tall: form.tall * (giant?.scale ?? LOOK) } }
    const v = this.visitor!, { a } = v, speed = w.dt > 0 ? hypot(c.x - v.x, c.z - v.z) / w.dt : 0; v.x = c.x; v.z = c.z; a.face(yawOf(c.heading), w.dt, 4); a.tick(w.now, w.dt, c.phase === 'summon' ? 'idle' : speed > .1 ? 'walk' : 'idle', c.phase === 'summon' ? .4 : max(.3, speed), c.phase === 'summon' ? 'cast' : null, c.phase === 'summon' ? clamp(c.t % 2 / 2) : 0)
    a.place(c.x, def.flying && v.giant ? v.giant.lift : 0, c.z); a.marks(32768 | 64, 0, 0); w.crowd.put(a.form, a.n); w.fx.marks.shade(c.x, c.z, v.tall * .3, .3); w.fx.linger('shadow', c.x, .4, c.z, v.tall * .4, w.dt, 14); w.eye.tall.push({ x: c.x, z: c.z, top: v.tall + .6 })
  }
  head(id: number): { x: number; y: number; z: number } | null { const f = this.all.get(id); if (f && !f.e.dead) return { x: f.x, y: f.y + f.tall + .9, z: f.z }; const v = this.visitor; return v && v.id === id ? { x: v.x, y: v.tall + 1.1, z: v.z } : null }

}
