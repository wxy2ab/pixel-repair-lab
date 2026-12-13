import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import test from 'node:test'
import { harmonyControls, harmonyExample, runHarmony } from '../src/shared/workshops/harmony'
import type { Settings, WorkshopLevel } from '../src/shared/workshops/types'

const pickup = { length: 1, cadence: 0, lead1: 1, echo1: 7, chord1: 1 }

test('Street Band checks only the downbeat, including octave equivalents', () => {
  const tonic = runHarmony(pickup)
  assert.ok(tonic.passed)
  assert.ok(runHarmony({ ...pickup, lead1: 8, chord1: 4 }).passed)
  const missing = runHarmony({ ...pickup, chord1: 5 })
  assert.equal(missing.passed, false)
  assert.match(missing.feedback.en, /Bar 1 starts on C/)
  assert.match(missing.feedback.zh, /第 1 小节的重拍是 C/)
})

test('the sounding triads use major thirds and perfect fifths matching the printed tones', () => {
  for (const chord1 of [1, 4, 5]) {
    const { chord, melody } = runHarmony({ ...pickup, chord1 }).frames[0].bars[0]
    assert.deepEqual(chord.midi.map(pitch => pitch - chord.midi[0]), [0, 4, 7])
    const pitches = 'C D EF G A B'
    assert.equal(chord.midi.map(n => pitches[n % 12]).join(''), chord.notes)
    assert.equal(melody.map(n => pitches[n.midi % 12]).join(''), 'CB')
    assert.ok(Math.max(...chord.midi) < Math.min(...melody.map(note => note.midi)))
  }
})

test('a melody can fit all chords while missing the requested resolution', () => {
  const song = { ...pickup, length: 3, cadence: 3, lead2: 5, echo2: 7, chord2: 5, lead3: 8, echo3: 8, chord3: 1 }
  const near = runHarmony(song)
  assert.ok(near.frames.at(-1)!.bars.every(bar => bar.matches))
  assert.equal(near.passed, false)
  assert.match(near.feedback.en, /F → G → C/)
  assert.ok(runHarmony({ ...song, cadence: 2 }).passed)
  const resolved = runHarmony({ ...song, chord1: 4 })
  assert.ok(resolved.passed)
  assert.deepEqual(resolved.frames.map(frame => frame.checked), [0, 1, 2, 3, 3])
  assert.ok(resolved.frames.at(-1)!.finished)
  const code = harmonyExample(resolved.frames[0], 'en').code
  assert.match(code, /notes = "CGC"/)
  assert.match(code, /endswith\("FGC"\)/)
})

test('invalid scales, chords, missing bars and impossible cadence lengths are rejected', () => {
  const broken: Settings[] = [{ length: 0 }, { length: 5 }, { length: 2 }, { lead1: 9 }, { echo1: 2.5 }, { chord1: 3 },
    { cadence: 2 }, { cadence: 1 }, { chord2: 1 }]
  for (const patch of broken) assert.throws(() => runHarmony({ ...pickup, ...patch }))
  assert.throws(() => runHarmony({}))
})

test('all nine lessons form two topics and a concert with playable, uniquely graded arrangements', () => {
  const folder = new URL('../levels/', import.meta.url)
  const files = readdirSync(folder).filter(name => /^98\d\d-harmony-.*\.json$/.test(name)).sort()
  const lessons = files.map(file => JSON.parse(readFileSync(new URL(file, folder), 'utf8')))
  const phases = ['explain', 'demo', 'exercise', 'exercise']
  assert.deepEqual(lessons.map(item => item.stage), [...phases, ...phases, 'challenge'])
  assert.equal(lessons.at(-1).courseFinal, true)
  for (const lesson of lessons) {
    if (lesson.kind !== 'workshop') continue
    const { initial, controls, solution } = (lesson as WorkshopLevel).workshop
    for (const { key } of controls) assert.ok(harmonyControls.includes(key))
    const choices = controls.reduce((all, control) => all.flatMap(settings =>
      control.options.map(option => ({ ...settings, [control.key]: option.value }))), [initial])
    const winners = choices.filter(settings => runHarmony(settings).passed)
    assert.equal(runHarmony(initial).passed, false, lesson.id)
    if (solution) {
      assert.deepEqual(winners, [{ ...initial, ...solution }], lesson.id)
    } else assert.ok(winners.length && winners.length < choices.length)
  }
})
