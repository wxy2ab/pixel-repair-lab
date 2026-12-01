import assert from 'node:assert/strict'
import test from 'node:test'
import firstCrate from '../levels/2161-sokoban-first-nut-crate.json'
import { gridMapIdentity } from '../src/shared/gridMapIdentity'
import type { GridLevel, Position, Scenario } from '../src/shared/types'

function warehouse(extra: Partial<GridLevel> = {}): GridLevel {
  return {
    ...structuredClone(firstCrate) as GridLevel,
    tiles: ['######', '#....#', '#...##', '##...#', '######'], start: { x: 1, y: 1 },
    warehouse: { boxes: [{ x: 2, y: 1 }, { x: 3, y: 2 }], targets: [{ x: 4, y: 1 }, { x: 3, y: 2 }] },
    ...extra,
  }
}

function reflect(board: GridLevel): GridLevel {
  const mirror = ({ x, y }: Position) => ({ x: board.tiles[0].length - 1 - x, y })
  return { ...board, tiles: board.tiles.map(row => [...row].reverse().join('')), start: mirror(board.start),
    warehouse: { boxes: board.warehouse!.boxes.map(mirror), targets: board.warehouse!.targets.map(mirror) } }
}

test('a warehouse retains its identity through naming, padding, mirroring, rotation and unordered crates', () => {
  const base = warehouse()
  const key = gridMapIdentity(base)
  const draft = reflect(base)
  draft.id = 'a-different-id'
  draft.title = { zh: '改名', en: 'Renamed' }
  draft.solutionCards = []
  draft.cards.reverse()
  draft.cards[0].id = 'renamed-button'
  draft.cards[0].label = draft.title
  draft.warehouse!.boxes.reverse()
  draft.warehouse!.targets.reverse()
  assert.equal(gridMapIdentity(draft), key)

  // Transpose both axes, then pad at the left and bottom.
  const transpose = ({ x, y }: Position) => ({ x: y + 2, y: x })
  const tiles = [...base.tiles[0]].map((_, x) => '##' + base.tiles.map(row => row[x]).join(''))
  const rotated = warehouse({ tiles: [...tiles, '#'.repeat(tiles[0].length)], start: transpose(base.start),
    warehouse: { boxes: base.warehouse!.boxes.map(transpose), targets: base.warehouse!.targets.map(transpose) } })
  assert.equal(gridMapIdentity(rotated), key)
})

test('the starting cell, floor, overlapping targets and turn limits change the puzzle', () => {
  const base = warehouse()
  const key = gridMapIdentity(base)
  assert.notEqual(gridMapIdentity({ ...base, start: { x: 1, y: 2 } }), key)
  assert.notEqual(gridMapIdentity({ ...base, turnLimit: 7 }), key)
  assert.notEqual(gridMapIdentity({ ...base, tiles: ['######', '#....#', '#....#', '##...#', '######'] }), key)
  assert.notEqual(gridMapIdentity(warehouse({ warehouse: { ...base.warehouse!, targets: [base.start, { x: 3, y: 2 }] } })), key)
})

test('direction-limited controls, helpers and moving hazards preserve the original orientation', () => {
  const base = warehouse()
  for (const changed of [
    { ...base, cards: base.cards.slice(0, 2) },
    { ...base, helpers: ['move_east'] },
    { ...base, enemies: [{ path: [{ x: 1, y: 2 }] }] },
  ]) {
    assert.notEqual(gridMapIdentity(changed), gridMapIdentity(base))
    assert.notEqual(gridMapIdentity(changed), gridMapIdentity(reflect(changed)))
  }
})

test('variants inherit from the main map and all maps share one orientation', () => {
  const base = warehouse()
  const second = warehouse({ start: { x: 1, y: 2 } })
  const scenario = ({ tiles, start, warehouse, objectives }: GridLevel): Scenario => ({ tiles, start, warehouse, objectives })
  const key = gridMapIdentity({ ...base, variants: [{ start: second.start }] })
  assert.equal(gridMapIdentity({ ...base, variants: [scenario(second)] }), key)
  assert.equal(gridMapIdentity({ ...reflect(base), variants: [scenario(reflect(second))] }), key)
  assert.notEqual(gridMapIdentity({ ...base, variants: [scenario(reflect(second))] }), key)
  assert.notEqual(gridMapIdentity(base), key)
})

test('grid identities track gates, patrol order, program inputs and ordered submission goals', () => {
  const base = warehouse({ warehouse: undefined, objectives: [{ type: 'submit', values: ['a'] }, { type: 'submit', values: ['b'] }],
    devices: [{ id: 'light', kind: 'cannon', x: 4, y: 1, direction: 'left', period: 2 }, { id: 'fuse', kind: 'switch', x: 2, y: 1 }],
    enemies: [{ path: [{ x: 3, y: 1 }, { x: 3, y: 2 }] }], input: { first: 1, second: 2 } })
  const key = gridMapIdentity(base)
  assert.equal(gridMapIdentity({ ...base, devices: [...base.devices!].reverse() }), key)
  assert.notEqual(gridMapIdentity({ ...base, devices: [{ id: 'light', kind: 'cannon', x: 4, y: 1, direction: 'left', period: 3 }] }), key)
  assert.notEqual(gridMapIdentity({ ...base, enemies: [{ path: [...base.enemies![0].path].reverse() }] }), key)
  assert.notEqual(gridMapIdentity({ ...base, input: { second: 2, first: 1 } }), key)
  assert.notEqual(gridMapIdentity({ ...base, objectives: [...base.objectives].reverse() }), key)
})

test('renaming a switch preserves its wire; reconnecting a door or changing a pick result changes gameplay', () => {
  const withGate = (name: string, link: string, chest: string) => warehouse({ devices: [
    { kind: 'switch', x: 1, y: 2, id: name }, { kind: 'switch', x: 2, y: 2, id: 'spare' },
    { kind: 'door', x: 3, y: 3, id: 'door', switchId: link }, { kind: 'chest', x: 4, y: 3, id: chest },
  ] })
  const key = gridMapIdentity(withGate('trigger', 'trigger', 'cell'))
  assert.equal(gridMapIdentity(withGate('button', 'button', 'cell')), key)
  assert.notEqual(gridMapIdentity(withGate('trigger', 'spare', 'cell')), key)
  assert.notEqual(gridMapIdentity(withGate('trigger', 'trigger', 'spare-cell')), key)
})
