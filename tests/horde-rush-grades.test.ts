// The three difficulties: what they do to a level, and that each keeps its own stars, battles and reports.
import assert from 'node:assert/strict'
import test from 'node:test'
import { Battle } from '../src/web/minigames/horde-rush/engine'
import { Autopilot } from '../src/web/minigames/horde-rush/autopilot'
import { GRADES, asGrade, looks, marksOf, type Grade } from '../src/web/minigames/horde-rush/grades'
import { LEVEL_COUNT, forays, headcount, levelDef, type LevelDef } from '../src/web/minigames/horde-rush/levels'
import { dropBattle, keepBattle, keptBattle, keptGrade, noteRecord, readPrefs, readRecords, writePrefs } from '../src/web/minigames/horde-rush/save'
import { UNITS, worth } from '../src/web/minigames/horde-rush/units'
import { Tracker, marksIn, readAchievements } from '../games/horde-rush/achievements'
import { missions, storyDef } from '../games/horde-rush/campaign'
import { marksAt, readReport, recordReport } from '../games/horde-rush/reports'
import { capture, restore } from '../games/horde-rush/snapshot'
import { battleFor, trials } from '../games/horde-rush/trials'

const HARDER = [1, 2] as const
const storage = new Map<string, string>()
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (k: string) => storage.get(k) ?? null, setItem: (k: string, v: string) => storage.set(k, v), removeItem: (k: string) => storage.delete(k) } })
Object.defineProperty(globalThis, 'location', { configurable: true, value: { protocol: 'https:' } })

/** How strong the horde of a level is in all: every runner counts for what he is worth, and for how much tougher he is made. */
const might = (l: LevelDef) => l.waves.reduce((sum, wave, w) => sum + [...wave, ...(l.raid?.(w) ?? [])].reduce((s, g) => s + g.count * worth(UNITS[g.kind]) + (g.vehicle ? worth(UNITS[g.vehicle]) : 0), 0) * (l.power?.(w) ?? 1), 0)
const everywhere: [string, (grade?: Grade) => LevelDef][] = [
  ...Array.from({ length: LEVEL_COUNT }, (_, i): [string, (grade?: Grade) => LevelDef] => [`level ${i + 1}`, g => levelDef(i + 1, g)]),
  ...missions.map((m): [string, (grade?: Grade) => LevelDef] => [`mission ${m.id}`, g => storyDef(m.id, g)]),
  ...trials.map((t): [string, (grade?: Grade) => LevelDef] => [`trial ${t.id}`, g => battleFor(t.id, g)]),
]

test('every level, mission and trial has a stronger horde on the hard difficulty and a stronger one still on the extreme one', () => {
  for (const [name, def] of everywhere) {
    const all = [0, 1, 2].map(g => def(g as Grade)), [normal, hard, extreme] = all.map(might)
    // A few per cent decide a late battle, so on some levels it is no more than that.
    assert.ok(hard > normal * 1.01 && extreme > hard * 1.01, `${name}: ${[normal, hard, extreme].map(Math.round)}`)
    assert.ok(headcount(all[1]) >= headcount(all[0]) && headcount(all[2]) >= headcount(all[1]), `${name} is not emptier`)
    all[0].waves.forEach((_, w) => {
      const [a, b, c] = all.map(l => l.power(w))
      assert.ok(b >= a * .9999 && c >= b * .9999, `${name}, wave ${w + 1}: nobody is weaker than on an easier one: ${[a, b, c]}`)
    })
    const raids = all.map(forays)
    // In the shortest battles there is hardly room for more than one.
    const more = +(raids[0] > 1)
    assert.ok(raids[1] >= raids[0] + more && raids[2] >= raids[1] + more, `${name}: ${raids} raids`)
    for (const l of all) {
      // The place, the pace and what there is to build with stay as they are: it is the same battle against more of them.
      assert.deepEqual([l.map, l.waves.length, l.prep, l.gap, l.gold, l.open], [all[0].map, all[0].waves.length, all[0].prep, all[0].gap, all[0].gold, all[0].open], name)
      assert.equal(l.grade, all.indexOf(l))
    }
  }
  assert.equal(levelDef(33).grade, 0, 'who does not choose gets the ordinary one')
})

test('every raid of a difficulty comes on the harder ones too, after the same wave, at the same moment and with at least as many of the same kind', () => {
  for (const [name, def] of everywhere) for (const grade of HARDER) {
    const easier = def((grade - 1) as Grade), l = def(grade)
    easier.waves.forEach((_, w) => {
      const was = easier.raid?.(w) ?? [], now = l.raid?.(w) ?? [], all = (gs: typeof now) => gs.reduce((s, g) => s + g.count, 0)
      if (!was.length) return
      assert.deepEqual([now[0]?.kind, now[0]?.at], [was[0].kind, was[0].at], `${name}, ${GRADES[grade].name.en}, wave ${w + 1}`)
      assert.ok(all(now) >= all(was), `${name}, ${GRADES[grade].name.en}, wave ${w + 1}: ${all(was)} and now ${all(now)}`)
    })
  }
})

test('a star looks like the hardest difficulty that won it', () => {
  assert.deepEqual(looks([0, 0, 0]), [-1, -1, -1])
  assert.deepEqual(looks([2, 0, 0]), [0, 0, -1])
  assert.deepEqual(looks([3, 1, 0]), [1, 0, 0])
  assert.deepEqual(looks([3, 2, 1]), [2, 1, 0])
  assert.deepEqual(looks([0, 0, 2]), [2, 2, -1], 'nobody has to win the easier ones first')
  assert.deepEqual([asGrade(undefined), asGrade(1), asGrade(2), asGrade(7), asGrade('2')], [0, 1, 2, 0, 0])
  assert.equal(new Set(GRADES.map(g => g.mark)).size, 3)
})

test('the classic game keeps records and battles for each difficulty, and what was won before there were any counts as ordinary', () => {
  storage.clear()
  const best = (stars: number) => ({ stars, wave: 10, slain: 100 })
  noteRecord('14', best(2))
  assert.deepEqual(marksOf(readRecords(), 14), [2, 0, 0])
  noteRecord('14' + GRADES[2].mark, best(1))
  noteRecord('14' + GRADES[1].mark, best(3))
  assert.deepEqual(marksOf(readRecords(), 14), [2, 3, 1])
  assert.deepEqual(marksOf(readRecords(), 1), [0, 0, 0], 'the records of level 14 are not taken for those of level 1')

  assert.equal(keptGrade(14), undefined)
  for (const g of [0, 1] as const) {
    const b = new Battle(levelDef(14, g))
    b.start()
    while (!b.wave) b.step()
    b.gold = 1000 + g
    keepBattle('14' + GRADES[g].mark, b)
  }
  assert.deepEqual([0, 1, 2].map(g => keptBattle('14' + GRADES[g].mark, levelDef(14, g as Grade))?.gold), [1000, 1001, undefined])
  assert.equal(keptGrade(14), 1, 'the last one that was put away')
  dropBattle('14:hard')
  assert.equal(keptGrade(14), 0)
  assert.equal(keptGrade(1), undefined)

  writePrefs({ grade: 2 })
  assert.equal(readPrefs().grade, 2)
  storage.set([...storage.keys()].find(k => k.endsWith('prefs'))!, '{"grade":9,"speed":2}')
  assert.deepEqual([readPrefs().grade, readPrefs().speed], [0, 2])
})

test('the book of the standalone edition tells the difficulties apart and takes over the stars of an older one', () => {
  storage.clear()
  const win = (id: number, grade: Grade, stars: number, auto = false) => {
    const b = new Battle(storyDef(id, grade))
    Object.defineProperty(b, 'stars', { value: stars })
    b.phase = 'won'
    const tracker = new Tracker(b, { slot: id > 30 ? 'side' : 'story' })
    if (auto) tracker.markAuto()
    tracker.finish()
    recordReport(b, tracker)
  }
  win(3, 0, 2)
  // As a book from before the difficulties would have it.
  const [place] = [...storage.keys()].filter(k => k.includes('awards')), old = JSON.parse(storage.get(place)!)
  delete old.marks; delete old.records.manual.marks
  storage.set(place, JSON.stringify(old))
  assert.deepEqual(marksIn(readAchievements(), 3), [2, 0, 0])
  win(3, 2, 1)
  assert.deepEqual(marksIn(readAchievements(), 3), [2, 0, 1])
  assert.equal(readAchievements().stars[3], 2, 'the most stars on any of them')
  win(3, 1, 3, true)
  const book = readAchievements()
  assert.deepEqual([marksIn(book, 3), book.stars[3]], [[2, 3, 1], 3])
  assert.deepEqual([marksIn(book.records.manual, 3), marksIn(book.records.auto, 3)], [[2, 0, 1], [0, 3, 0]])
  win(3, 1, 1)
  assert.deepEqual(marksAt(readAchievements(), 3), [2, 3, 1], 'a worse battle takes nothing away')
  assert.deepEqual([readReport(3)?.stars, readReport(3, 1)?.stars, readReport(3, 2)?.stars], [2, 3, 1])
  // Trials keep their stars in their reports.
  const b = new Battle(battleFor(52, 1))
  b.phase = 'won'
  recordReport(b, { autoUsed: false, goldUsed: false })
  assert.deepEqual(marksAt(readAchievements(), 52), [0, b.stars, 0])
  assert.deepEqual(marksAt(readAchievements(), 5), [0, 0, 0])
})

test('a saved battle goes on only on the difficulty it was fought on, and one without any is ordinary', () => {
  for (const grade of HARDER) {
    const def = storyDef(12, grade), b = new Battle(def), saved = capture(b, new Autopilot(b))
    assert.equal(saved.grade, grade)
    assert.throws(() => restore(storyDef(12), structuredClone(saved)))
    assert.throws(() => restore(storyDef(12, grade === 1 ? 2 : 1), structuredClone(saved)))
    assert.equal(restore(def, structuredClone(saved)).battle.level.grade, grade)
  }
  const def = storyDef(12), b = new Battle(def), { grade: _grade, ...older } = capture(b, new Autopilot(b))
  assert.equal(restore(def, older as never).battle.level, def)
})
