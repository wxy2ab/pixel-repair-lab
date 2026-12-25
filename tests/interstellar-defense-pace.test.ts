import assert from 'node:assert/strict'
import test from 'node:test'
import { LEAST, Pace } from '../src/web/minigames/interstellar-defense/scene/pace'

/** Shows pictures of one length for some seconds and counts the seconds until the first change. */
function show(pace: Pace, each: number, seconds: number) {
  let at: number | null = null
  for (let t = 0; t < seconds; t += each) if (pace.frame(each) && at === null) at = t + each
  return at
}

test('a machine without a graphics card gets the lightest picture after a few frames', () => {
  for (const each of [.25, .5, 1, 2, 4]) {
    const pace = new Pace(), at = show(pace, each, each * 30)
    assert.equal(pace.down, LEAST, `${each} s a picture`)
    assert.ok(at !== null && at <= 12, `${each} s a picture: changed after ${at} s`)
  }
})

test('a slow graphics card is relieved step by step, and only as far as it takes', () => {
  const pace = new Pace(), steps: number[] = []
  // Every step makes the picture a fifth quicker to draw.
  for (let t = 0; t < 60;) { const each = .036 * .8 ** pace.down; t += each; if (pace.frame(each)) steps.push(pace.down) }
  assert.deepEqual(steps, [1, 2].slice(0, steps.length)); assert.ok(pace.down >= 1 && pace.down < LEAST, `stopped at ${pace.down}`)
})

test('a quick machine keeps its sharpness through hiccups', () => {
  const pace = new Pace()
  for (let n = 0; n < 60; n++) { assert.equal(show(pace, 1 / 60, 1), null); assert.equal(pace.frame(n % 7 ? .15 : 1.5), false) }
  assert.equal(pace.down, 0)
})

test('a phone that saves power ends up sharp: thirty pictures a second is all it shows anyway', () => {
  const pace = new Pace()
  show(pace, 1 / 30, 40)
  assert.equal(pace.down, 0)
  show(pace, 1 / 30, 120); assert.equal(pace.down, 0)
  // When it really falls behind later on, it is relieved after all.
  show(pace, .06, 40); assert.equal(pace.down, LEAST)
})
