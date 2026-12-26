// The dead. How somebody goes depends on his body and on what struck him: a shell throws a runt high into the air, frozen ones burst like
// glass, burning ones fall to ash, stone crumbles, spirits rise. Whoever lies turns grey at once and sinks into a low rough trace
// without any arms standing up, and after a few seconds the ground takes him.
import type { GameEvent } from '../../hero-towers/engine'
import type { TowerKind } from '../../hero-towers/types'
import type { ClipName } from '../art/moves'
import type { School } from '../scene/fx'
import { DROP, DUST, EMBER, FIRE, SMOKE, SPLINT } from '../scene/motes'
import { ASHES, FALLS, GHOSTLY, LIGHTS, MELTS, PIECES, SHATTERS, SHOCKED } from '../scene/skin'
import { clamp, cos, ease, max, min, random, type Shown, sin, some, type World } from './world'

/** How a body gives way. */
export type Style = 'topple' | 'crumble' | 'splat' | 'bones' | 'fade' | 'flip' | 'fall' | 'burst' | 'wreck' | 'sink'
const styles = (style: Style, names: string) => Object.fromEntries(names.split(' ').map(n => [n, style])) as Record<string, Style>
const STYLE: Readonly<Record<string, Style>> = {
  ...styles('crumble', 'golem gargoyle magmabrute treantking copperman puppet testudo hushstone hourmummy nestdoll mimic terracotta'), ...styles('splat', 'slime mudling slimeking krakenspawn grublet waxrunner silkworm'),
  ...styles('bones', 'skeleton lich'), ...styles('fade', 'wraith warlock foxspirit demon demonking nightwalker mirrormage fogbearer soulbanner phantom twofold shadestitcher lumenjelly cloudsheep cloudray'),
  ...styles('burst', 'emberling phoenix powderimp emberchick'), ...styles('wreck', 'ramcrew chariot warwagon sailcart airbarge kite'), treant: 'crumble', angel: 'fade',
}
export const styleOf = (model: string, flying: boolean, boss: boolean): Style => boss && /^(demon|slimeking|krakenspawn|lich|treantking|foxspirit)/.test(model) ? 'topple' : STYLE[model] ?? (flying ? 'fall' : 'topple')

/** What struck somebody down: away from it, how hard, and whether it went off in the middle of a crowd. */
export interface Blow { dx: number; dz: number; force: number; blast: boolean }
const PUNCH: Partial<Record<TowerKind, number>> = { ballista: 1.25, cannon: 1.5, bomb: 1.6, rocket: 1.5, balloon: 1.3, sentinel: .8, archer: .45, watchtower: .5, mage: .7, elemental: .7, fire: .5, quake: .9 }
export const SCHOOL_OF: Partial<Record<TowerKind, School>> = { fire: 'fire', lightning: 'storm', elemental: 'arcane', mage: 'arcane', necro: 'shadow', quake: 'earth', cannon: 'fire', bomb: 'fire', rocket: 'fire', balloon: 'fire', binding: 'nature', elves: 'nature' }
interface Burst { x: number; z: number; r: number; power: number }
export type Kill = Extract<GameEvent, { t: 'kill' }>
/** Where something large went off just now, so that everybody who fell to it flies away from it. */
export function burstsOf(events: readonly GameEvent[], hero: { x: number; z: number }): Burst[] {
  const out: Burst[] = []
  for (const ev of events) {
    if (ev.t === 'impact') out.push({ x: ev.x, z: ev.z, r: ev.r, power: 1.35 })
    else if (ev.t === 'fx' && (ev.r ?? 0) > .9) out.push({ x: ev.x, z: ev.z, r: ev.r!, power: ev.name === 'explosion' || ev.name === 'dynamite' ? 1.9 : ev.name === 'arrowhit' ? .4 : 1.2 })
    else if (ev.t === 'trick' && ev.show === 'boom') out.push({ x: ev.tx, z: ev.tz, r: ev.n ?? 1.5, power: 1.6 })
    else if (ev.t === 'skill' && Math.hypot(ev.x - hero.x, ev.z - hero.z) < 1) out.push({ x: ev.x, z: ev.z, r: 3, power: 1.2 })
  }
  return out
}
export function blowOf(ev: Kill, bursts: readonly Burst[]): Blow {
  for (const b of bursts) { const dx = ev.x - b.x, dz = ev.z - b.z, d = Math.hypot(dx, dz); if (d <= b.r + .6) return { dx: dx / (d || 1), dz: dz / (d || 1), force: b.power * (1 - .5 * d / (b.r + .6)), blast: true } }
  const force = ev.towerKind ? PUNCH[ev.towerKind] ?? 0 : ev.byHero ? .95 : .3; if (!ev.from || force <= 0) return { dx: 0, dz: 0, force: 0, blast: false }
  const dx = ev.x - ev.from.x, dz = ev.z - ev.from.z, d = Math.hypot(dx, dz) || 1; return { dx: dx / d, dz: dz / d, force, blast: false }
}

export interface Fate { style: Style; blow: Blow; burning?: boolean; frozen?: boolean; poisoned?: boolean; school?: School; tier?: number; own?: boolean; /** What he is made of flies about: splinters, straw, scrap. */ tone?: number; heading: number; armoured?: boolean }
interface Dead extends Fate {
  a: Actor_; x: number; y: number; z: number; tall: number; wide: number; vx: number; vy: number; vz: number; t: number; spin: number; way: number; bounced: number
  /** When it came to lie, or less than nothing while it is still on its way. */
  lay: number; clip: ClipName; long: number; smokes: number; rises: boolean; late: number
  /** Seconds by which the ground takes him earlier than others. */
  rush: number
}
type Actor_ = Shown['actor']
const FALL = 15, LIES = 5, SINKS = .9, ROOM = 220
export class Fallen {
  private readonly all: Dead[] = []
  /** On the title page nobody has to tell the living from the dead: whoever flies keeps his colours until he comes down. */
  vivid = false
  constructor(private readonly w: World) {}
  get many() { return this.all.length }
  clear() { this.all.length = 0 }
  /** Somebody has fallen. His body is taken over as it stood there. */
  add(s: Shown, fate: Fate) {
    const { w } = this, { fx } = w, { a, blow, style, tier = 0 } = { a: s.actor, ...fate }, size = clamp(s.tall / 1.5, .5, 2.4), mid = s.y + s.tall * .5, light = clamp(1.7 / max(.6, s.tall), .3, 1.35); if (this.all.length > ROOM) this.all.shift()
    const d: Dead = { ...fate, a, x: s.x, y: s.y, z: s.z, tall: s.tall, wide: s.wide, vx: 0, vy: 0, vz: 0, t: 0, spin: 0, way: FALLS, bounced: 0, lay: -1, clip: 'die', long: .62 + tier * .22, smokes: 0, rises: false, late: 0, rush: 0 }
    a.halt(); a.tint(0, 0); a.squash = 1; a.n[14] = a.n[15] = 0; a.mood(0, 0, 0, 0); let force = tier || fx.reduced ? 0 : blow.force * light, { dx, dz } = blow
    if (!dx && !dz) { const h = fate.heading + (random() < .5 ? 1 : -1) * (1.6 + random() * 1.2); dx = sin(h); dz = cos(h) }
    if (fate.frozen && style !== 'fade') { d.way = SHATTERS; d.lay = 0; fx.shatter(s.x, mid, s.z, size); a.mood(1, 0, 0, 0); this.all.push(d); return }
    if (fate.school === 'holy' || style === 'fade') { d.way = LIGHTS; d.lay = 0; d.rises = true; fx.soul(s.x, mid, s.z, style === 'fade' ? 0xb9a4e0 : 0xffe9b8, .34 * size); fx.rise(s.x, s.z, s.wide + .2, style === 'fade' ? 0xa98ae0 : 0xffe0a0, 7 * size); this.all.push(d); return }
    switch (style) {
      case 'crumble': d.way = PIECES; d.lay = 0; fx.hit('earth', s.x, max(.4, mid), s.z, size); this.all.push(d); return
      case 'bones': d.way = PIECES; d.lay = 0; fx.bones(s.x, mid, s.z, 6 * size); fx.spray(DUST, s.x, mid, s.z, 0xcfc6ae, 4 * size, 1, { size: .2, end: .7, life: .7, power: .5 }); this.all.push(d); return
      case 'wreck': d.way = PIECES; d.lay = 0; fx.wreck(s.x, max(.4, mid), s.z, fate.tone ?? 0x8a6238, 14 * size, size); fx.skirt(s.x, s.z, s.wide + .5, 9); this.all.push(d); return
      case 'splat': d.way = MELTS; d.lay = 0; fx.spray(DROP, s.x, mid, s.z, fate.tone ?? 0x7a9a78, 12 * size, 3.4, { size: .1, end: .05, life: .8, gravity: 10, up: .8 }); this.all.push(d); return
      case 'burst': d.way = PIECES; d.lay = 0; fx.blast(s.x, s.y < 1 ? .2 : s.y, s.z, .75 * size, { smoke: .7, debris: .4 }); this.all.push(d); return
    }
    if (fate.burning && !fate.own && blow.force < 1.1 && random() < .7) { d.way = ASHES; d.clip = 'die2'; d.long = .8; d.lay = 0; fx.ashes(s.x, mid, s.z, 9 * size); fx.hit('fire', s.x, mid, s.z, .7 * size); this.all.push(d); return }
    if (fate.school === 'storm' && !tier) { d.late = .34; fx.hit('storm', s.x, mid, s.z, .8 * size) }
    if (fate.poisoned) fx.hit('venom', s.x, mid, s.z, .8 * size)
    if (fate.armoured && force > .5) fx.spray(SPLINT, s.x, mid, s.z, 0x9a9da4, 5 * size, 4, { size: .13, end: .11, life: 1.3, gravity: 11, up: .9 })
    d.smokes = fate.burning ? 3.5 : blow.blast ? 1.4 : 0
    if (style === 'fall' || s.y > .8) { force = max(.4, force); fx.feathers(s.x, mid, s.z, fate.tone ?? 0x6a6258, 5 * size) }
    if (force > .42 || s.y > .8) {
      // Off his feet: he flies, turns over, bounces once and stays down. Whoever stood close to a shell goes high up.
      const high = blow.blast && force > .7; d.vy = s.y > .8 ? .6 + force : high ? 4.6 + force * 3 + random() * 2.2 : 1.6 + force * 2.4 + random(); const far = high ? 1.4 + force * 1.7 + random() * 1.4 : .8 + force * 1.8; d.vx = dx * far + some(.9); d.vz = dz * far + some(.9); if (this.vivid) this.spare(d)
      d.spin = (high ? 7 + random() * 6 : 3 + random() * 2.5) * (random() < .82 ? 1 : -.7); a.axisX = dz; a.axisZ = -dx; a.tumble = .05; d.clip = random() < .5 ? 'die' : 'die2'
      if (high) d.smokes = max(d.smokes, 2)
    } else { d.lay = 0; this.crowd(d); const f = fate.heading, back = dx * sin(f) + dz * cos(f); d.clip = back < -.35 ? 'die' : back > .35 ? 'die2' : a.has('die3') ? 'die3' : 'die'; d.vx = dx * min(1.4, .5 + force); d.vz = dz * min(1.4, .5 + force) }
    if (!a.has(d.clip)) d.clip = 'die'; this.all.push(d)
  }
  /** Nobody flies into the eye of the title page: whoever would is sent past it. */
  private spare(d: Dead) { const { at } = this.w.eye, seconds = d.vy * 2 / FALL, u = clamp(((at.x - d.x) * d.vx + (at.z - d.z) * d.vz) / Math.max(.01, d.vx * d.vx + d.vz * d.vz), 0, seconds), ex = d.x + d.vx * u - at.x, ez = d.z + d.vz * u - at.z, near = Math.hypot(ex, ez); if (near > 4) return; const l = near || 1, push = (4 - near) / Math.max(.3, u); d.vx += ex / l * push; d.vz += ez / l * push }
  /** Those who lie there may be called back. Tells whether somebody was near enough, and takes him away. */
  wake(x: number, z: number, r = 1.3) { const k = this.all.findIndex(d => d.lay >= 0 && (d.x - x) ** 2 + (d.z - z) ** 2 < r * r); if (k < 0) return false; this.all.splice(k, 1); return true }
  /** Where many fall on one spot the ground takes the oldest ones earlier, or they would pile up. */
  private crowd(d: Dead) { let many = 0; for (let k = this.all.length - 1; k >= 0; k--) { const o = this.all[k]; if (o === d || o.lay < 0 || o.way !== FALLS || o.tier || (o.x - d.x) ** 2 + (o.z - d.z) ** 2 > .8) continue; if (++many > 2) o.rush = max(o.rush, LIES - .2 - (o.t - o.lay)) } }
  frame() {
    const { w } = this, { fx, dt, now, crowd } = w
    for (let k = this.all.length - 1; k >= 0; k--) {
      const d = this.all[k], { a } = d; let bits = 0, flash = 0; d.t += dt
      if (d.late > 0) { d.late -= dt; bits = SHOCKED; flash = random() < .4 ? .8 : .1; a.place(d.x + some(.07), d.y, d.z + some(.07)); a.hold(now, a.has('hurt') ? 'hurt' : 'idle', random() * .6); a.marks(bits, flash, 0); crowd.put(a.form, a.n); continue }
      const boss = d.tier ?? 0; let gone: number
      if (d.lay < 0) {
        // In the air.
        d.vy -= FALL * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; a.tumble += d.spin * dt; gone = this.vivid ? 0 : min(.2, max(0, d.t - .16) * .5)
        if (d.smokes > 0 && w.often(22)) { const hot = d.burning && random() < .7 || random() < .16; fx.motes.add(hot ? FIRE : SMOKE, d.x + some(.2), d.y + d.tall * .5, d.z + some(.2), some(.4), .4, some(.4), hot ? .26 + random() * .16 : .7 + random() * .5, hot ? .12 : .16, hot ? .22 : .6, -.2, 1, hot ? 0xff7a28 : 0x7a7066, hot ? 1 : .42) }
        if (d.y <= 0 && d.vy < 0) {
          d.y = 0; const wet = w.chart.wetAt(d.x, d.z), hard = -d.vy
          if (wet) { w.land.splash(d.x, d.z, now, 1); fx.spray(DROP, d.x, .1, d.z, wet === 'lava' ? 0xff9a3c : 0xd8ecf6, 14, 3.4, { size: .1, end: .04, life: .8, gravity: 9, up: 1 }); this.all.splice(k, 1); continue }
          fx.skirt(d.x, d.z, .35 + d.wide * .5, 6); w.land.stir(d.x, d.z, .8, .7, now)
          if (!d.bounced && hard > 4) { d.bounced = 1; d.vy = hard * .27; d.vx *= .45; d.vz *= .45; d.spin *= .35 } else { d.lay = d.t; this.crowd(d); d.vx *= .3; d.vz *= .3; const f = Math.atan2(-a.axisZ, a.axisX); a.yaw = d.clip === 'die2' ? f : f + Math.PI }
        }
        a.place(d.x, d.y, d.z); a.hold(now, a.has('air') ? 'air' : 'idle', d.t * 1.9 % 1); a.over()
      } else {
        const t = d.t - d.lay + d.rush, thrown = d.lay > 0, u = thrown ? min(1, .72 + t * 1.4) : min(1, t / d.long); d.vx *= Math.exp(-dt * 5); d.vz *= Math.exp(-dt * 5); d.x += d.vx * dt; d.z += d.vz * dt; if (d.y > 0) d.y = max(0, d.y - dt * 3)
        if (thrown) a.tumble *= Math.exp(-dt * 22)
        const start = thrown ? 0 : d.long * .55; gone = d.way === FALLS ? max(thrown && !this.vivid ? .2 : 0, (t - start) * (boss ? 1.1 : 1.9)) : d.way === PIECES || d.way === SHATTERS ? t * 1.15 : d.way === ASHES ? max(0, t - .3) * .95 : t * 1.05
        if (!thrown && d.way === FALLS && t < d.long && t + dt >= d.long * .8 && t < d.long * .8 + dt) { fx.skirt(d.x, d.z, .3 + d.wide * .7 + boss * .6, 5 + boss * 8); w.land.stir(d.x, d.z, .8 + boss, .6, now); if (boss) w.shake(.1 + boss * .1) }
        a.place(d.x, d.y - max(0, t - LIES - boss) * .42, d.z); a.hold(now, d.way === FALLS || d.way === ASHES ? d.clip : a.has('hurt') ? 'hurt' : 'idle', d.way === FALLS || d.way === ASHES ? u : .2); if (thrown) a.over()
        if (d.rises) a.n[1] += ease(t) * .5
        if (d.way === ASHES && t < 1.3 && w.often(14)) { fx.motes.add(EMBER, d.x + some(d.wide), random() * d.tall * .5, d.z + some(d.wide), some(.4), 1 + random(), some(.4), .9, .05, .02, -.4, .8, 0xffa04a, 1.6); fx.motes.add(FIRE, d.x + some(d.wide), random() * d.tall * .3, d.z + some(d.wide), 0, .9, 0, .4, .09, .28, -.8, .8, 0xff8432, 1.1) }
        if (d.smokes > 0) { d.smokes -= dt; if (w.often(3.5)) fx.motes.add(SMOKE, d.x + some(.4), .15, d.z + some(.4), some(.15), .55, some(.15), 1.5, .1, .5, -.05, .5, 0x5a5048, .4) }
        const end = d.way === FALLS ? LIES + SINKS + boss : d.way === PIECES ? 2.1 : d.way === MELTS ? 1.7 : d.way === SHATTERS ? 1.3 : 1.5
        if (t > end) { this.all.splice(k, 1); continue }
      }
      if (d.way === LIGHTS) bits |= GHOSTLY; a.way = d.way; a.marks(bits, flash, min(2.5, gone)); crowd.put(a.form, a.n)
      if (d.lay >= 0 && d.way === FALLS && d.t - d.lay + d.rush < LIES + boss) fx.marks.shade(d.x, d.z, max(.35, d.tall * .36), .28)
    }
  }
}
