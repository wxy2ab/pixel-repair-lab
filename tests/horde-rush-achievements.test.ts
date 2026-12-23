// HR_MEDAL_REPORT=1 node --import tsx --test tests/horde-rush-achievements.test.ts
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import test from 'node:test'
import { ACHIEVEMENTS, Tracker, readAchievements, type TrackerData } from '../games/horde-rush/achievements'
import { type Battle, type Building } from '../src/web/minigames/horde-rush/engine'
import { CAMPS, TOWERS } from '../src/web/minigames/horde-rush/tech'
import type { Slot } from '../games/horde-rush/snapshot'

const storage = new Map<string, string>()
const local = { getItem: (key: string) => storage.get(key) ?? null, setItem: (key: string, value: string) => storage.set(key, value) }
Object.defineProperty(globalThis, 'localStorage', { value: local, configurable: true })
Object.defineProperty(globalThis, 'location', { value: { protocol: 'https:' }, configurable: true })

// Synthetic battle snapshots isolate the exact boundary of each rule. Combat tests separately
// exercise live kill attribution, projectiles and the wave counter.
function start(id = 1, gates = 1, difficulty: 'easy' | 'normal' | 'hard' = 'normal', saved?: TrackerData) {
  const slot: Slot = !id ? 'endless' : id <= 30 ? 'story' : 'side'
  const tally = { slain: 0, early: 0, leaked: 0, kinds: {}, sources: {}, cleared: 0, mini: 0, major: 0, heroFalls: 0 }
  const b = {
    phase: id ? 'won' : 'lost', level: { id }, map: { gates: Array(gates) }, buildings: [], core: { hp: 100, max: 100 }, clock: 0,
    stars: id ? 3 : 0, tally,
    get cleared() { return tally.cleared },
  } as unknown as Battle
  const tracker = new Tracker(b, {slot, options: !id ? { seed: 17, difficulty } : undefined}, saved)
  return { b, t: b.tally, tracker }
}

function trial(id: string, n: number) {
  const side = id.startsWith('side'), chapter = id.startsWith('chapter') && id !== 'chapterBoss'
  if (side || chapter || ['captain', 'commander', 'marshal', 'archive', 'letter', 'starRoad', 'starCrown', 'treasure'].includes(id)) {
    const stars = ['starRoad','starCrown','treasure'].includes(id)
    const first = (side || ['archive','letter','treasure'].includes(id) ? 31 : 1) + (side || chapter ? (Number(id.at(-1)) - 1) * (side ? 4 : 6) : 0)
    for (let i = 0; i < n; i += stars ? 3 : 1) {
      const { b, tracker } = start(first + (stars ? i / 3 : i))
      if (stars) Object.assign(b, { stars: Math.min(3, n-i) })
      tracker.finish()
    }
    return
  }
  const siege = ACHIEVEMENTS.some(a => a.id === id && a.category === 'endless') || id === 'duelist'
  const level = siege ? 0 : id === 'lastLight' ? (n ? 30 : 29) : id === 'scout' || id === 'safeRoad' ? 37 : id === 'chapterBoss' ? 6 : 1
  const gates = id === 'gate2' ? 2 : id === 'gate3' || id === 'safeRoad' ? 3 : 1
  const { b, t, tracker } = start(level, gates, id === 'easy' || id === 'hard' ? id : 'normal')
  const build = (amount: number, camp = false, rank = 0, skills: number[] = []) => {
    for (let i = 0; i < amount; i++) b.buildings.push({kind:(camp ? CAMPS : TOWERS)[i], tower:!camp, camp, level: rank, spec: Number(rank === 5), skills} as unknown as Building)
  }
  switch (id) {
    case 'departure': if (!n) b.phase = 'lost'; break
    case 'firstStar': case 'scout': Object.assign(b, { stars: n }); break
    case 'whole': b.core.hp = n ? 100 : 99; break
    case 'noRuin': t.built = 5; t.razed = n ? 0 : 1; break
    case 'brave': t.heroFalls = n ? 0 : 1; break
    case 'rush': t.early = n; break
    case 'patient': t.early = n ? 0 : 1; break
    case 'perfect': case 'safeRoad': t.leaked = n ? 0 : 1; break
    case 'lastLight': break
    case 'foundation': case 'district': t.built = n; break
    case 'wall': t.walls = n; break
    case 'sapper': t.mines = n; break
    case 'research': case 'academy': case 'library': t.research = n; break
    case 'spec': case 'master': t.masters = n; break
    case 'six': build(n); break
    case 'camp': build(n, true); break
    case 'maxSkill': build(1, false, 5, [0,0,n,0]); break
    case 'allSkills': build(1, false, 5, [3,3,3,n === 4 ? 3 : 2]); break
    case 'manualMasters': build(n, false, 5); break
    case 'firstBlood': case 'thousand': case 'tenThousand': case 'forward': t.slain = n; break
    case 'hero': case 'hero100': case 'hero1000': case 'steadfast': t.sources.hero = n; break
    case 'troops': case 'troops2000': t.sources.troops = n; break
    case 'core': t.sources.core = n; break
    case 'detonate': t.sources.mines = n; break
    case 'train': t.trained = n; break
    case 'ogres': t.kinds.ogre = n; break
    case 'titans': t.kinds.titan = n; break
    case 'bats': t.kinds.bat = n; break
    case 'sky': t.kinds = {bat: 50, drake: n-50}; break
    case 'siege': t.kinds = {ram:10,wagon:n-10}; break
    case 'platoon': case 'host': t.peakTroops = n; break
    case 'bestiary': t.kinds = Object.fromEntries(['grunt','rider','ogre','titan','drake','runner','golem','bat','hurler','drummer'].slice(0,n).map(k=>[k,1])); break
    case 'mini': case 'mini5': case 'mini25': t.mini = n; break
    case 'major': case 'major5': case 'major10': case 'gauntlet': case 'chapterBoss': case 'duelist': t.major = n; break
    case 'pair': t.mini = 1; t.major = n-1; break
    default:
      if (id.startsWith('kills-')) t.sources[id.slice(6)] = n
      else { assert.ok(siege); t.cleared = n }
  }
  tracker.finish()
}

test('100 unique bilingual medals have 100 positive cases and 100 below-target cases', () => {
  assert.equal(new Set(ACHIEVEMENTS.map(a => a.id)).size, 100)
  assert.deepEqual(['story','explore','build','army','boss','endless'].map(c => ACHIEVEMENTS.filter(a => a.category === c).length), [20,10,20,20,10,20])
  const csv = ['id,category,title,manual,condition,target,negative,positive']
  for (const a of ACHIEVEMENTS) {
    assert.ok(a.title.zh && a.title.en && a.description.zh && a.description.en)
    if (a.hidden) assert.ok(a.hint?.zh && a.hint.en)
    for (const value of [a.target - 1, a.target]) {
      storage.clear()
      trial(a.id, value)
      const book = readAchievements()
      assert.equal(!!book.unlocked[a.id], value === a.target, a.id + ' at ' + value)
      assert.equal(book.progress[a.id] ?? 0, value, a.id)
    }
    csv.push([a.id, a.category, a.title.zh, a.manual ? 'yes' : 'no', '"' + a.description.zh + '"', a.target, 'pass', 'pass'].join(','))
  }
  if (process.env.HR_MEDAL_REPORT === '1') writeFileSync(new URL('../games/horde-rush/medals.csv', import.meta.url), csv.join('\n') + '\n')
})

test('reload credits only the unseen part of the same run, preserves first time and separates releases', () => {
  storage.clear()
  const first = start(1)
  first.t.slain = 800
  first.tracker.commit()
  const at = readAchievements().unlocked.firstBlood
  const save = first.tracker.pack()
  first.t.slain = 900
  first.tracker.commit()
  const replay = start(1, 1, 'normal', save)
  replay.t.slain = 950
  replay.tracker.finish(); replay.tracker.finish()
  const stale = start(1, 1, 'normal', save)
  stale.t.slain = 1400
  stale.tracker.finish()
  assert.equal(readAchievements().progress.thousand, 950)
  assert.equal(readAchievements().unlocked.firstBlood, at)
  const repeated = start(1)
  repeated.t.slain = 50
  repeated.tracker.finish()
  assert.equal(readAchievements().progress.thousand, 1000)
  assert.equal(readAchievements().records.manual.kills, 1000)
  assert.equal(readAchievements().progress.chapter1, 1)
  location.protocol = 'file:'
  assert.deepEqual(readAchievements().stars, {})
  start(31).tracker.finish()
  location.protocol = 'https:'
  assert.deepEqual(readAchievements().stars, {1:3})
})

test('the first automatic command changes the entire run, including reloading an earlier checkpoint', () => {
  storage.clear()
  const s = start(0, 2, 'hard')
  s.t.cleared = 12; s.t.major = 1
  s.tracker.commit()
  assert.equal(readAchievements().progress.hold10, 12)
  assert.equal(readAchievements().unlocked.manual10, undefined)
  const save = s.tracker.pack()
  s.tracker.markAuto()
  const r = start(0, 2, 'hard', save)
  assert.ok(r.tracker.autoUsed)
  r.t.cleared = 23; r.t.major = 2
  r.tracker.finish()
  const book = readAchievements()
  assert.ok(book.unlocked.hold20 && book.unlocked.major)
  for (const a of ACHIEVEMENTS.filter(a=>a.manual)) assert.equal(book.unlocked[a.id], undefined)
  assert.deepEqual(book.records.auto.best, { easy:0, normal:0,hard:23 })
  assert.equal(book.records.auto.bosses, 2)
  assert.equal(book.records.manual.endless, 0)
})

test('the crystal freezes credit before the gift and still advances campaign and cosmetics', () => {
  storage.clear()
  const e = start(0)
  e.t.cleared = 8; e.t.slain = 170; e.t.mini = 1
  const before = e.tracker.pack()
  e.tracker.markGold()
  const r = start(0,1,'normal',before)
  assert.ok(r.tracker.goldUsed)
  r.t.cleared = 150; r.t.slain = 36000; r.t.major = 10
  r.tracker.markAuto()
  r.tracker.finish()
  const s = start(31)
  s.tracker.markGold()
  s.t.sources = {hero:1001}
  s.tracker.finish()
  const book = readAchievements()
  assert.equal(book.records.manual.endless, 8)
  assert.equal(book.records.manual.kills, 170)
  assert.equal(book.records.manual.bosses, 1)
  assert.equal(book.records.auto.endless, 0)
  assert.equal(book.records.auto.kills, 0)
  assert.equal(book.progress.thousand, 170)
  assert.ok(book.unlocked.mini)
  assert.equal(book.unlocked.hero, undefined)
  assert.equal(book.unlocked.major, undefined)
  assert.equal(book.unlocked.letter, undefined)
  assert.equal(book.stars[31], 3)
  assert.equal(book.records.manual.stars[31], undefined)
})

test('restarting the story repeatedly cannot duplicate credit in a dormant endless battle', () => {
  storage.clear()
  const session = start(0)
  session.t.slain = 20
  session.tracker.markAuto()
  for (let i = 0; i < 30; i++) start(1).tracker.commit()
  const replay = start(0, 1, 'normal', session.tracker.pack())
  replay.t.slain = 25
  replay.tracker.finish()
  const book = readAchievements()
  assert.equal(book.progress.thousand, 25)
  assert.equal(book.records.auto.kills, 25)
  assert.equal(book.records.manual.kills, 0)
  assert.ok(Object.keys(JSON.parse([...storage.values()][0]).runs).length <= 9)
})

test('a blocked write keeps progress for this visit and reports the award only once', () => {
  storage.clear()
  const s = start(1)
  const events = new EventTarget(), earned: string[] = []
  let warnings = 0
  events.addEventListener('horde-rush-achievement', event => earned.push((event as CustomEvent).detail.id))
  events.addEventListener('horde-rush-storage-error', () => warnings++)
  Object.defineProperty(globalThis, 'window', { value: events, configurable: true })
  const write = local.setItem
  try {
    local.setItem = () => { throw new Error('Full storage') }
    s.t.slain = 100
    assert.equal(s.tracker.commit(), false)
    assert.equal(s.tracker.commit(), false)
    assert.equal(warnings, 1)
    assert.equal(storage.size, 0)
    const at = readAchievements().unlocked.firstBlood
    assert.ok(at)
    local.setItem = write
    assert.equal(s.tracker.commit(), true)
    assert.equal(readAchievements().unlocked.firstBlood, at)
    assert.equal(storage.size, 1)
    assert.deepEqual(earned, ['firstBlood'])
  } finally {
    local.setItem = write
    Reflect.deleteProperty(globalThis, 'window')
  }
})
