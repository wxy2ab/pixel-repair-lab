import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import test, { type TestContext } from 'node:test'
import { fileURLToPath } from 'node:url'
import { Battle } from '../src/web/minigames/interstellar-defense/engine'
import { knit, Music, tensionOf, type Host } from '../src/web/minigames/interstellar-defense/music'
import { beatsOf, chordsOf, lengthOf, pitch, read, SCORE, start, type Part, type Piece, type PieceId } from '../src/web/minigames/interstellar-defense/score/score'
import { BOOK, dismiss, note, play, SIGNS, speak, type SignId } from '../src/web/minigames/interstellar-defense/signs'
import { Soundscape } from '../src/web/minigames/interstellar-defense/sound'
import { signsOf, TaskSound } from '../src/web/minigames/interstellar-defense/tasksound'

const FOLDER = fileURLToPath(new URL('../src/web/minigames/interstellar-defense/score/', import.meta.url)), LIST = readFileSync(FOLDER + 'files.ts', 'utf8')
const PIECES = Object.entries(SCORE) as [PieceId, Piece][], LOOPS = PIECES.filter(([, piece]) => !piece.once), layersOf = (piece: Piece) => [...new Set(piece.parts.map(part => part.layer))].sort()
const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'], keyOf = (name: string) => pitch(name + '4') % 12

// ---- the score --------------------------------------------------------------------------------------
test('every bar of every part adds up, and every note lies in its key or is a stranger on purpose', () => {
  for (const [id, piece] of PIECES) {
    const own = new Set(piece.notes.split(' ').map(keyOf)), guests = new Map(Object.entries(piece.strange ?? {}).map(([name, bars]) => [keyOf(name), bars]))
    const fits = (n: number, bar: number, who: string) => assert.ok(own.has(n % 12) || guests.get(n % 12)?.includes(bar), `${id}, ${who}, bar ${bar}: ${NAMES[n % 12]}`)
    assert.ok(own.has(keyOf(piece.home)), id)
    piece.chords.forEach((_, k) => {
      const chords = chordsOf(piece, k + 1)
      assert.ok(Math.abs(chords.reduce((sum, chord) => sum + chord.s, 0) - beatsOf(piece, k + 1)) < .001, `${id}, chords of bar ${k + 1}`)
      for (const { notes } of chords) for (const name of notes) fits(pitch(name), k + 1, 'chord')
    })
    for (const part of piece.parts) {
      const all = read(piece, part), end = start(piece, piece.chords.length + 1)
      assert.ok(all.length > 0, `${id}, ${part.on}`)
      for (const o of all) { assert.ok(o.at >= 0 && o.at < end && o.s > 0 && o.v > 0 && o.v <= 1 && o.note >= 24 && o.note <= 108, `${id}, ${part.on}, bar ${o.bar}`); if (part.on !== 'tick' && part.on !== 'sand') fits(o.note, o.bar, part.on) }
    }
  }
})
test('a bar that does not add up and a sign nobody knows are found', () => {
  const piece: Piece = { ...SCORE.scene, parts: [] }, part = (text: string): Part => ({ on: 'bell', layer: 0, level: -20, play: { 1: text } })
  assert.equal(read(piece, part('A4:2 - D5')).length, 2)
  assert.throws(() => read(piece, part('A4:2 D5')), /3 beats instead of 4/); assert.throws(() => read(piece, part('H4:4')), /cannot read H4/); assert.throws(() => pitch('X'), /Not a note/)
})
test('all pieces are made of the same seven notes, so one can fade into any other', () => {
  const keys = PIECES.map(([, piece]) => piece.notes.split(' ').map(keyOf).sort((a, b) => a - b).join())
  assert.equal(new Set(keys).size, 1); assert.equal(keys[0].split(',').length, 7)
  // The signs only take five of them.
  for (let step = -10; step <= 13; step++) assert.ok(keys[0].split(',').map(Number).includes(Math.round(69 + 12 * Math.log2(note(step) / 440)) % 12), String(step))
})
test('five peoples, a title page, a finale, a scene and two endings, each as long as it should be', () => {
  assert.deepEqual(PIECES.map(([id]) => id).sort(), ['dark', 'finale', 'front', 'human', 'lost', 'meteor', 'radiant', 'scene', 'swarm', 'won'])
  assert.ok(lengthOf(SCORE.front) >= 60 && lengthOf(SCORE.front) <= 90)
  for (const [id, piece] of LOOPS) { assert.ok(lengthOf(piece) >= 60 && lengthOf(piece) <= 100, id); assert.deepEqual(layersOf(piece), id === 'scene' ? [0] : [0, 1], id) }
  for (const id of ['won', 'lost'] as const) assert.ok(SCORE[id].once && lengthOf(SCORE[id]) + SCORE[id].once! < 10, id)
  // Different metres and tempos: nobody plays the tune of the others over again.
  assert.equal(new Set((['human', 'swarm', 'radiant', 'dark', 'meteor'] as const).map(id => `${SCORE[id].bpm}/${JSON.stringify(SCORE[id].beats)}/${SCORE[id].home}`)).size, 5)
})

// ---- the files --------------------------------------------------------------------------------------
/** Seconds in an Ogg Opus file: what its last page counts to, without the run-up of the coder. */
function secondsOf(file: Buffer) {
  let at = 0, last = 0n, pages = 0
  while (at < file.length) {
    assert.equal(file.toString('latin1', at, at + 4), 'OggS')
    const segments = file[at + 26]; let size = 27 + segments
    for (let k = 0; k < segments; k++) size += file[at + 27 + k]
    last = file.readBigInt64LE(at + 6); at += size; pages++
  }
  const head = file.indexOf('OpusHead')
  assert.ok(head > 0 && head < 64 && pages > 3)
  return (Number(last) - file.readUInt16LE(head + 10)) / 48000
}
test('the files are there, belong to the score, match layer by layer, and fit into the budget', () => {
  const lead = Number(/LEAD = ([\d.]+)/.exec(LIST)![1]), found = readdirSync(FOLDER).filter(name => name.endsWith('.ogg')).sort(), wanted = PIECES.flatMap(([id, piece]) => layersOf(piece).map(layer => `${id}-${layer}.ogg`)).sort()
  assert.deepEqual(found, wanted)
  let all = 0
  for (const [id, piece] of PIECES) {
    const seconds = lengthOf(piece) + (piece.once ?? 0), entry = new RegExp(`^  ${id}: \\{ seconds: ([\\d.]+), beat: ([\\d.]+), (once: true, )?layers: \\[([^\\]]*)\\]`, 'm').exec(LIST)
    assert.ok(entry, id)
    assert.ok(Math.abs(Number(entry[1]) - seconds) < 1e-6 && Math.abs(Number(entry[2]) - 60 / piece.bpm) < 1e-6 && !!entry[3] === !!piece.once, `${id}: play the score again`)
    assert.equal(entry[4].split(', ').length, layersOf(piece).length)
    for (const layer of layersOf(piece)) {
      const name = `${id}-${layer}.ogg`, file = readFileSync(FOLDER + name), long = secondsOf(file)
      assert.ok(LIST.includes(`'./${name}?url'`), name)
      // To the sample, or the layers of a loop drift apart.
      assert.ok(Math.abs(long - seconds - (piece.once ? 0 : 2 * lead)) < 2 / 48000, `${name}: ${long} s`)
      all += file.length
    }
  }
  assert.ok(all < 5e6, `${all} bytes`)
})
test('the ends of a loop are tied together: its last sample is the one before its first', () => {
  const x = Float32Array.from({ length: 200 }, (_, i) => Math.sin(i / 7) + (i > 140 ? .2 : 0)), y = x.slice()
  knit(y, 20, 180, 10)
  assert.ok(Math.abs(y[179] - x[19]) < 1e-6); assert.deepEqual([...y.slice(0, 170)], [...x.slice(0, 170)]); assert.equal(y[180], x[180])
})

// ---- playing ----------------------------------------------------------------------------------------
interface Source { buffer: unknown; loop: boolean; loopStart: number; loopEnd: number; when: number; offset: number; until: number; onended: (() => void) | null; gone: boolean }
/** A sound card with a clock that goes on when it is told to. */
function card() {
  const sources: Source[] = [], nodes = { on: 0, off: 0 }
  const param = () => ({ value: 1, target: 1, setValueAtTime(v: number) { this.target = v }, setTargetAtTime(v: number) { assert.ok(Number.isFinite(v)); this.target = v }, cancelScheduledValues() {} })
  const node = (more: object = {}) => ({ connect(to: unknown) { nodes.on++; return to }, disconnect() { nodes.off++ }, ...more })
  const audio = {
    currentTime: 0, state: 'running', destination: node(), createGain: () => node({ gain: param() }),
    createBufferSource: () => { const it = node({ buffer: null, loop: false, loopStart: 0, loopEnd: 0, when: -1, offset: 0, until: Infinity, onended: null, gone: false, start(when: number, offset: number) { it.when = when; it.offset = offset; sources.push(it) }, stop(when: number) { it.until = when } }) as unknown as Source & { start: unknown }; return it },
  }
  return { audio, sources, playing: () => sources.filter(o => audio.currentTime >= o.when && audio.currentTime < o.until && (o.loop || audio.currentTime < o.when + 9.6)) }
}
/** Whatever a test finds, the music is let go afterwards, or its clock would keep the process waiting for ever. */
function studio(t: TestContext) {
  const { audio, sources, playing } = card(), fetched: string[] = []
  let on = false, update = () => {}, broken = false, watching = false
  const FILES = Object.fromEntries(PIECES.map(([id, piece]) => [id, { seconds: lengthOf(piece) + (piece.once ?? 0), beat: 60 / piece.bpm, ...piece.once && { once: true as const }, layers: layersOf(piece).map(layer => `${id}-${layer}`) }])) as never
  const host: Host = {
    ask: () => on ? { audio: audio as never, output: null as never } : null, watch: next => { update = next; watching = true; return () => { watching = false } },
    files: async () => ({ FILES, LEAD: .25 }),
    decode: async url => { fetched.push(url); if (broken) throw new Error('no such file'); const data = new Float32Array(11000); return { numberOfChannels: 1, sampleRate: 100, getChannelData: () => data } as unknown as AudioBuffer },
  }
  const music = new Music(host), rest = async () => { for (let i = 0; i < 12; i++) await null }, settle = async () => { await rest(); update(); await rest() }
  t.after(() => { music.close() })
  return { music, audio, sources, playing, fetched, settle, watching: () => watching, break: (value: boolean) => { broken = value }, async turn(value: boolean) { on = value; update(); await settle() }, async pass(seconds: number) { for (let t = 0; t < seconds; t += .25) { audio.currentTime += .25; update(); await rest() } await settle() } }
}
const ids = (list: Source[]) => list.length

test('nothing is fetched before somebody has touched the page; then both layers start in the same moment', async t => {
  const { music, sources, fetched, settle, turn } = studio(t)
  music.play('front'); await settle()
  assert.equal(fetched.length, 0); assert.equal(sources.length, 0)
  await turn(true)
  assert.deepEqual(fetched, ['front-0', 'front-1']); assert.equal(sources.length, 2)
  for (const { when, offset, loop, loopStart, loopEnd } of sources) assert.deepEqual([when, offset, loop, loopStart, loopEnd], [sources[0].when, .25, true, .25, 80.25])
  music.play('front'); await settle()
  assert.equal(sources.length, 2, 'the same piece just goes on')
})
test('the next piece takes over on a beat of the old one, and the old one is let go', async t => {
  const { music, sources, playing, turn, pass } = studio(t)
  await turn(true); music.play('human'); await pass(5.1)
  music.play('dark', 2); await pass(1)
  assert.equal(sources.length, 4)
  const beats = (sources[2].when - sources[0].when) / .5
  assert.ok(Math.abs(beats - Math.round(beats)) < 1e-6, `${beats} beats`); assert.ok(sources[0].until > sources[2].when && sources[0].until < sources[2].when + 4)
  await pass(5); assert.equal(ids(playing()), 2); assert.equal(music.theme, 'dark')
  music.play(null); await pass(5); assert.equal(ids(playing()), 0)
})
test('hidden or muted it rests, and goes on where it was', async t => {
  const { music, sources, playing, turn, pass } = studio(t)
  await turn(true); music.play('radiant'); await pass(10); await turn(false); await pass(2)
  assert.equal(ids(playing()), 0)
  await turn(true); await pass(1)
  assert.equal(sources.length, 4); assert.ok(Math.abs(sources[2].offset - .25 - (10 - sources[0].when)) < .6, `${sources[2].offset}`)
})
test('an ending is played once, and whatever comes next waits until it has died away', async t => {
  const { music, sources, playing, fetched, turn, pass } = studio(t)
  await turn(true); music.play('swarm'); await pass(6)
  assert.ok(fetched.includes('won-0') && fetched.includes('lost-0'), 'both are ready before they are needed')
  music.sting('won'); music.play('scene'); await pass(4)
  assert.equal(sources.length, 3); assert.equal(sources[2].loop, false); assert.equal(ids(playing()), 1)
  await pass(7); assert.equal(sources.length, 4); assert.ok(sources[3].when > sources[2].when + 8 && sources[3].loop)
})
test('tension and volume stay between 0 and 1, whatever they are given', async t => {
  const { music, turn, pass } = studio(t)
  await turn(true); music.play('meteor'); await pass(1)
  for (const [given, kept] of [[.4, .4], [7, 1], [-3, 0], [NaN, 0], [1, 1]] as const) { music.tension = given; assert.equal(music.tension, kept); music.volume = given; assert.equal(music.volume, kept) }
  music.hush('blast'); music.hush('speech', 2); music.hush('pause', Infinity); music.hush('pause', 0)
})
test('a file that cannot be read costs the music and nothing else', async t => {
  const { music, sources, fetched, turn, pass, break: smash } = studio(t)
  smash(true); await turn(true); music.play('human'); await pass(3)
  assert.equal(sources.length, 0); assert.equal(fetched.length, 2, 'it is not asked for again and again')
  smash(false); music.play('scene'); await pass(1); music.play('human'); await pass(3)
  assert.equal(sources.length, 3)
})
test('closing lets go of everything', async t => {
  const { music, sources, fetched, playing, watching, turn, pass } = studio(t)
  await turn(true); music.play('finale'); await pass(3)
  music.close(); assert.equal(watching(), false)
  await pass(1); assert.equal(ids(playing()), 0)
  const before = fetched.length
  music.play('front'); await pass(2); assert.equal(fetched.length, before); assert.equal(sources.length, 2)
})

// ---- signs ------------------------------------------------------------------------------------------
test('no sign reaches zero or runs on for ever, and each has a measured loudness', () => {
  const people = ['cendeng', 'xiaohui', 'xianzhao', 'lingqi', 'shanya', 'laoshan', 'muhou', 'recruit', 'tape', 'crew'], moods = ['calm', 'warm', 'worried', 'amused', 'grave', 'glad']
  assert.equal(Object.keys(BOOK).length, Object.keys(SIGNS).length + people.length * moods.length * 2)
  for (const who of people) for (const mood of moods) assert.ok(`voice:${who}:${mood}:0` in BOOK && `voice:${who}:${mood}:1` in BOOK, who)
  for (const [name, { layers, trim }] of Object.entries(BOOK)) {
    assert.ok(layers.length && layers.length < 48, `${name} ${layers.length}`); assert.ok(trim > .2 && trim < 12, `${name} ${trim}`)
    for (const l of layers) assert.ok(l.from > 20 && l.to > 20 && l.from < 9000 && l.g > 0 && l.g <= .35 && l.s > 0 && l.at >= 0 && l.at + l.s < 5, name)
  }
  assert.ok(Object.values(SIGNS).filter(({ trim }) => trim === 1).length < 3, 'measure them')
  // Somebody who talks all the time must be brief.
  for (const [name, { layers }] of Object.entries(BOOK)) if (/^voice:(?!laoshan|muhou|tape)/.test(name)) assert.ok(Math.max(...layers.map(l => l.at + l.s)) < 1.3, name)
})
test('no two voices share a rhythm and a register', () => {
  const shape = (who: string) => { const { layers } = BOOK[`voice:${who}:calm:0`]; return [...new Set(layers.filter(l => !l.noise).map(l => l.at.toFixed(2)))].join() + '|' + Math.round(Math.min(...layers.filter(l => !l.noise).map(l => l.from))) }
  const all = ['cendeng', 'xiaohui', 'xianzhao', 'lingqi', 'shanya', 'laoshan', 'muhou', 'recruit', 'tape', 'crew'].map(shape)
  assert.equal(new Set(all).size, all.length)
})
test('without a page and a press nobody is asked to play', () => { play('press'); speak('lingqi', { mood: 'warm', first: true }); speak('narrator'); dismiss() })

test('what a task reports is heard', () => {
  const heard = (task: number | undefined, id: string, n?: number) => signsOf(task, id, n).join()
  assert.equal(heard(56, 'wave'), 'warning'); assert.equal(heard(56, 'depart', 2), 'shuttle'); assert.equal(heard(57, 'cut'), 'unlit'); assert.equal(heard(61, 'cut'), 'beam:off'); assert.equal(heard(58, 'beaten'), 'repelled')
  // Called like a sign, or like one out of a row.
  assert.equal(heard(65, 'all'), 'lit'); assert.equal(heard(74, 'dozen'), 'lit'); assert.equal(heard(67, 'dry'), 'repelled'); assert.equal(heard(67, 'soaked'), 'unlit')
  // The last mission: five shifts, five seals, the stamps of the mountain, and quiet at the end.
  assert.equal(heard(80, 'light-done', 3), 'seal:3'); assert.equal(heard(80, 'line-done', 5), 'seal:5'); assert.equal(heard(80, 'stomp'), 'stomp'); assert.equal(heard(80, 'quiet'), 'repelled'); assert.equal(heard(80, 'line'), 'shift'); assert.equal(heard(80, 'bench'), 'shift'); assert.equal(heard(79, 'bench'), 'lit'); assert.equal(heard(77, 'verse', 2), 'verse:2'); assert.equal(heard(76, 'knock'), 'knock'); assert.equal(heard(99, 'nobody knows this'), ''); assert.equal(heard(99, 'toString'), '')
  assert.equal(heard(undefined, 'held', 7), 'repelled,choice'); assert.equal(heard(undefined, 'held', 20), 'milestone,choice'); assert.equal(heard(undefined, 'take', 7), 'chosen,rest')
})
/** A battle in which nothing happens but what a test writes into it, and an ear that writes down what it hears. */
function field(task: number, more: { structs?: object[]; spots?: object[]; goals?: object[]; choices?: object[]; marks?: object[] }) {
  const { structs = [], spots = [], goals = [], choices = [], marks = [] } = more, battle = { time: 0, structs }, heard: { id: SignId; t: number; gain: number; pan: number }[] = []
  const ear = new TaskSound({ battle, ledger: { marks }, mission: { spots: () => spots, goals: () => goals, choices: () => choices }, plan: { task } } as never, x => ({ pan: x / 40, gain: x ? .5 : 1 }), (id, how) => { heard.push({ id, t: battle.time, gain: how?.gain ?? 1, pan: how?.pan ?? 0 }) })
  return { battle, marks, heard, ear, live(seconds: number) { for (let i = 0; i < Math.round(seconds * 10); i++) { battle.time += .1; ear.tick(.1, true) } }, of: (id: SignId) => heard.filter(o => o.id === id) }
}
test('one clutch knocks at a time, and above all the one somebody is after', () => {
  const structs = [1, 2, 3].map(id => ({ id, thing: 'nest', alive: true, x: id * 10, y: 0, firedAt: -99 })), spots = structs.map(({ id }) => ({ key: 'nest' + id, struct: id, state: 'idle', x: 0, y: 0 })), { live, of, heard } = field(58, { structs, spots })
  live(180); const calm = of('knock:egg').length
  assert.ok(calm >= 11 && calm <= 23, `${calm} knocks in three minutes`); assert.ok(new Set(heard.map(o => o.pan)).size > 1)
  spots[1].state = 'active'; heard.length = 0; live(60); assert.ok(heard.length > 3 && heard.every(o => o.pan === .5))
  for (const s of structs) s.alive = false
  heard.length = 0; live(60); assert.equal(heard.length, 0)
})
test('a quarry machine is heard at every bite, and an echo tower sings when it is rung', () => {
  const machine = { id: 2, thing: 'quarry', alive: true, x: 40, y: 0, firedAt: -99 }, spots = [{ key: 'a', look: 'echo', form: 1, state: 'done', x: 0, y: 0 }, { key: 'b', look: 'echo', form: 3, state: 'active', x: 0, y: 0 }], { battle, marks, heard, ear, live, of } = field(64, { structs: [machine], spots, marks: [{ k: 'task', id: 'wave', n: 1 }] })
  live(2); assert.equal(heard.length, 0, 'whatever happened before it came is over')
  for (const at of [3, 11, 19]) { live(at - battle.time); machine.firedAt = battle.time; live(.5) }
  assert.equal(of('quarry').length, 3); assert.ok(of('quarry').every(o => o.gain === .5 && o.pan === 1))
  live(60); assert.equal(of('echo:circle').length, 0, 'it was rung long ago'); assert.ok(of('echo:square').length > 3 && of('echo:square').every(o => o.gain < .5))
  spots[1].state = 'done'; const before = of('echo:square').length; live(30); assert.equal(of('echo:square').length, before + 1); assert.equal(of('echo:square').at(-1)!.gain, 1)
  marks.push({ k: 'task', id: 'bite', n: 1 }, { k: 'built', id: 'wave' }, { k: 'task', id: 'crack', n: 1 }); ear.tick(.1, false); assert.equal(heard.at(-1)!.id, 'crack')
})
test('every beat of the song is heard, the same note twice in a row as well, and whoever presses gets an answer', () => {
  const tower = { key: 'tower1', look: 'echo', form: 2, state: 'idle', x: 0, y: 0 }, goal = { spot: 'tower1', left: 0, done: 0 }, choice = { glyph: 'triangle', ready: false }, { heard, ear } = field(77, { spots: [tower], goals: [goal], choices: [choice] }), look = () => { ear.tick(.03, true); return heard.splice(0).map(o => o.id).join() }
  assert.equal(look(), '')
  Object.assign(tower, { state: 'active' }); goal.left = 3; choice.ready = true; assert.equal(look(), 'beat:triangle'); goal.left = 2; assert.equal(look(), '')
  goal.done = 1; choice.ready = false; assert.equal(look(), 'caught'); goal.left = .1; assert.equal(look(), '')
  goal.left = 3; choice.ready = true; assert.equal(look(), 'beat:triangle', 'nothing but the clock tells that this is another beat')
  choice.ready = false; assert.equal(look(), 'wrong'); goal.left = 1; assert.equal(look(), '')
})
test('in the last task the eggs ask in three shapes, and whatever begins is heard once', () => {
  const nest = { key: 'nest', state: 'idle', note: { zh: '安静着', en: '' }, x: 0, y: 0 }, lamp = { key: 'lamp0', kind: 'lamp', state: 'idle', x: 0, y: 0 }, desk = { key: 'desk', state: 'idle', x: 0, y: 0 }, answer = { glyph: 'circle', ready: false }, ally = { act: 'ally', ready: true }, work = { act: 'work', a: 1, chosen: false }
  const { heard, live } = field(80, { structs: [{ id: 5, thing: 'nest', alive: true, x: 0, y: 0, firedAt: -99 }], spots: [nest, lamp, desk], goals: [{ spot: 'nest', done: 0 }], choices: [answer, ally, work] }), look = (seconds: number) => { live(seconds); return heard.splice(0).map(o => o.id).join() }
  assert.equal(look(30), '', 'they do not knock just like that')
  nest.note.zh = '在敲 ▲ 叮'; nest.state = 'active'; answer.ready = true; assert.equal(look(4), 'beat:triangle'); answer.ready = false; assert.equal(look(1), 'wrong')
  nest.state = 'idle'; assert.equal(look(8), ''); nest.note.zh = '在敲 ■ 嗡'; nest.state = 'active'; answer.ready = true; assert.equal(look(5), 'beat:square'); nest.state = 'idle'; answer.ready = false; assert.equal(look(3), '')
  lamp.state = 'active'; assert.equal(look(9), 'beam')
  desk.state = 'active'; work.chosen = true; assert.match(look(10), /^repair:wire(,repair:wire){1,3}$/)
})
test('at a bench one hears what is being done there, and a landing from where it will be', () => {
  const bench = { key: 'bench0', state: 'active', x: 0, y: 0 }, { heard, live, marks, of } = field(79, { spots: [bench, { key: 'squad3', look: 'landing', state: 'active', x: -20, y: 0 }] })
  live(30); assert.ok(of('repair:tune').length > 1); assert.equal(heard.length, of('repair:tune').length)
  marks.push({ k: 'task', id: 'wire', n: 1 }); heard.length = 0; live(30); assert.ok(of('repair:wire').length > 2); assert.equal(of('repair:tune').length, 0)
  bench.state = 'idle'; heard.length = 0; live(30); assert.equal(heard.length, 0, 'nobody can work there')
  marks.push({ k: 'task', id: 'visit-one', n: 4 }); live(.1); assert.deepEqual([heard[0].id, heard[0].pan], ['warning', -.5])
})

// ---- how tense a battle is --------------------------------------------------------------------------
test('the thicker the battle and the nearer the enemy, the tenser it is', () => {
  const battle = new Battle({ map: 'causeway', layout: 0, calm: true, sides: [{ race: 'human', gold: 0, eco: 0 }, { race: 'swarm', gold: 0, eco: 0 }] } as never, 5), { audio } = card(), quiet = () => ({ value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {}, setTargetAtTime() {} })
  const node = (more: object = {}) => ({ connect: (to: unknown) => to, disconnect() {}, start() {}, stop() {}, ...more }), filter = () => node({ frequency: quiet(), Q: quiet(), gain: quiet(), pan: quiet(), playbackRate: quiet(), threshold: quiet(), ratio: quiet(), knee: quiet(), attack: quiet(), release: quiet() })
  Object.assign(audio, { sampleRate: 800, createGain: filter, createBiquadFilter: filter, createStereoPanner: filter, createConvolver: filter, createWaveShaper: filter, createDynamicsCompressor: filter, createOscillator: filter, createBufferSource: filter, createBuffer: (_: number, n: number) => ({ getChannelData: () => new Float32Array(n) }) })
  let stunned = 0
  const ear = new Soundscape(battle, 0, () => ({ pan: 0, gain: 1 }), () => ({ audio, output: node() }) as never), output = Reflect.get(ear, 'ask')()
  Reflect.set(ear, 'ask', () => output); ear.stun = () => { stunned++ }
  const live = (seconds: number) => { for (let i = 0; i < seconds * 30; i++) { battle.step(); audio.currentTime += 1 / 30; ear.hear(battle.fx); battle.fx.length = 0; ear.tick(1 / 30, true) } }
  battle.drawing = true
  live(1); assert.equal(ear.din, 0); assert.equal(tensionOf(battle, 0, ear.din), 0)
  const [x, y] = battle.field.at(.5)
  for (let k = 0; k < 60; k++) { battle.crowd.spawn('trooper', 0, x - 5 - (k >> 3), y + k % 8 - 4); battle.crowd.spawn('stinger', 1, x + 5 + (k >> 3), y + k % 8 - 4) }
  live(2); const calm = tensionOf(battle, 0, ear.din)
  assert.ok(ear.din > .15 && ear.din < 1, `${ear.din}`); assert.ok(calm > .05 && calm < .7, `${calm}`)
  battle.front = .15; assert.ok(tensionOf(battle, 0, ear.din) > calm + .3); assert.ok(tensionOf(battle, 1, ear.din) <= calm + .01, 'for the other side it is good news')
  battle.sides[0].core.hp = battle.sides[0].core.max * .1; assert.equal(tensionOf(battle, 0, 1), 1)
  ear.hear([{ k: 'raze', x, y, side: 1, a: 0, b: 0, id: 'core', n: 0 }]); assert.equal(stunned, 1)
})
