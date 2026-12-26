// The music of Kingdom Towers has to know where a battle stands, to change neither too early nor too often, and to go round without a seam.
import assert from 'node:assert/strict'
import { readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import { planner, seasoned } from '../scripts/hero-towers-planner'
import { projectDirectory } from '../src/projectDirectory'
import { endlessLevel } from '../src/web/minigames/hero-towers/endless'
import { Engine, STEP } from '../src/web/minigames/hero-towers/engine'
import { getLevel, LEVEL_COUNT } from '../src/web/minigames/hero-towers/levels'
import { QUESTS, questLevel } from '../src/web/minigames/hero-towers/quests'
import type { LevelDef } from '../src/web/minigames/hero-towers/types'
import { CALM, causeOf, type Change, Conductor, cueOf, type Field, HOLD, nextOf, type Piece, PIECES, themeOf } from '../src/web/minigames/kingdom-towers/score'

const folder = join(projectDirectory, 'games/kingdom-towers/music')
const tracks = JSON.parse(readFileSync(join(folder, 'tracks.json'), 'utf8')) as Record<Piece, { start: number; end: number; enter: number[] }>
/** A moment of a battle, without the battle. */
const at = (level: LevelDef, wave: number, more: Partial<Field> = {}): Field => ({ phase: 'play', level, wave, waveCount: level.endless ? Infinity : level.waves.length, bossOn: false, upcoming: index => ({ boss: level.waves[index ?? wave]?.boss }) as ReturnType<Engine['upcoming']>, ...more })

test('a whole battle is told by the music, from the first tower to the result', () => {
  const engine = new Engine(getLevel(4, 'easy'), 1, seasoned(4, 'easy')), bot = planner(engine), conductor = new Conductor(), told: { piece: Piece; t: number; wave: number; fetched: boolean }[] = []
  let clock = 0, next = 0, fetched: Piece | null = null
  const look = () => {
    const change = conductor.ask(cueOf(engine, conductor.now), clock, causeOf(engine))
    if (change) told.push({ piece: change.to, t: clock, wave: engine.wave, fetched: !told.length || fetched === change.to || change.to === 'plan' })
    fetched = nextOf(engine, conductor.now) ?? fetched
  }
  look()
  while (engine.time < 600 && engine.phase !== 'won' && engine.phase !== 'lost') {
    bot.think(STEP); engine.step(); engine.drainEvents(); clock += STEP
    if (clock >= next) { next = clock + .25; look() }
  }
  look()
  assert.equal(engine.phase, 'won')
  assert.deepEqual(told.map(x => x.piece), ['plan', 'early', 'boss', 'middle', 'last', 'plan'])
  assert.deepEqual(told.map(x => x.wave).slice(0, 3), [0, 1, 5]); assert.equal(told[4].wave, engine.waveCount)
  // Nobody has to wait for a piece, and none is cut off when it has only just begun.
  assert.deepEqual(told.filter(x => !x.fetched), [])
  for (let i = 2; i < told.length; i++) assert.ok(told[i].t - told[i - 1].t > HOLD, `${told[i - 1].piece} lasted ${told[i].t - told[i - 1].t} s`)
})

test('every level, quest and endless road has a piece for each of its parts, and the campaign grows darker', () => {
  const levels = [...Array.from({ length: LEVEL_COUNT }, (_, i) => getLevel(i + 1, 'normal')), ...QUESTS.map(q => questLevel(q)), endlessLevel({ seed: 5, biome: 'random', lanes: 'random' })]
  for (const level of levels) {
    const name = level.questId ?? (level.endless ? 'endless' : level.number)
    for (let wave = 1; wave <= (level.endless ? 60 : level.waves.length); wave++) assert.ok(PIECES.includes(themeOf(at(level, wave))), `${name}, wave ${wave}`)
    assert.equal(cueOf(at(level, 0, { phase: 'prep' }), 'title'), 'plan')
    if (!level.endless) assert.equal(cueOf(at(level, level.waves.length, { bossOn: true }), 'boss'), 'last', `${name}`)
  }
  assert.equal(themeOf(at(getLevel(1), 1)), 'early'); assert.equal(themeOf(at(getLevel(LEVEL_COUNT), 1)), 'middle')
  assert.ok(![1, 10, 20].some(n => getLevel(n).waves.some((_, i) => themeOf(at(getLevel(n), i + 1)) === 'siege')))
  assert.equal(new Set(Array.from({ length: 40 }, (_, i) => themeOf(at(levels.at(-1)!, i + 1)))).size, 4)
})

test('two bosses in a row share one piece', () => {
  const level = getLevel(47), first = level.waves.findIndex((w, i) => w.boss && level.waves[i + 1]?.boss) + 1; assert.ok(first > 0)
  assert.equal(cueOf(at(level, first), 'boss'), 'boss')
  assert.notEqual(cueOf(at(level, first + 1), 'boss'), 'boss')
  // Together they are one part of the battle.
  assert.equal(themeOf(at(level, first)), themeOf(at(level, first + 1)))
})

test('the conductor waits for peace after a boss, but not for a page or the last wave', () => {
  const conductor = new Conductor(), ask = (wish: Piece, t: number, cause?: Parameters<Conductor['ask']>[2]): Change | null => conductor.ask(wish, t, cause)
  assert.equal(ask('title', 0, 'page')?.to, 'title'); assert.equal(ask('title', 1, 'page'), null)
  assert.equal(ask('early', 10)?.to, 'early')
  const horn = ask('boss', 20)!; assert.ok(horn.out < horn.wait)
  // He falls at once, and another one follows: the piece goes on.
  assert.equal(ask('middle', 21), null); assert.equal(ask('boss', 22), null); assert.equal(ask('middle', 23), null)
  assert.equal(ask('middle', 23 + CALM), null, 'the piece has hardly begun')
  assert.equal(ask('middle', 20 + HOLD)?.to, 'middle')
  ask('boss', 60); assert.equal(ask('siege', 100), null); assert.equal(ask('siege', 100 + CALM - .1), null); assert.equal(ask('siege', 100 + CALM)?.to, 'siege')
  ask('boss', 120); assert.equal(ask('last', 121)?.to, 'last')
  ask('boss', 130); assert.equal(ask('plan', 131, 'page')?.to, 'plan')
  const won = (ask('last', 140), ask('plan', 200, 'won')!); assert.ok(won.wait > won.out)
})

test('every piece is there, goes round on whole samples, and still says that an AI has made it', () => {
  assert.deepEqual(Object.keys(tracks).sort(), [...PIECES].sort())
  const credits = readFileSync(join(folder, 'CREDITS.md'), 'utf8')
  for (const piece of PIECES) {
    const file = readFileSync(join(folder, `${piece}.ogg`)), { start, end, enter } = tracks[piece], page = file.lastIndexOf('OggS'), length = Number(file.readBigInt64LE(page + 6)) / 48000
    assert.ok(statSync(join(folder, `${piece}.ogg`)).size < 2.2e6, piece)
    // The file is coded at 48,000 samples a second and played at 32,000. The loop has to fit both, and to leave the player a little to look ahead.
    for (const t of [start, end]) assert.ok(Math.abs(t * 16000 - Math.round(t * 16000)) < 1e-6, `${piece} jumps between two samples`)
    assert.ok(start > .5 && end - start > 60 && end + .2 < length && length < end + 1, `${piece}: ${start} to ${end} of ${length}`)
    assert.ok(enter[0] === 0 && enter.every((t, i) => t < end - 20 && (!i || t > enter[i - 1] + 20)), piece)
    const head = file.subarray(0, 4096).toString('utf8'); assert.match(head, /AIGC=.*"ContentProducer":"Mureka"/); assert.match(head, /MUREKA_ID=\d+/)
    assert.ok(credits.includes(`\`${piece}.ogg\``) && credits.includes(head.match(/MUREKA_ID=(\d+)/)![1]), piece)
  }
})
