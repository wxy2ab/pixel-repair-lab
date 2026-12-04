import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import { runProgram } from '../src/engine/run'
import { checkGameReference } from '../src/server/challengeReference'
import { cardsToPython } from '../src/shared/cards'
import { buildEnhancedWarehouseLevel, importSokobanLayouts } from '../src/shared/enhancedWarehouseImport'
import { defaultSokobanPage, parseSokobanSource, sokobanExportBookmark } from '../src/shared/sokobanPackSource'

const sample = JSON.parse(readFileSync(new URL('../levels/8599-enhanced-pressure-relay.json', import.meta.url), 'utf8'))
const { design, solution } = sample.warehouse.enhanced

test('imports the exact two layers, preserves puzzle IDs and reports unavailable rows without losing good puzzles', () => {
  const data = { puzzles: [
    { puzzleid: 135621, name: 'Room 1-78', position: 78, design, solution },
    { puzzleid: 135622, name: 'Room 1-79', design: null },
    { puzzleid: 135621, design },
  ], skipped: [{ puzzleid: 135623, reason: '403' }] }
  const result = importSokobanLayouts(JSON.stringify(data))
  assert.equal(result.issues.length, 2)
  assert.equal(result.levels.length, 1)
  const [level] = result.levels
  assert.equal(level.id, 'sokoban-online-135621')
  assert.equal(level.order, 8678)
  assert.deepEqual(level.title, { zh: '房间 1-78', en: 'Room 1-78' })
  assert.deepEqual(level.tiles, sample.tiles)
  assert.deepEqual(level.start, sample.start)
  assert.deepEqual(level.warehouse, sample.warehouse)
  assert.deepEqual(importSokobanLayouts(JSON.stringify({ data: { puzzle: data.puzzles[0] } })).levels[0], level)
  assert.deepEqual(importSokobanLayouts(design.replaceAll('\n', '\r\n')).levels[0].warehouse?.enhanced, { design })
  assert.throws(() => buildEnhancedWarehouseLevel(design, 'R', { id: 'bad', order: 1, title: sample.title }))
})

test('reads classic Sokoban Online and XSB tiles, including boxes and players already on targets', () => {
  const data = { data: { puzzleid: 3, puzzletype: 'classic', design: '######\n#+$*##\n######' } }
  const [level] = importSokobanLayouts(JSON.stringify(data)).levels
  assert.equal(level.warehouse?.enhanced?.design.split('\n')[1], '##__.H@1__$H.H$H##__##__')
  assert.equal(level.warehouse?.targets.length, 2)
  assert.deepEqual(level.start, { x: 1, y: 1 })
})

test('imports a long two-worker magnet route as a runnable mouse-card program', () => {
  const room = JSON.parse(readFileSync(new URL('../levels/8678-factory-i-room-78.json', import.meta.url), 'utf8'))
  const { design, solution } = room.warehouse.enhanced
  const level = buildEnhancedWarehouseLevel(design, solution, room, 'expert')
  assert.ok(level.solutionCards.length <= 100)
  assert.equal(level.solutionCards.some(card => card.cardId === 'three-steps'), true)
  assert.equal(runProgram(level, cardsToPython(level.cards, level.solutionCards)).won, true)
  const wrongCards = { ...level, solutionCards: [{ cardId: 'left' }] }
  assert.equal(checkGameReference(wrongCards, { path: '' }, [level])[0]?.path, '/solutionCards')
})

test('the bookmark exports one page mixing signed-in and public layouts and skips unavailable rooms', async () => {
  const source = parseSokobanSource(defaultSokobanPage)
  assert.deepEqual(source, { kind: 'pack', path: 'adventure/factory-i', page: 3 })
  assert.deepEqual(parseSokobanSource('https://www.sokobanonline.com/play/adventure/factory-i/page-3'), source)
  assert.deepEqual(parseSokobanSource('https://www.sokobanonline.com/play/adventure/factory-i/135621_room-1-78'), { kind: 'puzzle', id: 135621 })
  assert.throws(() => parseSokobanSource('https://example.org/play/adventure/factory-i'))
  const bookmark = sokobanExportBookmark(source)
  const calls: string[] = []
  let downloaded: Blob | undefined
  let done!: (result: string) => void
  const finish = new Promise<string>(resolve => { done = resolve })
  const link = { click() {}, remove() {} }
  runInNewContext(decodeURIComponent(bookmark.slice('javascript:'.length)), {
    location: { origin: 'https://www.sokobanonline.com' },
    async fetch(url: string, options: { credentials: string }) {
      calls.push(url)
      assert.equal(options.credentials, 'same-origin')
      const details: Record<string, unknown> = {
        '/api/v1/packs/by-path/adventure/factory-i?page=3': { items: [
          { puzzleid: 7, name: 'Member room' }, { puzzleid: 8, name: 'Public room' }, { puzzleid: 9, name: 'Unavailable room' },
        ] },
        '/api/v1/me/puzzles/7': { puzzle: { design } },
        '/api/v1/me/puzzles/8': { design: null },
        '/api/v1/puzzles/8': { design: '#####\n#@$.#\n#####', puzzletype: 'classic' },
        '/api/v1/me/puzzles/9': { design: null },
        '/api/v1/puzzles/9': { design: null },
      }
      assert.ok(Object.hasOwn(details, url), url)
      const data = details[url]
      return { ok: true, json: () => ({ data }) }
    },
    Blob, URL: { createObjectURL(blob: Blob) { downloaded = blob; return 'blob:test' } },
    document: { createElement: () => link, body: { append() {} } },
    alert: done, setTimeout() {},
  })
  assert.match(await finish, /Exported 2, skipped 1/)
  assert.deepEqual(calls, ['/api/v1/packs/by-path/adventure/factory-i?page=3', '/api/v1/me/puzzles/7',
    '/api/v1/me/puzzles/8', '/api/v1/puzzles/8', '/api/v1/me/puzzles/9', '/api/v1/puzzles/9'])
  const output = JSON.parse(await downloaded!.text())
  assert.equal(output.page, 3)
  assert.equal(output.skipped[0].puzzleid, 9)
  assert.deepEqual(importSokobanLayouts(JSON.stringify(output)).levels.map(level => level.id), ['sokoban-online-7', 'sokoban-online-8'])
})

test('an expired login stops the bookmark before public fallback or file creation', async () => {
  const bookmark = sokobanExportBookmark({ kind: 'puzzle', id: 7 })
  const calls: string[] = []
  const alert = new Promise<string>(resolve => {
    runInNewContext(decodeURIComponent(bookmark.slice('javascript:'.length)), {
      location: { origin: 'https://www.sokobanonline.com' }, alert: resolve,
      async fetch(path: string) { calls.push(path); return { ok: false, status: 401 } },
    })
  })
  assert.match(await alert, /Sign in on the site/)
  assert.deepEqual(calls, ['/api/v1/me/puzzles/7'])
})
