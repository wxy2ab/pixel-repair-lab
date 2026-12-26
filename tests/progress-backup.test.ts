import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import { isProgressEntries, isProgressLevelId, maxProgressBytes, progressCategories, progressCategoryForKey, removeSelectedProgress, type ProgressCategory } from '../src/shared/progressBackup'
import { clearProgressCategories, observeProgressWrites, readProgressEntries, replaceProgressEntries, writeGameStorage } from '../src/web/progressStorage'
import { acceptOtherGameClear, changeKey, markProgressReplaced, miniGameWasCleared, pendingChange } from '../src/web/progressGeneration'
import { games } from '../src/web/minigames/gameCatalog'

const key = (suffix: string) => 'pixel-repair-lab:' + suffix

function installStore(context: TestContext, name: 'localStorage' | 'sessionStorage', entries: Record<string, string>) {
  const original = Object.getOwnPropertyDescriptor(globalThis, name)
  const values = new Map(Object.entries(entries))
  const storage = {
    get length() { return values.size },
    key: (index: number) => [...values.keys()][index] ?? null,
    getItem: (id: string) => values.get(id) ?? null,
    setItem: (id: string, value: string) => { values.set(id, value) },
    removeItem: (id: string) => { values.delete(id) },
  }
  Object.defineProperty(globalThis, name, { configurable: true, value: storage })
  context.after(() => {
    if (original) Object.defineProperty(globalThis, name, original)
    else Reflect.deleteProperty(globalThis, name)
  })
  return storage
}

test('only changed game progress wakes the automatic backup in the writing tab', context => {
  installStore(context, 'localStorage', {})
  let changes = 0
  const stop = observeProgressWrites(() => { changes++ })
  context.after(stop)
  writeGameStorage(key('board-view'), '3d')
  writeGameStorage(key('challenge-draft:first-steps'), null)
  assert.equal(changes, 0)
  writeGameStorage(key('challenge-draft:first-steps'), '{"mode":"cards"}')
  writeGameStorage(key('challenge-draft:first-steps'), '{"mode":"cards"}')
  assert.equal(changes, 1)
  writeGameStorage(key('challenge-draft:first-steps'), null)
  assert.equal(changes, 2)
  stop()
  writeGameStorage(key('last-lesson'), 'new-lesson')
  assert.equal(changes, 2)
})

test('progress categories include older winning programs, both match modes and all repair evidence', () => {
  const groups: Record<ProgressCategory, string[]> = {
    learning: ['completed', 'last-lesson'],
    records: ['learning-record'],
    challenges: ['last-challenge', 'challenge-scores', 'challenge-route-skips'],
    goals: ['challenge-goals', 'replay-focus-history'],
    drafts: ['challenge-draft:box_1', 'laser-winning-program:mirror', 'ferry-winning-program:crossing'],
    matches: ['arena-match:Race-1:relaxed', 'arena-match:Race-1:timed'],
    algorithms: ['algorithms'],
    repairs: ['breadboard:LED', 'repair-ticket:LED', 'repair-history:LED:ticket-1', 'repair-history:LED:ticket-1:measurement:0',
      'repair-replay:draft:LED:ticket-1:event-2', 'repair-replay:archive:LED:ticket-1:event-2'],
  }
  for (const [category, suffixes] of Object.entries(groups)) {
    for (const suffix of suffixes) assert.equal(progressCategoryForKey(key(suffix)), category)
  }
  for (const omitted of ['locale', 'board-view', 'arena-reload', 'settings', 'challenge-draft:', 'arena-match:one:invalid',
    'repair-replay:draft:LED', 'repair-history:LED:ticket-1:token', 'challenge-draft:level/inner']) {
    assert.equal(progressCategoryForKey(key(omitted)), undefined)
  }
  assert.equal(progressCategoryForKey('unrelated-app:completed'), undefined)
})

test('backup validation accepts raw progress strings and bounds the serialized UTF-8 payload', () => {
  assert.ok(isProgressEntries({ [key('last-lesson')]: 'jump', [key('algorithms')]: '{"定义":"line 1\\nline 2"}' }))
  assert.ok(isProgressEntries({}))
  assert.ok(!isProgressEntries([]))
  assert.ok(!isProgressEntries({ [key('completed')]: [] }))
  assert.ok(!isProgressEntries(JSON.parse('{"__proto__":"polluted"}')))
  assert.ok(!isProgressEntries({ [key('locale')]: 'en' }))
  assert.ok(!isProgressEntries({ [key('algorithms')]: '电'.repeat(Math.ceil(maxProgressBytes / 3)) }))
})

test('replacing a backup removes displaced progress, preserves device preferences and resets the match pointer', context => {
  const device = installStore(context, 'localStorage', { [key('completed')]: '["old"]', [key('algorithms')]: '{}',
    [key('locale')]: 'en', other: 'unrelated' })
  const session = installStore(context, 'sessionStorage', { [key('arena-reload')]: 'old-match', other: 'keep' })
  const imported = { [key('last-lesson')]: 'computer-basics', [key('algorithms')]: '' }
  replaceProgressEntries(imported)
  assert.deepEqual(readProgressEntries(), imported)
  assert.equal(device.getItem(key('locale')), 'en')
  assert.equal(device.getItem('other'), 'unrelated')
  assert.equal(session.getItem(key('arena-reload')), null)
  assert.equal(session.getItem('other'), 'keep')
  assert.throws(() => replaceProgressEntries({ [key('locale')]: 'zh' }), /invalid-progress/)
  assert.deepEqual(readProgressEntries(), imported)
})

test('clearing selected categories preserves every other progress category and its match pointer', context => {
  const match = key('arena-match:duel:timed')
  const entries = { [match]: 'saved match', [key('challenge-draft:duel')]: 'saved code', [key('challenge-scores')]: '{"duel":[]}' }
  installStore(context, 'localStorage', entries)
  const session = installStore(context, 'sessionStorage', { [key('arena-reload')]: 'saved navigation' })
  clearProgressCategories(['challenges'])
  assert.deepEqual(readProgressEntries(), { [match]: 'saved match', [key('challenge-draft:duel')]: 'saved code' })
  assert.equal(session.getItem(key('arena-reload')), 'saved navigation')
  clearProgressCategories(['matches'])
  assert.deepEqual(readProgressEntries(), { [key('challenge-draft:duel')]: 'saved code' })
  assert.equal(session.getItem(key('arena-reload')), null)
})

test('mini-game clear removes arcade progress while keeping settings, favorites and independent saves', context => {
  const games = [
    ...['mini-campaign:last', 'mini-campaign:won:mini-sudoku-01', 'mini-campaign:free:chess', 'mini-campaign:recent:reversi',
      'mini-best:castle-crush:free', 'mini-best:mini-cinderwatch-01', 'mini-numbers:1024', 'mini-numbers:1024:best',
      'mini-numbers:sudoku:level:0', 'mini-numbers:kenken:free:12', 'mini-numbers:kenken:free-index',
      'boards:reversi:level', 'cards:session:big-two:free', 'solitaire:spider:level', 'bridge:v1:2', 'holdem:v1:free',
      'three-kingdoms:1:12', 'minigames:jump-best', 'minigames:sky-runner:best:3', 'minigames:hero-towers:medals', 'minigames:kingdom-towers:stars',
      'minigames:horde-rush:battles', 'minigames:horde-rush:records', 'cinderwatch:pass', 'cinderwatch:upgrades',
      'minigames:kingdom-guardian:battles', 'minigames:kingdom-guardian:records',
      'flying-dragon-legion:orders:3:auto', 'flying-dragon-legion:honors:1', 'firefly-glen:chapter', 'firefly-glen:valley'].map(key),
    'cinderwatch.best', 'mistvale:station:v1:2', 'mistvale:station:v1:2:recovery', 'hero-towers:beacons:achievements', 'kingdom-towers:beacons:achievements',
  ]
  const keep = [
    ...['mini-campaign:favorite:chess', 'mini-campaign:future:chess', 'minigames:hero-towers:difficulty', 'cards:speed',
      'cards:sort:big-two', 'minigames:horde-rush:prefs', 'minigames:kingdom-guardian:prefs', 'firefly-glen:album', 'flying-dragon-legion:quality', 'cinderwatch:loadout'].map(key),
    'mistvale:station:prefs', 'cinderwatch.muted', 'hero-towers:beacons:story', 'kingdom-towers:beacons:story', 'another-app:mini-campaign:last',
  ]
  const learning = { [key('completed')]: '["first-steps"]' }
  const device = installStore(context, 'localStorage', {
    ...learning, ...Object.fromEntries([...games, ...keep].map(id => [id, 'original'])),
    [key('star-claw')]: '{"levels":{"2":{"stars":3}},"best":{"easy":18},"speed":2,"free":{"race":"human"}}',
    [key('dragon-claw')]: '{"levels":{"1":{"stars":1}}}',
    [key('firefly-glen')]: '{"levels":{},"finish":"auto","seen":["book"]}',
    [key('interstellar-defense')]: 'unrecognized format',
  })
  assert.deepEqual(readProgressEntries(), learning)
  replaceProgressEntries(learning)
  clearProgressCategories(['minigames'], 'first-steps')
  for (const id of games) assert.equal(device.getItem(id), 'original', id)
  clearProgressCategories(['minigames'])
  for (const id of games) assert.equal(device.getItem(id), null, id)
  for (const id of keep) assert.equal(device.getItem(id), 'original', id)
  assert.deepEqual(readProgressEntries(), learning)
  assert.deepEqual(JSON.parse(device.getItem(key('star-claw'))!), { speed: 2, free: { race: 'human' } })
  assert.equal(device.getItem(key('dragon-claw')), null)
  assert.deepEqual(JSON.parse(device.getItem(key('firefly-glen'))!), { finish: 'auto', seen: ['book'] })
  assert.equal(device.getItem(key('interstellar-defense')), 'unrecognized format')
})

test('a single game clear follows exact game and catalog IDs, including shared and unprefixed saves', context => {
  const saves = {
    go: ['mini-campaign:recent:go', 'boards:go:free', 'mini-campaign:won:river-board'],
    gomoku: ['mini-campaign:recent:gomoku', 'boards:gomoku:level', 'mini-campaign:won:mini-gomoku-01'],
    '1024': ['mini-numbers:1024', 'mini-numbers:1024:best'],
    sudoku: ['mini-numbers:sudoku:level:1', 'mini-numbers:sudoku:free-index'],
    'big-two': ['cards:session:big-two:level'],
    spider: ['solitaire:spider:free'],
    bridge: ['bridge:v1:free'],
    'three-kingdoms': ['three-kingdoms:1:12'],
    jump: ['minigames:jump-best:2'],
    'sky-runner': ['minigames:sky-runner:best'],
    'hero-towers': ['minigames:hero-towers:medals'],
    'kingdom-towers': ['minigames:kingdom-towers:medals', 'minigames:kingdom-towers:heroes'],
    'horde-rush': ['minigames:horde-rush:battles'],
    'kingdom-guardian': ['minigames:kingdom-guardian:battles', 'minigames:kingdom-guardian:records'],
    'flying-dragon-legion': ['flying-dragon-legion:orders:3:auto'],
    'firefly-glen': ['firefly-glen:chapter'],
    cinderwatch: ['mini-best:cinderwatch:free', 'mini-best:mini-cinderwatch-01', 'cinderwatch:upgrades'],
  }
  const entries = Object.entries(saves).flatMap(([game, keys]) => keys.map(id => [key(id), game]))
  for (const { id } of games) entries.push([key('mini-campaign:free:' + id), id])
  entries.push(['cinderwatch.best', 'cinderwatch'], ['mistvale:station:v1:2:recovery', 'mistvale'],
    ['hero-towers:beacons:achievements', 'hero-towers'], ['kingdom-towers:beacons:achievements', 'kingdom-towers'], [key('mini-campaign:favorite:go'), 'keep'],
    [key('mini-campaign:won:mini-go-unknown'), 'keep'], [key('mini-campaign:won:mini-horde-rush-story-01'), 'keep'])
  const device = installStore(context, 'localStorage', {})
  for (const { id } of games) {
    for (const [name, owner] of entries) device.setItem(name, owner)
    const levelIds = new Set([id === 'go' ? 'river-board' : 'mini-' + id + '-01'])
    clearProgressCategories(['minigames'], undefined, { gameIds: new Set([id]), levelIds })
    for (const [name, owner] of entries) assert.equal(device.getItem(name), owner === id ? null : owner, id + ' / ' + name)
  }
})

test('a single game clear preserves other resume links and settings stored alongside scores', context => {
  const last = key('mini-campaign:last')
  const save = '{"levels":{"2":{"stars":3}},"best":{"easy":18},"speed":2}'
  const device = installStore(context, 'localStorage', { [key('interstellar-defense')]: save })
  for (const value of ['star-claw', 'star-claw/free', 'star-claw/full', 'star-claw-extra/free', 'interstellar-defense/full']) {
    device.setItem(last, value)
    device.setItem(key('star-claw'), save)
    clearProgressCategories(['minigames'], undefined, { gameIds: new Set(['star-claw']), levelIds: new Set() })
    assert.equal(device.getItem(last), value.split('/')[0] === 'star-claw' ? null : value)
    assert.equal(device.getItem(key('star-claw')), '{"speed":2}')
    assert.equal(device.getItem(key('interstellar-defense')), save)
  }
})

test('clearing a group of games removes only their levels, saves and last-played link', context => {
  const removed = ['mini-campaign:won:river-board', 'mini-best:beacon', 'mini-campaign:won:beacon',
    'boards:go:level', 'cinderwatch:upgrades', 'mini-campaign:free:1024', 'mini-numbers:1024:best'].map(key)
  const kept = ['mini-campaign:favorite:go', 'mini-campaign:won:mini-gomoku-01', 'boards:gomoku:level',
    'mini-best:castle-crush:free', 'mini-numbers:sudoku:level:0'].map(key)
  const last = key('mini-campaign:last')
  const original = { ...Object.fromEntries([...removed, ...kept].map(id => [id, 'saved'])), [last]: '1024/free' }
  const device = installStore(context, 'localStorage', original)
  clearProgressCategories(['minigames'], undefined, { gameIds: new Set(), levelIds: new Set() })
  for (const [name, value] of Object.entries(original)) assert.equal(device.getItem(name), value)
  clearProgressCategories(['minigames'], undefined, {
    gameIds: new Set(['go', '1024', 'cinderwatch']), levelIds: new Set(['river-board', 'beacon']),
  })
  for (const id of [...removed, last]) assert.equal(device.getItem(id), null, id)
  for (const id of kept) assert.equal(device.getItem(id), 'saved', id)
})

test('only cleared games should suppress exit saves in another tab', context => {
  const device = installStore(context, 'localStorage', { [changeKey]: 'one//minigames/hero-towers' })
  assert.equal(miniGameWasCleared('hero-towers'), true)
  assert.equal(miniGameWasCleared('horde-rush'), false)
  device.setItem(changeKey, 'two//minigames')
  assert.equal(miniGameWasCleared('horde-rush'), true)
  device.setItem(changeKey, 'three/*')
  assert.equal(miniGameWasCleared('hero-towers'), false)
  const generation = markProgressReplaced('', ['hero-towers', 'gomoku'], true)
  assert.equal(acceptOtherGameClear(generation, 'hero-towers'), false)
  assert.equal(acceptOtherGameClear(generation, 'gomoku'), false)
  assert.equal(miniGameWasCleared('hero-towers'), true)
  assert.equal(miniGameWasCleared('gomoku'), true)
  assert.equal(miniGameWasCleared('go'), false)
  assert.equal(acceptOtherGameClear(generation, 'go'), true)
  assert.equal(pendingChange, undefined)
  assert.equal(miniGameWasCleared('hero-towers'), false)
})

test('a mixed clear rolls back every selected game and learning when preserving a game setting fails', context => {
  const original = { [key('mini-campaign:last')]: 'star-claw', [key('completed')]: '["first-steps"]',
    [key('star-claw')]: '{"levels":{"1":{}},"speed":2}', [key('boards:chess:free')]: 'saved' }
  const device = installStore(context, 'localStorage', original)
  const set = device.setItem
  device.setItem = (id, value) => {
    if (value === '{"speed":2}') throw new Error('quota')
    set(id, value)
  }
  assert.throws(() => clearProgressCategories(['minigames', 'learning'], undefined, {
    gameIds: new Set(['star-claw', 'chess']), levelIds: new Set(),
  }), /quota/)
  for (const [id, value] of Object.entries(original)) assert.equal(device.getItem(id), value)
})

test('a failed restore rolls back the original progress and leaves the current navigation intact', context => {
  const original = { [key('completed')]: '["done"]', [key('algorithms')]: 'old', [key('last-lesson')]: 'untouched' }
  const device = installStore(context, 'localStorage', original)
  const session = installStore(context, 'sessionStorage', { [key('arena-reload')]: 'old-match' })
  const set = device.setItem
  device.setItem = (id, value) => {
    if (id === key('learning-record')) throw new Error('quota')
    set(id, value)
  }
  assert.throws(() => replaceProgressEntries({ [key('algorithms')]: 'new', [key('last-challenge')]: 'first',
    [key('last-lesson')]: 'untouched', [key('learning-record')]: 'too large' }), /quota/)
  assert.deepEqual(readProgressEntries(), original)
  assert.equal(session.getItem(key('arena-reload')), 'old-match')
})

test('targeted clear preserves other levels including similarly named drafts, matches, routes and repair evidence', () => {
  const target = 'stage-1', other = 'stage-12'
  const score = { latest: { kind: 'grid', turns: 3, passed: 1, total: 1 }, best: { kind: 'grid', turns: 2, passed: 1, total: 1 } }
  const results = { [target]: { 'grid:1': score }, [other]: { 'grid:1': score } }
  const record = { mistakes: 2, pending: true }
  const entries: Record<string, string> = {
    [key('completed')]: JSON.stringify([target, other, target]),
    [key('last-lesson')]: target,
    [key('challenge-route-skips')]: JSON.stringify([other, target]),
    [key('last-challenge')]: JSON.stringify({ levelId: other, routeType: 'grid' }),
    [key('learning-record')]: JSON.stringify({ [target]: record, [other]: record }),
    [key('challenge-scores')]: JSON.stringify(results),
    [key('algorithms')]: JSON.stringify({ stage_1: 'def stage_1(): pass' }),
    [key('locale')]: 'en',
  }
  const levelKeys = (id: string) => [
    'challenge-draft:' + id, 'ferry-winning-program:' + id, 'laser-winning-program:' + id,
    'arena-match:' + id + ':relaxed', 'arena-match:' + id + ':timed',
    'breadboard:' + id, 'repair-ticket:' + id, 'repair-history:' + id + ':' + target + ':measurement:3',
    'repair-replay:draft:' + id + ':' + target + ':' + other, 'repair-replay:archive:' + id + ':' + other + ':' + target,
  ].map(key)
  for (const storageKey of [...levelKeys(target), ...levelKeys(other)]) entries[storageKey] = 'keep original value'
  const cleared = removeSelectedProgress(entries, progressCategories, target)
  for (const storageKey of levelKeys(target)) assert.equal(cleared[storageKey], undefined)
  for (const storageKey of levelKeys(other)) assert.equal(cleared[storageKey], entries[storageKey])
  assert.deepEqual(JSON.parse(cleared[key('completed')]), [other])
  assert.deepEqual(JSON.parse(cleared[key('challenge-route-skips')]), [other])
  assert.deepEqual(JSON.parse(cleared[key('learning-record')]), { [other]: record })
  assert.deepEqual(JSON.parse(cleared[key('challenge-scores')]), { [other]: results[other] })
  assert.equal(cleared[key('last-lesson')], undefined)
  assert.equal(cleared[key('last-challenge')], entries[key('last-challenge')])
  assert.equal(cleared[key('locale')], entries[key('locale')])
  assert.equal(cleared[key('algorithms')], entries[key('algorithms')])
  assert.equal(removeSelectedProgress(entries, ['learning'], other)[key('last-lesson')], target)
  assert.equal(removeSelectedProgress(entries, ['challenges'], other)[key('last-challenge')], undefined)
  assert.equal(removeSelectedProgress(entries, ['algorithms'], target), entries)
  assert.equal(removeSelectedProgress(cleared, progressCategories, target), cleared)
})

test('clearing goals for one level handles old achieved goals, modern archives and focus history without modifying scores', () => {
  const achieved = { 'grid:1': { metricId: 'turns', preference: 'lower', target: 3, baseline: 4, achieved: 3 } }
  const archivedA = { levelId: 'A', id: '1' }, archivedB = { levelId: 'B', id: '2' }
  const goalKey = key('challenge-goals'), focusKey = key('replay-focus-history'), scoreKey = key('challenge-scores')
  const legacy = { [goalKey]: JSON.stringify({ A: achieved, B: achieved }) }
  assert.deepEqual(JSON.parse(removeSelectedProgress(legacy, ['goals'], 'A')[goalKey]), { B: achieved })
  const mixed = {
    [goalKey]: JSON.stringify({ A: achieved, B: achieved, _achieved: [archivedB, archivedA, { futureShape: true }] }),
    [focusKey]: JSON.stringify([archivedA, archivedB]),
    [scoreKey]: JSON.stringify({ A: { latest: 'retained' } }),
  }
  const cleared = removeSelectedProgress(mixed, ['goals'], 'A')
  assert.deepEqual(JSON.parse(cleared[goalKey]), { B: achieved, _achieved: [archivedB, { futureShape: true }] })
  assert.deepEqual(JSON.parse(cleared[focusKey]), [archivedB])
  assert.equal(cleared[scoreKey], mixed[scoreKey])
  const onlyArchive = { [goalKey]: JSON.stringify({ _achieved: [archivedA] }) }
  assert.deepEqual(removeSelectedProgress(onlyArchive, ['goals'], 'A'), {})
})

test('unknown aggregate formats are left untouched; a malformed target cannot widen a request', () => {
  const opaque = {
    [key('challenge-scores')]: 'old binary text',
    [key('completed')]: '{"A":"not a completion list"}',
    [key('challenge-goals')]: '[{"levelId":"A"}]',
    [key('last-challenge')]: '{"levelId":"A","futureProperty":5}',
    [key('learning-record')]: '{"B":5}',
    [key('replay-focus-history')]: '{"A":{}}',
  }
  assert.equal(removeSelectedProgress(opaque, progressCategories, 'A'), opaque)
  for (const invalid of ['', '*', 'a:b', '../all']) {
    assert.equal(isProgressLevelId(invalid), false)
    assert.throws(() => removeSelectedProgress(opaque, progressCategories, invalid), /invalid-progress-level/)
  }
})

test('clearing one match preserves another level’s session navigation and unrelated categories', context => {
  const a = key('arena-match:a:timed'), b = key('arena-match:b:timed'), draft = key('challenge-draft:a')
  installStore(context, 'localStorage', { [a]: 'A', [b]: 'B', [draft]: 'source' })
  const pointer = key('arena-reload'), navigation = JSON.stringify({ levelId: 'b', mode: 'timed', fromRoute: false })
  const session = installStore(context, 'sessionStorage', { [pointer]: navigation })
  clearProgressCategories(['matches'], 'a')
  assert.equal(session.getItem(pointer), navigation)
  assert.deepEqual(readProgressEntries(), { [b]: 'B', [draft]: 'source' })
  clearProgressCategories(['drafts'], 'b')
  assert.equal(session.getItem(pointer), navigation)
  clearProgressCategories(['matches'], 'b')
  assert.equal(session.getItem(pointer), null)
  assert.deepEqual(readProgressEntries(), { [draft]: 'source' })
})
