// The stage of the long scenes: every voice, thing, place and act a scene may ask for is there, everybody does what he is told, nobody
// has to read faster than he can, and all scenes play from the first word to the last without a screen, with every speaker in the picture.
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import assert from 'node:assert/strict'
import { readdirSync, statSync } from 'node:fs'
import test from 'node:test'
import { SCENES } from '../src/web/minigames/interstellar-defense/story'
import type { Mood, Place, Prop, Scene, SceneId, Shot, Voice } from '../src/web/minigames/interstellar-defense/story/types'
import { doing, MOODS, type Doing } from '../src/web/minigames/interstellar-defense/theatre/body'
import { CAST, crew } from '../src/web/minigames/interstellar-defense/theatre/cast'
import { Direction, figureOf } from '../src/web/minigames/interstellar-defense/theatre/direct'
import { needsOf, placeOf } from '../src/web/minigames/interstellar-defense/theatre/places'
import { PROPS, propOf } from '../src/web/minigames/interstellar-defense/theatre/props'
import { fileOf, portraitOf } from '../src/web/minigames/interstellar-defense/theatre/portraits'
import { courseOf, FAST, LETTERS, Play, reading, SIGNS } from '../src/web/minigames/interstellar-defense/theatre/script'
import { Stage } from '../src/web/minigames/interstellar-defense/theatre/stage'
import { Body } from '../src/web/minigames/interstellar-defense/theatre/tailor'
import { shapeOf } from '../src/web/minigames/interstellar-defense/theatre/view'
import type { RaceId } from '../src/web/minigames/interstellar-defense/types'

type Act = NonNullable<Shot['acts']>[number]
type Does = Act['does']
// Whoever adds a word to `story/types.ts` cannot compile this before he has added it here as well.
const VOICES: Record<Voice, true> = { cendeng: true, xiaohui: true, xianzhao: true, lingqi: true, shanya: true, laoshan: true, muhou: true, recruit: true, tape: true, crew: true, narrator: true }
const THINGS: Record<Prop, true> = {
  logbook: true, desk: true, chair: true, stool: true, table: true, lamp: true, lampstand: true, lantern: true, candle: true, stove: true, kettle: true, cup: true, bowl: true, plate: true, bread: true, egg: true, eggs: true, cradle: true, iou: true, paper: true, ledger: true, manual: true, toolbox: true,
  wrench: true, console: true, recorder: true, tape: true, bell: true, clock: true, locker: true, coat: true, crate: true, barrel: true, ladder: true, stone: true, quartz: true, blanket: true, pillow: true, flower: true, banner: true, gate: true, shuttle: true, ship: true, window: true, door: true, seal: true,
}
const PLACES: Record<Place, true> = { gatehouse: true, nest: true, lanternhall: true, dock: true, mountain: true, stargate: true, table: true }
const DOES: Record<Does, true> = { walk: true, wave: true, sit: true, work: true, nod: true, leave: true, light: true, dim: true, drop: true, sleep: true, turn: true, enter: true }
const RACES: readonly RaceId[] = ['human', 'swarm', 'meteor', 'radiant', 'dark']
const keys = <K extends string>(all: Record<K, true>) => Object.keys(all) as K[]
const text = (zh: string, en = 'So be it.') => ({ zh, en })
const scenes = [...SCENES.values()]

/** A small scene of my own: whoever is needed, and what he is told in one picture after the other. */
const scene = (actors: Scene['actors'], shots: readonly Partial<Shot>[], place: Place = 'stargate'): Scene => ({ id: 'prologue', title: text('试'), brief: text('试'), place, actors, shots: shots.map(s => ({ at: [0, 0], far: 6, up: 1.8, from: 270, lines: [], ...s })) })
/** Plays it without any picture. `till` says how many seconds, `seen` looks at it after every step. */
function played(what: Scene, till = Infinity, seen?: (direction: Direction, now: number) => void): Direction {
  const play = new Play(what, 'zh'), direction = new Direction(what, placeOf(what.place, needsOf(what))); let shot = -1
  while (!play.over && play.time < till) {
    const { beat } = play
    while (beat && shot < beat.shot) { shot++; const { at, till: end } = play.course.shots[shot]; direction.begin(shot, end - at) }
    direction.tick(.05, play.spoken ? beat : null); play.tick(.05); seen?.(direction, play.time)
  }
  return direction
}

test('every voice has a figure that can stand, walk, sit, work, talk, wave, nod, read, hold something and sleep, in every mood', () => {
  const ways: Partial<Doing>[] = [{}, { walk: 1, gait: .3 }, { sit: 1, seat: .45 }, { work: 1, worked: 1.2, high: .8 }, { talk: 1, mouth: .8 }, { wave: 1, waved: .4 }, { nod: 1, nodded: .3 }, { read: 1 }, { hold: 1 }, { reach: 1, high: 1.5 }, { start: 1 }, { blink: 1, pitch: -.5 }, ...MOODS.map((_, k) => ({ mood: MOODS.map((_, j) => j === k ? 1 : 0), talk: .5 }))]
  for (const voice of keys(VOICES)) {
    const figures = voice === 'narrator' ? [] : voice === 'crew' ? RACES.map((race, k) => crew(k + 1, race)) : [figureOf({ figure: voice }, 1)]
    for (const [n, figure] of figures.entries()) {
      assert.ok(figure, `${voice} has no figure`)
      const name = `${voice}.${n}`, shape = shapeOf(`test.${name}`, figure), poses = ways.map(way => { const body = new Body(figure.bones); figure.pose({ ...doing(1), ...way }, body); return [...body.p, ...body.q] })
      assert.ok(shape.position.length > 1500 && shape.position.every(Number.isFinite), `${name} is more than a box`)
      poses.forEach((pose, k) => assert.ok(pose.every(Number.isFinite), `${name} falls apart when he does ${JSON.stringify(ways[k])}`))
      if (voice !== 'tape') { assert.ok(figure.alive && figure.eyes > 0, `${name} has eyes`); for (const k of voice === 'laoshan' ? [6] : [1, 6]) assert.ok(poses[k].some((v, j) => Math.abs(v - poses[0][j]) > .02), `${name} does not move for ${JSON.stringify(ways[k])}`) }
    }
  }
  assert.deepEqual(Object.keys(CAST).sort(), keys(VOICES).filter(v => v !== 'narrator' && v !== 'tape').sort())
})

test('every thing a scene may ask for can be built, and small things know how to lie on a table', () => {
  assert.deepEqual([...PROPS].sort(), keys(THINGS).sort())
  for (const id of keys(THINGS)) for (const race of id === 'banner' || id === 'seal' ? RACES : ['human' as const]) {
    const figure = propOf(id, race, 2)
    assert.ok(figure, id)
    const shape = shapeOf(`test.${id}.${race}`, figure), body = new Body(figure.bones); figure.pose(doing(2), body)
    assert.ok(shape.position.length > 30 && shape.position.every(Number.isFinite) && [...body.p, ...body.q].every(Number.isFinite), id)
  }
  const { by } = played(scene([{ id: 'desk', figure: 'desk', at: [1, 1], turn: 180 }, { id: 'cup', figure: 'cup', at: [1.1, 1] }, { id: 'far', figure: 'cup', at: [5, -3] }], [{}]), .2), desk = by.get('desk')!, cup = by.get('cup')!
  assert.ok(Math.abs(cup.high - desk.figure.top![0]) < .02 && by.get('far')!.high < .05, `the cup stands at ${cup.high}`)
})

test('every place is there, with ground, walls and light, and brings no furniture that a scene talks about', () => {
  for (const place of keys(PLACES)) {
    const site = placeOf(place, needsOf(scene([], [{}], place)))
    assert.ok(site.sets.length && site.hours.length, place)
    for (const { name, shape } of site.sets) assert.ok(shape.position.length > 300 && shape.position.every(Number.isFinite), `${place}: ${name}`)
    assert.ok(Number.isFinite(site.ground(0, 0)), place)
  }
})

test('acts: whoever is told to do something has done it at the end of the picture', () => {
  const people: Scene['actors'] = [{ id: 'a', figure: 'cendeng', at: [0, 0] }, { id: 'b', figure: 'recruit', at: [2, 0], off: true }, { id: 'chair', figure: 'chair', at: [-2, 0], turn: 270 }, { id: 'desk', figure: 'desk', at: [4, -2], turn: 180 }, { id: 'lamp', figure: 'lampstand', at: [0, 3], dark: true }, { id: 'gate', figure: 'gate', at: [0, 5] }, { id: 'cup', figure: 'cup', at: [4, -2] }]
  const after = (acts: Act[], look: (d: Direction) => boolean, what: string, seconds = 7) => { let once = false; const d = played(scene(people, [{}, { seconds, acts }]), Infinity, q => { once ||= look(q) }); assert.ok(once, what); return d }, who = (d: Direction, id: string) => d.by.get(id)!
  const tried: Record<Does, () => unknown> = {
    walk: () => { const { x, y } = who(after([{ who: 'a', does: 'walk', to: [3, 1.5] }], d => who(d, 'a').d.walk > .9, 'walks'), 'a'); assert.ok(Math.hypot(x - 3, y - 1.5) < .05, `arrives at ${x}, ${y}`) },
    enter: () => assert.ok(who(after([{ who: 'b', does: 'enter' }], d => who(d, 'b').here, 'is there'), 'b').here),
    leave: () => assert.ok(!who(after([{ who: 'a', does: 'leave', to: [1, -2] }], () => true, ''), 'a').here, 'has gone'),
    sit: () => { const a = who(after([{ who: 'a', does: 'walk', to: [-2, 0] }, { who: 'a', does: 'sit' }], () => true, ''), 'a'); assert.ok(a.d.sit > .99 && a.seat?.id === 'chair', 'sits on the chair') },
    work: () => after([{ who: 'a', does: 'walk', to: [4, -1.3] }, { who: 'a', does: 'work' }], d => who(d, 'a').d.work > .8 && who(d, 'a').job?.id === 'desk', 'works at the desk'),
    wave: () => after([{ who: 'a', does: 'wave' }], d => who(d, 'a').d.wave > .9, 'waves'),
    nod: () => after([{ who: 'a', does: 'nod' }], d => who(d, 'a').d.nod > .9, 'nods'),
    turn: () => { const d = after([{ who: 'a', does: 'turn', turn: 0 }, { who: 'lamp', does: 'turn', turn: 90 }], () => true, ''); assert.ok(Math.abs(Math.sin(who(d, 'a').turn)) < .05 && Math.abs(Math.abs(who(d, 'lamp').swing) - Math.PI) < .02, 'he looks to the right, and the lamp shines out through the gate') },
    light: () => { const d = after([{ who: 'a', does: 'light', to: [0, 3] }], d => who(d, 'a').d.reach > .9, 'reaches for it'); assert.ok(who(d, 'lamp').lit > .9, 'burns') },
    dim: () => assert.ok(who(after([{ who: 'gate', does: 'dim' }], () => true, ''), 'gate').lit < .02, 'has gone out'),
    drop: () => after([{ who: 'cup', does: 'drop' }], d => who(d, 'cup').falls, 'falls'),
    sleep: () => after([{ who: 'a', does: 'sleep' }], d => who(d, 'a').asleep, 'sleeps'),
  }
  for (const does of keys(DOES)) tried[does]()
})

test('whoever is told to sleep has shut eyes and a lowered head until something else is to be done, or he says something himself', () => {
  const two: Scene['actors'] = [{ id: 'a', figure: 'xiaohui', at: [0, 0] }, { id: 'b', figure: 'cendeng', at: [1.2, 0] }], sleep: Act = { who: 'a', does: 'sleep' }, line = (who: Voice, zh: string) => ({ who, say: text(zh) })
  const goes = (...shots: Partial<Shot>[]) => { const a = played(scene(two, [{ cut: true, acts: [sleep], seconds: 4 }, ...shots])).by.get('a')!; return { asleep: a.asleep, shut: a.d.blink > .95 && a.d.pitch < -.4 } }
  assert.deepEqual(goes(), { asleep: true, shut: true })
  assert.deepEqual(goes({ lines: [line('cendeng', '它睡着了。你看，它的脚还在敲。')] }), { asleep: true, shut: true }, 'nobody else wakes him by talking')
  assert.deepEqual(goes({ lines: [line('xiaohui', '呼……')] }), { asleep: true, shut: true }, 'a snore is no reason to wake up')
  assert.deepEqual(goes({ lines: [line('xiaohui', '我没睡！我就是闭着眼睛数。')] }), { asleep: false, shut: false })
  assert.deepEqual(goes({ acts: [{ who: 'a', does: 'nod' }], seconds: 4 }), { asleep: false, shut: false })
  assert.equal(played(scene(two, [{ acts: [{ who: 'b', does: 'dim' }, sleep] }, { cut: true, seconds: 3 }])).by.get('a')!.asleep, true, 'also when the picture cuts before he has fallen asleep')
})

test('a clock under the open sky hangs on its post, where the camera looks for it, and stands still until it is told to work', () => {
  const one = scene([{ id: 'clock', figure: 'clock', at: [2.75, 4.5] }], [{}, { seconds: 5, acts: [{ who: 'clock', does: 'work' }] }]), at = (till: number) => { const { by } = played(one, till), clock = by.get('clock')!, body = new Body(clock.figure.bones); clock.figure.pose(clock.d, body); return { clock, hands: [...body.q] } }
  const still = at(1), later = at(2.8), end = at(99)
  assert.ok(Math.abs(still.clock.eyes - 2.05) < 1e-6, `the dial is at ${still.clock.eyes}`)
  assert.deepEqual(still.hands, later.hands); assert.notDeepEqual(later.hands, end.hands)
})

test('things in a hand go where he goes, and are put down where the scene wants them', () => {
  const hall = scene([{ id: 'a', figure: 'cendeng', at: [-3, 0] }, { id: 'cup', figure: 'cup', at: [0, 0], held: 'a' }, { id: 'desk', figure: 'desk', at: [2, 0], turn: 180 }], [{ seconds: 5, acts: [{ who: 'a', does: 'walk', to: [2, 1] }] }, { seconds: 4, acts: [{ who: 'cup', does: 'enter', to: [2, .1] }] }])
  assert.equal(played(hall, 4).by.get('cup')!.hand?.id, 'a')
  const { by } = played(hall), cup = by.get('cup')!
  assert.ok(!cup.hand && cup.high > .6 && Math.hypot(cup.x - 2, cup.y - .1) < .4, `${cup.x}, ${cup.y}, ${cup.high}`)
  // Somebody who comes in only after a cut or two still has in his hand what the scene has given him. What he takes away with him is gone.
  const guest = scene([{ id: 'a', figure: 'cendeng', at: [-3, 0], off: true }, { id: 'candle', figure: 'candle', at: [0, 0], held: 'a' }], [{ seconds: 2 }, { cut: true, seconds: 2 }, { cut: true, seconds: 4, acts: [{ who: 'a', does: 'enter' }, { who: 'a', does: 'walk', to: [0, 0] }] }, { cut: true, seconds: 3 }, { seconds: 4, acts: [{ who: 'a', does: 'leave', to: [3, 0] }] }, { cut: true, seconds: 2 }])
  assert.ok(!played(guest, 3).by.get('candle')!.here)
  for (const till of [7, 10]) { const { by } = played(guest, till), candle = by.get('candle')!; assert.ok(candle.here && candle.hand?.id === 'a', `${till} s: ${candle.here}, ${candle.hand?.id}`) }
  assert.ok(!played(guest).by.get('candle')!.here)
})

test('nobody has to read faster than he can, and he can go on, hurry, wait or leave', () => {
  assert.equal(SIGNS, 7); assert.equal(LETTERS, 16)
  for (const what of scenes) for (const locale of ['zh', 'en'] as const) {
    const course = courseOf(what, locale), name = `${what.id} ${locale}`
    for (const { words, from, till } of course.beats) if (words) assert.ok(till - from >= Math.max(1.7, reading(words.say[locale])) - 1e-6, `${name}: ${words.say[locale]}`)
    assert.ok(course.seconds > 35 && course.seconds < 125, `${name} takes ${course.seconds.toFixed(0)} s`)
    assert.equal(course.shots.length, what.shots.length)
  }
  const play = new Play(scenes[0], 'zh'), first = play.course.beats[0]
  play.tick(.1); const before = play.time; play.fast = true; play.tick(.1); assert.ok(Math.abs(play.time - before - .1 * FAST) < 1e-9); play.fast = false
  play.paused = true; assert.equal(play.tick(1), 0); play.paused = false
  play.next(); if (first.words && before + .1 * FAST < first.from) play.next(); assert.equal(play.k, 1)
  play.skip(); assert.ok(play.over && play.done === 1); play.next(); assert.ok(play.over)
})

test('all scenes play from the first word to the last on every kind of screen, and whoever speaks is in the picture, not behind the words, and near enough on a phone', () => {
  const quiet = console.log, faults: string[] = [], glows = new Set<string>(); let caught = 0, turned = 0; console.log = () => {}
  try {
    for (const [n, what] of scenes.entries()) for (const [k, [size, width, height, foot]] of ([['wide', 1280, 720, .26], ['upright', 390, 844, .27], ['flat', 844, 390, .22]] as const).entries()) {
      // Every scene on a wide screen, and on one of the other two.
      if (k && k !== 1 + n % 2) continue
      const engine = new NullEngine({ renderWidth: width, renderHeight: height, textureSize: 64, deterministicLockstep: false, lockstepMaxSteps: 4 }), play = new Play(what, n % 2 ? 'en' : 'zh'), stage = new Stage(engine, play, { quality: 0, calm: k === 2 })
      stage.foot = foot; stage.resize(width, height, 1)
      const lamps = stage.direction.roles.filter(r => r.actor.figure === 'lampstand').map(lamp => ({ lamp, was: lamp.goal, at: Infinity }))
      let beat = play.beat, half = false, shook = 0
      for (let steps = 0; !play.over && steps < 4000; steps++) {
        const gone = play.tick(.08); stage.tick(gone, gone)
        if (steps % 40 === 0) { stage.draw(); const [, , , wide, , , , apart] = stage.view.lights.carried; if (wide) glows.add(apart ? 'a thing in a hand' : 'the hand lamp') }
        // Each of the five lamps is what a whole campaign was about: it is seen when it catches.
        for (const q of lamps) {
          if (q.lamp.here && q.lamp.goal > q.was) q.at = play.time + .3
          q.was = q.lamp.goal
          if (play.time >= q.at) { q.at = Infinity; const [u, v, ahead] = stage.faceAt(q.lamp); caught++; if (ahead < .3 || Math.abs(u) > .97 || v > .97) faults.push(`${what.id}, picture ${(play.beat?.shot ?? 0) + 1}, ${size}: nobody sees ${q.lamp.id} catch, it is at ${u.toFixed(2)}, ${v.toFixed(2)}`) }
        }
        // And when the mountain turns round one sees it, not only whoever speaks at its foot.
        const before = shook; if (stage.direction.quake > .9) shook += gone
        if (before <= .8 && shook > .8) { const [u, v] = stage.faceAt(stage.direction.voice('laoshan')!); turned++; if (Math.abs(u) > .9 || v > .97) faults.push(`${what.id}, picture ${(play.beat?.shot ?? 0) + 1}, ${size}: the mountain turns at ${u.toFixed(2)}, ${v.toFixed(2)}`) }
        if (play.beat !== beat) { beat = play.beat; half = false }
        const who = beat?.words && !half && play.time > beat.from + (beat.till - beat.from) * .4 ? stage.direction.voice(beat.words.who) : null
        if (!who) continue
        half = true
        // Some are only heard: from outside, or over the radio.
        if (!who.here) continue
        const [u, v, ahead, metre] = stage.faceAt(who), { figure: { eyes }, size: tall } = who
        // A face is about 21 cm wide. On a phone it has at least 22 dots, or one cannot see who speaks.
        if (k && eyes > 1 && eyes < 2.3 && metre * .21 * tall * width < 22) faults.push(`${what.id}, picture ${beat!.shot + 1}, ${size}: the face of ${who.id} is ${(metre * .21 * tall * width).toFixed(0)} dots wide`)
        if (ahead < .3 || Math.abs(u) > 1 || v > 1 || v < -1 + 2 * foot * .92 + .03) faults.push(`${what.id}, picture ${beat!.shot + 1}, ${size}: ${who.id} at ${u.toFixed(2)}, ${v.toFixed(2)}`)
      }
      assert.ok(play.over, what.id); stage.draw(); stage.dispose(); assert.equal(engine.scenes.length, 0, `${what.id} leaves something behind`); engine.dispose()
    }
  } finally { console.log = quiet }
  assert.ok(!faults.length, `nobody sees who speaks, or what happens (${faults.length}):\n  ${faults.join('\n  ')}`)
  assert.equal(caught, 10, 'five lamps catch, on two screens each'); assert.equal(turned, 2, 'the mountain turns once, on two screens')
  assert.deepEqual([...glows].sort(), ['a thing in a hand', 'the hand lamp'], 'the halo of whatever is carried also falls on the coat in front of it')
})

test('the camera does not wait for somebody who is gone when the picture cuts', () => {
  const look = (...more: Scene['actors'][number][]) => {
    const what = scene([{ id: 'a', figure: 'cendeng', at: [0, 0] }, ...more], [{ cut: true, seconds: 2 }, { cut: true, seconds: 3, acts: [{ who: 'a', does: 'nod' }, ...more.map(({ id }): Act => ({ who: id, does: 'leave' }))] }])
    const engine = new NullEngine({ renderWidth: 1280, renderHeight: 720, textureSize: 64, deterministicLockstep: false, lockstepMaxSteps: 4 }), play = new Play(what, 'zh'), stage = new Stage(engine, play, { quality: 0, calm: true })
    stage.resize(1280, 720, 1); while (play.time < 3.5) { const gone = play.tick(.1); stage.tick(gone, gone) }
    const at = stage.faceAt(stage.direction.by.get('a')!).map(v => v.toFixed(3)).join(' '); stage.dispose(); engine.dispose(); return at
  }
  assert.equal(look({ id: 'b', figure: 'xianzhao', at: [2.2, 1] }), look())
})

test('with little motion the camera holds still while the mountain turns, and the egg does not come rolling', () => {
  const watch = (id: SceneId, calm: boolean, till: number, each: (stage: Stage) => void) => {
    const engine = new NullEngine({ renderWidth: 1280, renderHeight: 720, textureSize: 64, deterministicLockstep: false, lockstepMaxSteps: 4 }), play = new Play(SCENES.get(id)!, 'zh'), stage = new Stage(engine, play, { quality: 0, calm })
    stage.resize(1280, 720, 1); while (!play.over && play.time < till) { const gone = play.tick(.05); stage.tick(gone, gone); each(stage) } stage.dispose(); engine.dispose()
  }
  const views = (calm: boolean) => {
    const seen = new Set<string>(); let frames = 0
    watch('open-meteor', calm, 40, stage => { if (stage.direction.quake < .2) return; stage.draw(); frames++; const { position, target } = stage.view.camera; seen.add([...position.asArray(), ...target.asArray()].map(v => v.toFixed(4)).join(' ')) })
    assert.ok(frames > 20, 'the mountain takes its time'); return [seen.size, frames]
  }
  const [shaken, frames] = views(false), [still] = views(true); assert.equal(shaken, frames, 'the ground trembles'); assert.ok(still <= 2, `with little motion it does not, but there are ${still} pictures`)
  const { shots } = courseOf(SCENES.get('end-radiant')!, 'zh'), roll = (calm: boolean) => { let turns = 0, before = 0, astray = 0, there = 0; watch('end-radiant', calm, shots[1].till - .2, ({ direction }) => { const { d, x, y, here } = direction.by.get('egg')!; turns += Math.abs(d.gait - before); before = d.gait; if (here) { there++; astray = Math.max(astray, Math.hypot(x + .3, y - .5)) } }); return { turns, astray, there } }
  const rolls = roll(false), stands = roll(true); assert.ok(rolls.turns > 3 && rolls.astray > 2, 'it comes rolling from the side'); assert.equal(stands.turns, 0); assert.ok(stands.there > 90 && stands.astray < .15, 'it is where it was going to all the time')
})

test('there is a small portrait of every voice in every mood, and none that nobody needs', () => {
  const folder = new URL('../src/web/minigames/interstellar-defense/theatre/faces/', import.meta.url), files = readdirSync(folder).sort(), wanted = new Set(keys(VOICES).flatMap(voice => MOODS.flatMap(mood => (voice === 'crew' ? RACES : [undefined]).map(race => fileOf(voice, mood, race) + '.webp'))))
  assert.deepEqual(files, [...wanted].sort()); assert.equal(fileOf('crew', 'glad'), 'crew-human-glad')
  for (const file of files) { const { size } = statSync(new URL(file, folder)); assert.ok(size > 1500 && size < 14e3, `${file} has ${size} bytes`) }
  assert.equal(portraitOf('cendeng', 'warm'), '', 'outside of a browser build there is no address')
})

test('moods are the six of the story', () => { const all: Record<Mood, true> = { calm: true, warm: true, worried: true, amused: true, grave: true, glad: true }; assert.deepEqual([...MOODS].sort(), keys(all).sort()) })
