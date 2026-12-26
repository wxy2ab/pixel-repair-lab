// What one hears in the long scenes: everything in the table belongs to a picture and a line that are there, knocks are as many as the words
// say, lamps are heard when they are seen, and a scene can be held, tapped through, hurried and left without a wrong sound.
import assert from 'node:assert/strict'
import test from 'node:test'
import { accompany, SceneSound } from '../src/web/minigames/interstellar-defense/scenesound'
import { BAR, inScene, SIGNS, speak, type SignId } from '../src/web/minigames/interstellar-defense/signs'
import { SCENES } from '../src/web/minigames/interstellar-defense/story'
import { NOISES, noisesOf, type Noise } from '../src/web/minigames/interstellar-defense/story/noises'
import type { Scene, SceneId } from '../src/web/minigames/interstellar-defense/story/types'
import { Direction } from '../src/web/minigames/interstellar-defense/theatre/direct'
import { needsOf, placeOf } from '../src/web/minigames/interstellar-defense/theatre/places'
import { courseOf, FAST, Play } from '../src/web/minigames/interstellar-defense/theatre/script'

const scenes = [...SCENES.values()], both = ['zh', 'en'] as const, frame = 1 / 60
const table = (Object.entries(NOISES) as [SceneId, Record<string, readonly Noise[]>][]).flatMap(([id, shots]) => Object.entries(shots).flatMap(([k, all]) => all.map(noise => ({ id, k: Number(k), noise, name: `${id} ${k} ${noise.sign}` }))))
/** When the strokes of a knock fall. What trickles down afterwards is noise and does not count. */
const strokes = (id: SignId) => [...new Set(SIGNS[id].layers.filter(l => !l.noise).map(l => l.at))].sort((a, b) => a - b)
interface Heard { sign: SignId; t: number; shot: number; line: number; spoken: boolean }
/** Plays a scene and writes down what is heard. `act` may do something before every frame. */
function played(scene: Scene, locale: 'zh' | 'en' = 'zh', { step = frame, act }: { step?: number; act?: (play: Play, n: number) => void } = {}) {
  const play = new Play(scene, locale), heard: Heard[] = []; let stops = 0
  const sound = new SceneSound(play, { play: sign => { heard.push({ sign, t: play.time, shot: play.beat!.shot, line: play.beat!.line, spoken: play.spoken }) }, dismiss: () => { stops++ } })
  for (let n = 0; !play.over && n < 40000; n++) { act?.(play, n); play.tick(step); sound.tick() }
  for (let n = 0; n < 5; n++) sound.tick()
  return { heard, stops, play }
}

test('every noise belongs to a scene, a picture and a line that are there, and comes while they are', () => {
  assert.ok(table.length > 30)
  for (const { id, k, noise: { sign, after = 0, line, gain = 1, pan = 0, voice }, name } of table) {
    const scene = SCENES.get(id); assert.ok(scene, name); assert.ok(scene.shots[k], `${name}: there is no such picture`); assert.ok(sign in SIGNS, name)
    assert.ok(gain > 0 && gain <= 1 && Math.abs(pan) <= 1 && after >= 0, name)
    if (line !== undefined) assert.ok(scene.shots[k].lines[line], `${name}: there is no such line`); else assert.equal(voice, undefined, `${name}: whose voice?`)
    for (const locale of both) {
      const { shots, beats } = courseOf(scene, locale), beat = beats.find(b => b.shot === k && b.line === line)
      // The words of a line stay longer in a language that takes longer, and so does the time until the noise; so Chinese decides.
      if (beat) { if (locale === 'zh') assert.ok(after < beat.till - beat.from, `${name}: the next line is there before it`) } else assert.ok(after < shots[k].till - shots[k].at, `${name}: the picture is gone by then`)
    }
  }
})
test('wherever the words knock one hears it, as often as they say, in both languages', () => {
  let knocks = 0
  for (const scene of scenes) scene.shots.forEach(({ lines }, k) => lines.forEach(({ say }, line) => {
    const said = say.zh.match(/咚/g)?.length ?? 0, here = noisesOf(scene.id, k).filter(o => o.line === line), heard = here.filter(o => o.sign.startsWith('knock')).reduce((sum, o) => sum + strokes(o.sign).length, 0)
    // In Chinese one also talks about knocking without doing it, but never with this word.
    assert.equal(heard, said, `${scene.id} ${k}: ${say.zh}`); if (said) assert.equal(say.en.match(/\bknock\b/gi)?.length, said, say.en)
    // Whoever does nothing but knock, or snore, does not talk at the same time.
    if (/^[…！。、咚呼]+$/.test(say.zh)) assert.ok(here.some(o => o.voice === null) === /[咚呼]/.test(say.zh), `${scene.id} ${k}: ${say.zh}`); else assert.ok(here.every(o => o.voice !== null), `${scene.id} ${k}: ${say.zh}`)
    knocks += said
  }))
  assert.ok(knocks > 25)
})
test('everybody knocks in the same measure', () => {
  const whole = [0, BAR / 2, BAR * .75]
  for (const id of ['knock', 'knock:answer', 'knock:queen', 'knock:child', 'knock:fifth', 'knock:egg'] as const) assert.deepEqual(strokes(id), whole, id)
  assert.deepEqual(strokes('knock:stops'), whole.slice(0, 2)); assert.equal(strokes('knock:one').length, 1); assert.equal(strokes('knock:stone').length, 1); assert.deepEqual(strokes('knock:short').slice(0, 3), whole); assert.equal(strokes('knock:short').length, 5)
  // He is half a beat late, as they say, and on it the second time: whole bars after the first knock.
  const { beats } = courseOf(SCENES.get('after-swarm')!, 'zh'), at = (k: number, line = 0) => { const noise = noisesOf('after-swarm', k).find(o => o.line === line)!; return beats.find(b => b.shot === k && b.line === line)!.from + (noise.after ?? 0) }
  assert.ok(Math.abs((at(4) - at(2)) / BAR - 4.25) < .04, 'half a beat'); assert.ok(Math.abs((at(9) - at(8)) / BAR - 2) < .04, 'this time it is right')
})
test('silence where the story wants it, and not much noise anywhere', () => {
  for (const [id, k] of [['prologue', 14], ['open-swarm', 1], ['after-swarm', 3], ['finale', 14]] as const) assert.equal(noisesOf(id, k).length, 0, `${id} ${k}`)
  assert.equal(noisesOf('prologue', 99).length, 0)
  const all = scenes.reduce((sum, { shots }) => sum + shots.length, 0), loud = scenes.reduce((sum, { id, shots }) => sum + shots.filter((_, k) => noisesOf(id, k).length).length, 0)
  assert.ok(loud < all / 3, `${loud} of ${all} pictures`)
})
test('lamps, doors and the clock are heard when they are seen', () => {
  /** What somebody would call it who has seen it, by what has caught or gone out. */
  const kinds: Record<string, readonly [on: string, off: string]> = { gate: ['gate:lit', 'gate'], lampstand: ['light', 'lamps:out'], window: ['light', 'lamps:out'] }, kind = (sign: SignId) => sign === 'lit' || sign.startsWith('lamp:') ? 'light' : sign
  for (const scene of scenes) {
    const direction = new Direction(scene, placeOf(scene.place, needsOf(scene))), { shots, beats } = courseOf(scene, 'zh'), things = direction.roles.filter(r => !r.alive), seen: [what: string, t: number][][] = []
    // The hand of the clock jumps a moment after the clock has begun to work.
    const look = () => things.map(r => ({ goal: r.goal, open: r.actor.figure === 'clock' ? r.d.worked >= .35 : r.d.work > .15, swing: r.swing, turns: false }))
    let before = look()
    shots.forEach(({ at, till }, k) => {
      seen[k] = []; direction.begin(k, till - at)
      // A little longer than the last picture is there, for whoever comes a moment too late.
      for (let t = 0; t < till - at + (k === shots.length - 1 ? .3 : 0); t += .02) {
        direction.tick(.02, beats.find(b => b.shot === k && b.words && at + t >= b.from && at + t < b.till) ?? null)
        const now = look()
        now.forEach((o, n) => {
          const { figure } = things[n].actor, was = before[n], [lit, out] = kinds[figure] ?? ['light', 'unlit']; o.turns = Math.abs(o.swing - was.swing) > 1e-5
          for (const [what, is] of [[lit, o.goal > was.goal], [out, o.goal < was.goal], [figure, o.open && !was.open], ['lamps:turn', o.turns && !was.turns]] as const) if (is) seen[k].push([what, t])
        })
        before = now
      }
    })
    for (const { id, k, noise: { sign, after = 0 }, name } of table) if (id === scene.id && /^(lit|unlit|lamp:.*|lamps:.*|gate:lit|door|clock)$/.test(sign)) {
      // Up on the mountain one sees only the gate go out, half a second after the lamps.
      const near = [...seen[k].filter(([what]) => what === kind(sign)).map(([, t]) => t), ...seen[k].filter(([what]) => what === 'gate' && sign === 'lamps:out').map(([, t]) => t - .5)]
      assert.ok(near.some(t => Math.abs(t - after) < .32), `${name}: heard at ${after}, seen at ${near.map(t => t.toFixed(2)).join(', ') || 'no time'}`)
    }
    // And nothing that gives light comes back or goes out unheard.
    seen.forEach((all, k) => { for (const [what] of all) if (/^(gate:lit|light|lamps:out|unlit)$/.test(what)) assert.ok(noisesOf(scene.id, k).some(o => kind(o.sign) === what), `${scene.id} ${k}: ${what} without a sound`) })
  }
})
test('played through, every noise is heard once, on its picture and with its words, however fast it goes', () => {
  for (const scene of scenes) for (const locale of both) for (const [step, fast] of [[frame, false], [.1, false], [frame, true], [.1, true]] as const) {
    const { heard, stops } = played(scene, locale, { step, act: play => { play.fast = fast } }), want = scene.shots.flatMap((_, k) => noisesOf(scene.id, k).map(o => ({ ...o, k }))), slack = step * (fast ? FAST : 1) + 1e-6, course = courseOf(scene, locale), usual = courseOf(scene, 'zh')
    if (!fast) assert.equal(heard.length, want.length, `${scene.id} ${locale}: ${heard.length} of ${want.length}`); else assert.ok(heard.length >= want.length - 2 && heard.length <= want.length, `${scene.id} in the fast lane: ${heard.length} of ${want.length}`)
    assert.equal(stops, 0, 'it rings out')
    for (const o of heard) {
      const at = want.filter(w => w.k === o.shot && w.sign === o.sign).map(({ line, after = 0 }) => { const n = course.beats.findIndex(b => b.shot === o.shot && b.line === line), length = (c: typeof course) => c.beats[n].till - c.beats[n].from; return line === undefined ? course.shots[o.shot].at + after : course.beats[n].from + after * length(course) / length(usual) })
      assert.ok(at.some(t => o.t >= t - 1e-6 && o.t <= t + slack * 2), `${scene.id} ${locale} ${o.shot} ${o.sign}: ${o.t.toFixed(2)} instead of ${at.map(t => t.toFixed(2)).join()}`)
    }
  }
})
test('whoever taps ahead hears what he sees, and nothing of what he has passed', () => {
  // The flame needs its second, however early the words are called for.
  const scene = SCENES.get('end-human')!, early = played(scene, 'zh', { act: play => { const { beat } = play; if (beat?.shot === 3 && !play.spoken && play.time > beat.at + .05) play.next() } }), lamp = early.heard.find(o => o.sign === 'lamp:human')!
  assert.ok(Math.abs(lamp.t - courseOf(scene, 'zh').shots[3].at - 1.1 - .5) < .08, `${lamp.t}`)
  // All the way through, a tap every so often: never twice, never with somebody else's words.
  for (const scene of scenes) for (const every of [7, 25, 60, 100]) {
    const { heard } = played(scene, 'zh', { act: (play, n) => { if (n % every === every - 1) play.next() } })
    for (const o of heard) { const own = noisesOf(scene.id, o.shot).filter(w => w.sign === o.sign); assert.ok(own.some(({ line }) => line === undefined || line === o.line && o.spoken), `${scene.id} ${o.shot} ${o.sign}`); assert.ok(heard.filter(w => w.shot === o.shot && w.sign === o.sign).length <= own.length, `${scene.id} ${o.shot} ${o.sign} twice`) }
  }
  const hurried = played(SCENES.get('finale')!, 'zh', { act: (play, n) => { if (n % 7 === 6) play.next() } }); assert.ok(hurried.heard.filter(o => o.sign.startsWith('knock')).length >= 2, 'a knock that is the whole line comes with it at once')
})
test('held, skipped or begun again in the middle it is quiet', () => {
  const finale = SCENES.get('finale')!, { shots } = courseOf(finale, 'zh')
  // Skipped while the gate is catching.
  const skipped = played(finale, 'zh', { act: play => { if (play.time > shots[4].at + 1) play.skip() } })
  assert.equal(skipped.stops, 1); assert.equal(skipped.heard.at(-1)!.sign, 'gate:lit')
  // Held for a while: the players stop once, nothing is heard, and what had not come yet comes afterwards.
  let quiet = 0
  const held = played(finale, 'zh', { act: (play, n) => { const now = n > 200 && n < 400; if (now && play.paused) quiet++; play.paused = now } })
  assert.equal(quiet, 198); assert.equal(held.stops, 1); assert.equal(held.heard.length, played(finale).heard.length)
  // The language changes under a line that has knocked already.
  const swarm = SCENES.get('after-swarm')!; let said = false
  const twice = played(swarm, 'zh', { act: play => { if (!said && play.beat?.shot === 2 && play.time > play.beat.from + .8) { said = true; play.speak('en') } } })
  assert.equal(twice.heard.filter(o => o.sign === 'knock:queen').length, 1)
  // Somebody who comes back to a picture does not hear it from the start again.
  const play = new Play(finale, 'zh'), heard: string[] = []; play.time = shots[4].at + 1; play.k = play.course.beats.findIndex(b => b.shot === 4)
  const sound = new SceneSound(play, { play: sign => { heard.push(sign) }, dismiss: () => {} }); for (let n = 0; n < 60; n++) { play.tick(frame); sound.tick() }
  assert.equal(heard.length, 0)
})
test('a voice keeps quiet while its owner knocks, waits for him where he speaks as well, and needs no radio', () => {
  const scene = SCENES.get('open-swarm')!, play = new Play(scene, 'zh'), sound = new SceneSound(play), at = (shot: number, line: number) => { play.k = play.course.beats.findIndex(b => b.shot === shot && b.line === line); return sound.wait() }
  assert.ok(at(0, 0)! > .75, 'first the knock'); assert.equal(at(0, 1), 0); assert.equal(at(0, 2), null); assert.equal(at(1, -1), 0); assert.equal(at(3, 1), 0)
  play.skip(); assert.equal(sound.wait(), 0)
  let asked = 0; inScene(() => { asked++; return null }); speak('muhou', { first: true }); inScene(null); speak('muhou'); assert.equal(asked, 1)
})
test('it goes along with the scene, and stops when nobody turns the pages any more', t => {
  const frames = new Map<number, () => void>(), listeners = new Set<unknown>(); let next = 0
  const page: Record<string, unknown> = { requestAnimationFrame: (run: () => void) => { frames.set(++next, run); return next }, cancelAnimationFrame: (id: number) => { frames.delete(id) }, document: { hidden: false, addEventListener: (_: string, run: unknown) => { listeners.add(run) }, removeEventListener: (_: string, run: unknown) => { listeners.delete(run) } } }
  const old = Object.fromEntries(Object.keys(page).map(key => [key, (globalThis as never as Record<string, unknown>)[key]])); Object.assign(globalThis, page); t.after(() => { Object.assign(globalThis, old) })
  const turn = (play?: Play) => { play?.tick(frame); const all = [...frames.values()]; frames.clear(); for (const run of all) run() }
  const first = new Play(SCENES.get('prologue')!, 'zh'); accompany(first); accompany(first); assert.equal(frames.size, 1, 'the picture may come twice'); for (let n = 0; n < 60; n++) turn(first)
  assert.equal(frames.size, 1); first.skip(); turn(); assert.equal(frames.size, 0); assert.equal(listeners.size, 0)
  // One takes the place of another, and one is left in the middle.
  const second = new Play(SCENES.get('finale')!, 'zh'), third = new Play(SCENES.get('open-dark')!, 'zh'); accompany(second); accompany(third); assert.equal(frames.size, 1); assert.equal(listeners.size, 1)
  for (let n = 0; n < 30; n++) turn(third)
  third.paused = true; for (let n = 0; n < 500; n++) turn(third); assert.equal(frames.size, 1, 'held is not left')
  third.paused = false; for (let n = 0; n < 80; n++) turn(); assert.equal(frames.size, 0); assert.equal(listeners.size, 0)
})
