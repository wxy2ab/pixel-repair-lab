// The stage of a battle that is only watched: one canvas, one battle, its picture and its sound, and whoever has the camera.
// It never writes anything down. When a battle ends it hands its report over, and the next one gets a stage of its own.
import { STEP } from '../../../src/web/minigames/star-claw/engine'
import { librariesOf } from '../../../src/web/minigames/star-claw/models'
import { BattleView, type Insets, type Quality } from '../../../src/web/minigames/star-claw/render'
import { placeAround, placeOn, Soundscape } from '../../../src/web/minigames/star-claw/sound'
import type { Report } from '../chronicle'
import { sideways } from '../options'
import { Fight, type Bout } from './bout'
import { blended, Highlights, Shadow, type Guide } from './cameras'

export type Cam = 'auto' | 'whole' | 'front' | 'follow' | 'drone' | 'free'
export const CAMS: readonly Cam[] = ['auto', 'whole', 'front', 'follow', 'drone', 'free']
interface Playing { fight: Fight; view: BattleView; canvas: HTMLCanvasElement; sound: Soundscape; shadow: Shadow; highlights: Highlights; chores: (() => unknown)[] }
/** Milliseconds a picture may be put off while the battle catches up, and how long the battle may work without a break. */
const LATE = 90, WORK = 30
/** Milliseconds between the fall of a core and the report. */
const FINALE = 2600

export class Theatre {
  private playing: Playing | null = null; private raf = 0; private last = 0; private acc = 0; private owed = 0; private drawnAt = 0; private toldAt = 0; private endedAt = 0
  private gone = false; private call = 0
  paused = false; speed = 1; cam: Cam = 'auto'
  /** Room the interface takes at the edges. */
  insets: Insets = { top: 0, right: 0, bottom: 0, left: 0 }
  onTick: () => void = () => {}
  onOver: (report: Report) => void = () => {}
  onError: () => void = () => {}
  private readonly watcher = new ResizeObserver(() => this.fit())
  constructor(private readonly box: HTMLElement, private quality: Quality, private readonly fine: boolean, private calm: boolean) { this.watcher.observe(box); document.addEventListener('visibilitychange', this.wake) }

  get fight() { return this.playing?.fight ?? null }
  get view() { return this.playing?.view ?? null }
  get shadow() { return this.playing?.shadow ?? null }
  tune(quality: Quality, calm: boolean) { this.quality = quality; this.calm = calm; const { view } = this; if (view) { view.tune(quality); view.calm = view.pilot.calm = calm } }
  fit() { const { view, box } = this; if (view && box.clientWidth) view.resize(box.clientWidth, box.clientHeight, this.insets) }

  /** Clears the stage and puts another battle on. */
  async open(bout: Bout) {
    const call = ++this.call
    this.drop(); this.onTick()
    try {
      const libraries = await librariesOf(bout.corners.map(c => c.race))
      if (this.gone || call !== this.call) return
      const fight = new Fight(bout), { battle } = fight, canvas = document.createElement('canvas')
      canvas.setAttribute('aria-hidden', 'true'); this.box.prepend(canvas)
      let view: BattleView
      try { view = new BattleView(canvas, battle, libraries, 0, bout.seed, this.fine, this.quality) } catch (error) { canvas.remove(); throw error }
      view.calm = view.pilot.calm = this.calm
      // To the ear nobody is "you" here: no heartbeat, no bells for one side only.
      const heard = Object.create(battle, { resortState: { value: () => 'calm' } }) as typeof battle
      const sound = new Soundscape(heard, -1, (x, y) => { const { course } = view; if (course.deep) return placeAround(x - course.x, y - course.y, course.yaw); const [sx, sy] = view.project(x, y); return placeOn(sx, sy, canvas.clientWidth || 1, canvas.clientHeight || 1) })
      this.playing = { fight, view, canvas, sound, shadow: new Shadow(battle), highlights: new Highlights(battle, this.calm), chores: [0, 1].flatMap(who => battle.field.lanes.map((_, k) => () => battle.field.lane(who, k))) }
      this.acc = this.owed = this.last = this.endedAt = 0; this.paused = false
      this.fit(); this.aim(this.cam === 'free' ? 'auto' : this.cam, true)
      // One picture before it is shown, so nobody sees shaders being put together.
      view.stepped(); view.settle(); view.frame(0, .016, 1); canvas.dataset.on = ''
      sound.play('start'); this.onTick()
      if (!document.hidden) this.raf = requestAnimationFrame(this.frame)
    } catch { if (!this.gone && call === this.call) { this.drop(); this.onError() } }
  }
  private readonly wake = () => { cancelAnimationFrame(this.raf); this.last = 0; if (document.hidden) this.playing?.sound.dispose(); else if (this.playing) this.raf = requestAnimationFrame(this.frame) }

  private readonly frame = (now: number) => {
    const { playing } = this
    if (this.gone || !playing) return
    this.raf = requestAnimationFrame(this.frame)
    const real = this.last ? Math.max(0, (now - this.last) / 1000) : 1 / 60, dt = Math.min(.25, real), { fight, view, sound, chores, highlights } = playing, { battle } = fight, moving = !this.paused && !fight.over
    this.last = now; this.owed += real
    if (moving) {
      this.acc += dt * this.speed
      const begun = performance.now()
      while (this.acc >= STEP && !fight.over && performance.now() - begun < WORK) { fight.step(() => { highlights.hear(battle.fx); sound.hear(battle.fx, this.speed); view.stepped() }); this.acc -= STEP }
      // A machine that cannot keep up shows fewer pictures, then a slower battle. No step is ever left out.
      const behind = this.acc >= STEP
      this.acc = Math.min(this.acc, STEP * 6)
      if (behind && now - this.drawnAt < LATE) return
      view.settle()
    }
    // The ways across the field take a moment each. They are worked out one by one before anybody needs them.
    chores.shift()?.()
    this.drawnAt = now
    const { owed } = this; this.owed = 0
    if (fight.over && !this.endedAt) { this.endedAt = now; if (this.cam === 'drone') this.aim('whole'); sound.play('victory') }
    sound.tick(Math.min(.25, owed), moving)
    view.frame(moving ? Math.min(.25, owed) * this.speed : this.endedAt ? Math.min(.1, owed) * .5 : 0, owed, moving ? Math.min(1, this.acc / STEP) : 1)
    // Home from its round, the drone starts on the next one.
    if (this.cam === 'drone' && !view.pilot.flight && !fight.over) view.survey()
    if (now - this.toldAt > 140) { this.toldAt = now; this.onTick() }
    if (this.endedAt > 0 && now - this.endedAt > FINALE) { this.endedAt = Infinity; highlights.cover(!sideways()); this.onOver(fight.report()) }
  }

  // ---- cameras
  private guide(guide: Guide, cut: boolean) {
    const { view } = this, { pilot } = view!
    pilot.guide = cut || this.calm ? guide : blended(pilot.now ?? view!['flat'], guide, 1.4); pilot.flight = null
  }
  aim(cam: Cam, cut = false) {
    const { playing } = this
    this.cam = cam
    if (!playing) return
    const { view, shadow, highlights } = playing, { pilot } = view
    if (cam === 'auto') this.guide(highlights.look, cut)
    else if (cam === 'follow') { if (!shadow.alive) shadow.next(0); this.guide(shadow.look, cut) }
    else {
      pilot.guide = null
      // It only moves to a view it does not think it has already.
      if (cam === 'drone') { pilot.view = 'front'; view.survey() }
      else { pilot.view = cam === 'free' ? 'front' : 'free'; view.look(cam === 'whole' ? 'chief' : cam); if (cam === 'whole') view.zoomTo(1) }
    }
    this.onTick()
  }
  /** Another one to follow, from the other army each time. */
  another() { const { shadow } = this; if (this.cam !== 'follow') this.aim('follow'); else shadow?.next(); this.onTick() }
  /** Follows whoever is at a spot of the picture. */
  tap(x: number, y: number) { const { view, shadow } = this; if (!view || !shadow || this.fight?.over) return false; const hit = shadow.pick(...view.unproject(x, y), view.pilot.deep ? 3 : Math.max(2.2, 12 / view.metre)); if (hit) { if (this.cam !== 'follow') this.aim('follow'); this.onTick() } return hit }
  /** Hands on: whoever drags the picture wants to look around alone. */
  hold() { const { view } = this; if (!view || this.cam === 'free' || this.cam === 'drone' || this.cam === 'whole' && view.zoomed > 1.01) return; this.aim('free') }
  pan(dx: number, dy: number) { this.hold(); this.view?.pan(dx, dy) }
  swing(turn: number, tip: number) { this.hold(); this.view?.swing(turn, tip) }
  zoom(factor: number, x?: number, y?: number) { const { view, shadow } = this; if (!view || !shadow) return; if (this.cam === 'follow') shadow.near = Math.max(.5, Math.min(2.6, shadow.near * factor)); else { if (this.cam === 'auto') this.aim('free'); view.zoomBy(factor, x, y) } }
  release() { this.view?.pilot.release() }

  /** Everything this battle has taken goes back. */
  private drop() {
    cancelAnimationFrame(this.raf)
    const { playing } = this
    if (!playing) return
    this.playing = null; playing.sound.dispose(); playing.view.dispose(); playing.view.renderer.forceContextLoss(); playing.canvas.remove()
  }
  dispose() { this.gone = true; this.drop(); this.watcher.disconnect(); document.removeEventListener('visibilitychange', this.wake) }
}
