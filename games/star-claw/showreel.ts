// The battle behind the title: real battles of the campaign, put away at their best moment and played on by the real engine and
// its two generals. One after the other, for as long as somebody looks.
import type { Commander } from '../../src/web/minigames/star-claw/commander'
import { STEP, type Battle } from '../../src/web/minigames/star-claw/engine'
import { getLevel } from '../../src/web/minigames/star-claw/levels'
import { librariesOf } from '../../src/web/minigames/star-claw/models'
import { BattleView, type Quality } from '../../src/web/minigames/star-claw/render'
import { restore, unpack, type Snapshot } from '../../src/web/minigames/star-claw/snapshot'
import { placeAround, Soundscape } from '../../src/web/minigames/star-claw/sound'
import { Director, type ShotKind } from './director'

interface Scene { level: number; seconds: number; shots: readonly ShotKind[]; load: () => Promise<{ default: { shot: string } }> }
/** The first one opens the game. */
export const SCENES: readonly Scene[] = [
  { level: 35, seconds: 33, shots: ['clash', 'giant', 'line', 'march', 'field'], load: () => import('./scenes/lamp.json') },
  { level: 24, seconds: 32, shots: ['fleet', 'march', 'line', 'place', 'field'], load: () => import('./scenes/ice.json') },
  { level: 15, seconds: 33, shots: ['giant', 'clash', 'line', 'march', 'field'], load: () => import('./scenes/gate.json') },
  { level: 55, seconds: 33, shots: ['line', 'giant', 'clash', 'fleet', 'field'], load: () => import('./scenes/comet.json') },
]
export interface ReelOptions { quality: Partial<Quality>; fine: boolean; sound: boolean; /** Shares of the picture that lie under a menu; the camera keeps what it shows out of there. */ covered: () => { left: number; bottom: number }; first?: number }
/** Behind a menu a battle sounds half as loud as one that is being fought. */
const BACKDROP = .35
interface Playing { battle: Battle; generals: Commander[]; view: BattleView; canvas: HTMLCanvasElement; sound: Soundscape; director: Director; since: number; acc: number }

export class Showreel {
  private playing: Playing | null = null; private raf = 0; private last = 0; private n: number; private gone = false; private changing = false
  private readonly resize = new ResizeObserver(() => this.fit())
  /** Called when a battle is about to be seen, and again with null when the picture is about to go dark. */
  onScene: (level: number | null) => void = () => {}
  onError: (error: unknown) => void = () => {}
  constructor(private readonly box: HTMLElement, private readonly options: ReelOptions) { this.n = options.first ?? 0; this.resize.observe(box); document.addEventListener('visibilitychange', this.wake); void this.show() }
  /** Whether there has been a picture yet. */
  seen = false
  get state() { const { playing } = this; return playing && { level: SCENES[this.n % SCENES.length].level, time: playing.battle.time, shot: playing.director.kind, view: playing.view.state } }
  setSound(on: boolean) { this.options.sound = on; if (!on) this.playing?.sound.dispose() }
  tune(quality: Partial<Quality>) { this.options.quality = quality; this.playing?.view.tune(quality) }
  fit() {
    const { playing, box } = this
    if (playing && box.clientWidth) playing.view.resize(box.clientWidth, box.clientHeight, (({ left, bottom }) => ({ top: 0, right: 0, bottom: box.clientHeight * bottom, left: box.clientWidth * left }))(this.options.covered()))
  }
  private readonly wake = () => { cancelAnimationFrame(this.raf); this.last = 0; if (document.hidden) this.playing?.sound.dispose(); else if (!this.gone && this.playing) this.raf = requestAnimationFrame(this.frame) }

  private async show() {
    this.changing = true
    try {
      const scene = SCENES[this.n % SCENES.length], spec = getLevel(scene.level), [file, libraries] = await Promise.all([scene.load(), librariesOf(spec.config.sides.map(side => side.race))]), shot = await unpack(file.default.shot) as Snapshot
      if (this.gone) return
      this.drop()
      const { battle, generals } = restore(shot), canvas = document.createElement('canvas')
      this.box.prepend(canvas)
      const view = new BattleView(canvas, battle, libraries, 0, spec.seed, this.options.fine, this.options.quality), director = new Director(battle, scene.shots)
      view.clean = true; view.pilot.guide = director.look
      this.playing = { battle, generals, view, canvas, director, since: 0, acc: 0, sound: new Soundscape(battle, 0, (x, y) => { const { course } = view; return placeAround(x - course.x, y - course.y, course.yaw) }, undefined, BACKDROP) }
      this.fit()
      // One picture before it is shown, so nobody sees shaders being put together.
      view.stepped(); view.settle(); view.frame(0, .016, 1)
      this.last = 0; this.seen = true; this.onScene(scene.level)
      if (!document.hidden) this.raf = requestAnimationFrame(this.frame)
    } catch (error) { if (!this.gone) { this.drop(); this.onError(error) } } finally { this.changing = false }
  }
  private readonly frame = (now: number) => {
    const { playing } = this
    if (this.gone || !playing) return
    this.raf = requestAnimationFrame(this.frame)
    const real = this.last ? Math.max(0, (now - this.last) / 1000) : 1 / 60, dt = Math.min(.1, real), { battle, generals, view, sound } = playing
    this.last = now
    playing.since += dt
    if (battle.winner === null) {
      playing.acc += dt
      let steps = 0
      for (; playing.acc >= STEP && steps < 3; steps++) {
        for (const general of generals) general.update()
        battle.step(); playing.director.hear(battle.fx); if (this.options.sound) sound.hear(battle.fx, 1); view.stepped(); playing.acc -= STEP
      }
      if (steps > 2) playing.acc = 0
      if (steps) view.settle()
    }
    if (this.options.sound) sound.tick(dt, true)
    view.frame(dt, real, Math.min(1, playing.acc / STEP))
    if (playing.since > SCENES[this.n % SCENES.length].seconds && !this.changing) this.next()
  }
  /** Goes on to the next battle. */
  next() { if (this.changing) return; this.changing = true; this.onScene(null); this.n++; setTimeout(() => { if (!this.gone) void this.show() }, 900) }
  private drop() {
    cancelAnimationFrame(this.raf)
    const { playing } = this
    if (!playing) return
    this.playing = null; playing.sound.dispose(); playing.view.dispose(); playing.view.renderer.forceContextLoss(); playing.canvas.remove()
  }
  dispose() { this.gone = true; this.drop(); this.resize.disconnect(); document.removeEventListener('visibilitychange', this.wake) }
}
