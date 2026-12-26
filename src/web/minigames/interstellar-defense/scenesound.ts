// Plays what `story/noises.ts` says by the clock of the scene itself. That clock waits for its picture, stands still while the page is hidden,
// jumps when somebody taps, and runs faster in the fast lane; whatever was booked ahead on another clock would be heard over the wrong picture.
import { inScene, scenery, type How, type SignId } from './signs'
import { noisesOf, type Noise } from './story/noises'
import { courseOf, type Play } from './theatre/script'

/** More seconds than a scene goes on from one frame to the next, even in the fast lane: somebody has tapped. The words jump then, but whatever is being done in the picture still takes its time. */
const LEAP = .36
export class SceneSound {
  private was: number
  private shot = -1; private line = -1
  /** Seconds the picture has been there, and the words of the line. */
  private seen = 0; private said = 0
  /** What has not been heard yet of this picture. */
  private due: readonly Noise[] = []
  private held = false
  /** The scene as it is read in Chinese, which is what the table goes by. */
  private readonly usual
  constructor(private readonly play: Pick<Play, 'scene' | 'time' | 'k' | 'beat' | 'spoken' | 'paused'>, private readonly players: { play(id: SignId, how: How): void; dismiss(): void } = scenery) {
    this.was = play.time; this.usual = courseOf(play.scene, 'zh').beats
    // Somebody who joins in the middle of a picture does not repeat what has been there.
    if (play.beat && play.time > LEAP) { this.shot = play.beat.shot; this.line = play.beat.line }
  }
  /** Once a frame. */
  tick() {
    const { scene, time, beat, spoken, paused } = this.play, gone = time - this.was, tapped = gone < 0 || gone > LEAP, on = tapped ? 0 : gone
    this.was = time
    if (paused && !this.held || !beat && tapped) this.players.dismiss()
    this.held = paused
    if (!beat || paused) return
    if (beat.shot !== this.shot) { this.shot = beat.shot; this.line = -1; this.seen = 0; this.due = noisesOf(scene.id, beat.shot) } else this.seen += on
    if (spoken && beat.line !== this.line) { this.line = beat.line; this.said = 0 } else this.said += on
    const { from, till } = this.usual[this.play.k], longer = (beat.till - beat.from) / (till - from), now = this.due.filter(({ line, after = 0 }) => line === undefined ? this.seen >= after : line === this.line && this.said >= after * longer)
    if (!now.length) return
    this.due = this.due.filter(noise => !now.includes(noise))
    for (const { sign, gain, pan } of now) this.players.play(sign, { gain, pan })
  }
  /** What the voice of the line that is on has to do about it: wait so many seconds, or, null, be silent. */
  wait(): number | null {
    const { scene, beat } = this.play, all = beat ? noisesOf(scene.id, beat.shot).filter(({ line }) => line === beat.line) : []
    return all.some(({ voice }) => voice === null) ? null : Math.max(0, ...all.map(({ voice }) => voice ?? 0))
  }
}

/** Frames without any progress until it is clear that nobody turns the pages any more. */
const LEFT = 60
let on: { play: Play; end: () => void } | null = null
/** Goes along with a scene from the moment its picture is there until it is over. */
export function accompany(play: Play) {
  if (on?.play === play) return
  on?.end()
  const sound = new SceneSound(play), hide = () => { if (document.hidden) scenery.dismiss() }
  let frame = 0, idle = 0, was = play.time
  const end = () => { cancelAnimationFrame(frame); document.removeEventListener('visibilitychange', hide); inScene(null); on = null }
  const turn = () => {
    frame = requestAnimationFrame(turn)
    sound.tick()
    idle = play.paused || play.time !== was ? 0 : idle + 1; was = play.time
    if (idle > LEFT) scenery.dismiss()
    if (play.over || idle > LEFT) end()
  }
  on = { play, end }
  inScene(() => sound.wait())
  document.addEventListener('visibilitychange', hide)
  frame = requestAnimationFrame(turn)
}
