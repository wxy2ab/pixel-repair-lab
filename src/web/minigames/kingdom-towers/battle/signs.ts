// The signs over heads: a spell in the making, with the ring that fills and the circle it will cover, and the stances of the rivals.
// What an enemy suffers is shown on his body; only bosses, who are looked at closely, get the whole row.
import { brewing } from '../../hero-towers/brewing'
import { BOSS_GLYPHS } from '../../hero-towers/bossGlyphs'
import { ENEMY_GLYPHS, type EnemyGlyph, enemyStatuses, rivalStance } from '../../hero-towers/enemyGlyphs'
import { Crests } from '../scene/crests'
import { ink } from '../scene/fx'
import { CIRCLE, WARN } from '../scene/marks'
import type { Foe } from './foes'
import { max, min, type World } from './world'

/** Over the towers when another host takes the road: whether they are any good against it, and whether they have been fitted for it. */
const ACTS = {
  'act blunt': { color: '#e08a72', path: 'M7 1h6v8h5l-8 10L2 9h5Z' }, 'act answer': { color: '#e6cf8a', path: 'M10 1l8 10h-5v8H7v-8H2Z' }, 'act fit': { color: '#ffd45e', path: 'M10 0l2.6 6.4 6.9.5-5.300 4.500 1.700 6.700L10 14.500 4.100 18.100l1.700-6.700L.5 6.900l6.900-.5Z' },
}
const GLYPHS = { ...ENEMY_GLYPHS, ...ACTS, ...Object.fromEntries(Object.entries(BOSS_GLYPHS).map(([k, v]) => ['boss ' + k, v])) }
export class Signs {
  readonly crests: Crests; private readonly found: EnemyGlyph[] = []; private readonly echoes: { id: number; name: string; from: number; spoilt: boolean }[] = []
  constructor(private readonly w: World) { this.crests = new Crests(w.stage.scene, w.light, GLYPHS) }
  /** A sign that has done its work bursts, or breaks. */
  echo(id: number, name: string, spoilt: boolean) { if (this.echoes.length < 24) this.echoes.push({ id, name, from: this.w.now, spoilt }) }
  frame() {
    const { w, crests } = this, { now } = w, many = w.foes.all.size, small = many > 90 ? .82 : many > 60 ? .92 : 1; crests.begin()
    for (const f of w.foes.all.values()) if (!f.e.dead && f.seen) this.one(f, small)
    for (let k = this.echoes.length - 1; k >= 0; k--) { const e = this.echoes[k], t = (now - e.from) / (e.spoilt ? .6 : .42), f = w.foes.get(e.id); if (t >= 1 || !f) { this.echoes.splice(k, 1); continue } const size = this.size(f, 1) * (e.spoilt ? 1.25 - t * .3 : 1 + t * 1.1); crests.put(e.spoilt ? 'interrupt' : e.name, f.x, f.y + f.tall + .32, f.z, size, { fade: 1 - t * t, flash: e.spoilt ? 0 : (1 - t) * .8, up: 14 + (e.spoilt ? 0 : t * 10) }) }
  }
  private size(f: Foe, small: number) { const px = f.tall * .62 * this.w.eye.scale / this.w.eye.distance; return min(f.giant ? 30 : 24, max(f.giant ? 22 : 17, px)) * small }
  private one(f: Foe, small: number) {
    const { w, crests } = this, { e } = f, { now, fx } = w, y = f.y + f.tall + (f.giant ? .35 : .2), size = this.size(f, small), up = size * .5 + 7, cast = e.combat?.cast
    if (e.veiled || e.def.art?.kind === 'burrow' && f.y < -.3) return
    // What is being cast: the sign, its ring, and on the ground how far it will reach.
    if (cast) { const share = 1 - cast.remaining / cast.duration, tone = ink(ENEMY_GLYPHS[cast.kind as EnemyGlyph]?.color ?? '#ffdb62').l; crests.put(cast.kind, f.x, y, f.z, size * 1.12, { ring: share, up, flash: max(0, share - .85) * 3 }); fx.marks.put(CIRCLE, f.x, f.z, cast.r, tone, .3 + share * .35, { own: 6, own2: .5 }); fx.marks.put(WARN, f.x, f.z, cast.r, tone, .28, { share }) }
    else if (!e.duel?.cast) { const b = brewing(e); if (b) { const share = 1 - min(1, b.left), tone = ink(ENEMY_GLYPHS[b.glyph].color).l; crests.put(b.glyph, f.x, y, f.z, size * 1.12, { ring: share, up, flash: max(0, share - .85) * 3 }); fx.marks.put(CIRCLE, f.x, f.z, b.r, tone, (.2 + share * .3), { own: 5, own2: .6 }) } }
    const duel = e.duel?.cast; if (duel) crests.put('boss ' + duel.skill.art, f.x, y, f.z, size * 1.35, { ring: 1 - duel.remaining / duel.duration, up: up + 6, flash: duel.broken ? .5 : 0 })
    const stance = rivalStance(e); if (stance) { const { glyph, ring } = stance; crests.put(glyph, f.x, y, f.z, size, { ring, up: up + (cast ? size : 0), flash: glyph === 'opening' ? .15 + .15 * Math.sin(now * 9) : 0 }) }
    if (f.giant && f.giant.tier > 0) { const list = enemyStatuses(e, this.found), n = min(8, list.length), s = size * .62; for (let k = 0; k < n; k++) crests.put(list[k], f.x, y, f.z, s, { right: (k - (n - 1) / 2) * (s + 3), up: -s * .5 - 7 }) }
  }
  end(width: number, height: number, ratio: number) { this.crests.end(width, height, ratio) }
  dispose() { this.crests.dispose() }
}
