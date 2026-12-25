import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { FREE_REVERSI_ROWS, REVERSI_LEVELS } from '../src/web/minigames/reversi/levels'
import { computerReversi, createReversi, playReversi, reversiMoves } from '../src/web/minigames/reversiRules'

// Black moves in complete wins against the actual computer player, indexed from the top left.
const wins = [
  [8,13,4,1,3,11,19,27,17,33,26,29,22,25],
  [2,28,3,27,33,17,16,12,13,18],
  [9,3,19,11,13,25,34,26,32,31,7,29,1,5,28,10],
  [27,11,23,18,22,31,30,34,6,13,9,1,29,10],
  [26,37,44,54,9,12,43,16,46,61,51,52,4,32,38,59,22,23,21,2,25,39,41],
  [19,13,45,53,43,60,4,29,42,46,17,10,26,59,32,31,39,33,30],
  [11,20,21,1,13,2,4,9,5,15,23,44,30,31,26,24,39,55,47,62,16,33,53,52,60,59,57,49],
  [45,11,34,3,54,9,5,47,53,43,25,17,24,33,32,50,61,59,31,20,21,29,23,39],
  [46,42,44,39,19,33,21,22,41,58,8,48,56,40,7,24,29,15,61,57,31,47,63,6,13,11,54,1],
  [20,19,6,14,18,1,8,34,29,3,17,23,30,24,42,45,33,53,61,55,41,57,40,58],
  [10,17,2,0,3,1,16,34,13],
  [14,45,61,13,15,43,54,47,18,3,1,4,39,51,10,31,30,57,9,58,40,60,32,33,16],
  [25,11,29,14,3,12,42,43,48,56,53,45,60,58,57,61,46],
  [44,53,12,61,47,30,26,17,46,49,29,39,22,6,4,34,59,32,41,58,40],
  [24,44,33,14,43,6,45,47,59,61,46,4,63,62,3,1,17,9],
  [3,0,2,17,8,18,26,5,30,32,11],
  [45,12,30,26,29,5,7,51,11,1,3,9,17,43,24,41,40,53,57,60,56,61],
  [30,43,53,15,21,37,23,26,9,1,7,57,5,11,3,25,32,49,59,56],
  [20,19,5,47,45,61,4,41,63,55,32,52,24,17,8,60,2,0,58,56,49],
  [51,49,52,41,20,25,5,33,50,16,2,10,57,13,3],
  [10,17,13,1,25,2,22,29,28,33,31],
  [51,25,42,61,9,49,62,45,57,11,60,20,2,4,5,6,22],
  [2,37,34,16,4,10,17,18,51,60,42,5,48,58,56],
  [20,44,30,14,51,5,53,26,25,41,61,59,12,3,11,2,0],
  [19,22,43,11,31,1,46,21,39,3,9,12,6,16,5,42,54,53,33,32,59,51,60],
  [25,5,29,17,3,1,34,27,32],
  [29,10,43,3,51,12,33,40,46,4,47,63,52,17,53,16,60,24,56,59,57,42],
  [61,54,31,60,34,30,1,29,57,3,11,9,24,4,16,25,5,15,48,6],
  [31,63,44,1,61,59,43,3,17,15,51,13,12,14,5,9,41,42,50,56,48,49],
  [11,1,25,0,4,12,8,43,44,33,41,13,5,61,49,60,57],
  [8,25,9,29,18,13,5,34,2,0,4],
  [38,18,43,45,46,62,17,11,12,3,23,14,22,6,5,1,59,0,60],
  [26,33,52,46,19,40,41,59,53,17,62,1,8,2,4,5],
  [21,18,51,44,41,58,40,38,19,52,24,48,15,11,31,60,30,16,3,4,0,6,53,62],
  [37,51,21,25,20,22,6,62,52,60,12,3,39,57,59,46,55,11,48,41,8,9],
  [10,2,4,12,17,23,27,24,30,32],
  [1,33,41,52,43,20,54,49,10,29,46,60,38,12,58,3,23,22,5,6],
  [45,34,37,57,59,40,41,24,60,12,16,52,2,11,4],
  [45,43,16,60,12,11,39,22,6,41,58,25,55,4,46,62,3,1,9,57,54,33],
  [45,52,22,37,51,53,19,30,38,60,12,55,10,5,3,13,62,14,9],
  [35,13,19,0,3,25,24,10,32,30],
  [2,13,4,44,33,25,17,32,50,41,58,61,52,62],
  [21,43,53,23,6,18,25,1,30,45,46,4,2,61,50,57,8,41,17,58],
  [19,54,29,47,22,55,42,61,9,4,41,59,62,11,50,2,56],
  [10,11,30,13,12,38,37,2,16,5,40,33,6,41,50,60,52,57,48,23,22],
  [6,29,23,33,7,9,19,1,2,12],
  [43,41,18,24,52,62,54,59,8,39,11,3,51,5,9,38,14,22,7,15,50,57],
  [20,30,50,4,22,2,60,17,18,6,14,42,41,40,24,56,57,58],
  [12,50,29,22,49,33,51,19,39,5,46,54,60,59,3,55,13,21],
  [5,12,2,38,17,29,55,43,54,61,30,47,44,62,34,25,50,22,14,13,49,48,7],
]

// Ignore translations, rotations and reflections when comparing board shapes.
function boardShape(rows: string[]): string {
  const points = rows.flatMap((row, y) => [...row].flatMap((cell, x) => cell === '#' ? [] : [[x, y]]))
  const variants: string[] = []
  for (let transform = 0; transform < 8; transform++) {
    const transformed = points.map(([originalX, originalY]) => {
      let x = originalX, y = originalY
      if (transform & 1) x = -x
      if (transform & 2) y = -y
      if (transform & 4) [x, y] = [y, x]
      return [x, y]
    })
    const left = Math.min(...transformed.map(([x]) => x)), top = Math.min(...transformed.map(([, y]) => y))
    variants.push(transformed.map(([x, y]) => `${x - left},${y - top}`).sort().join(';'))
  }
  return variants.sort()[0]
}

// Changing the position or orientation of an opening does not make it a new layout.
function openingLayout(rows: string[]): string {
  const pieces = rows.flatMap((row, y) => [...row].flatMap((cell, x) => cell === 'B' || cell === 'W' ? [{ x, y, cell }] : []))
  const variants: string[] = []
  for (let transform = 0; transform < 8; transform++) {
    const transformed = pieces.map(piece => {
      let { x, y } = piece
      if (transform & 1) x = -x
      if (transform & 2) y = -y
      if (transform & 4) [x, y] = [y, x]
      return { x, y, cell: piece.cell }
    })
    const left = Math.min(...transformed.map(piece => piece.x)), top = Math.min(...transformed.map(piece => piece.y))
    variants.push(transformed.map(({ x, y, cell }) => `${x - left},${y - top},${cell}`).sort().join(';'))
  }
  return variants.sort()[0]
}

test('each irregular level starts with moves for both players and has a winning replay', () => {
  assert.equal(REVERSI_LEVELS.length, 50)
  assert.equal(REVERSI_LEVELS.length, wins.length)
  const shapes = new Set<string>(), openings = new Set<string>()
  for (const [index, level] of REVERSI_LEVELS.entries()) {
    assert.equal(level.scenario, index + 1)
    assert.ok(level.rows.some(row => row.includes('#')))
    const squares = level.rows.flatMap((row, y) => [...row].flatMap((cell, x) => cell === '#' ? [] : [{ x, y }]))
    const width = Math.max(...squares.map(({ x }) => x)) - Math.min(...squares.map(({ x }) => x)) + 1
    const height = Math.max(...squares.map(({ y }) => y)) - Math.min(...squares.map(({ y }) => y)) + 1
    assert.ok(squares.length < width * height, `level ${level.scenario}: rectangular board`)
    const reachable = new Set([`${squares[0].x},${squares[0].y}`]), pending = [squares[0]]
    while (pending.length) {
      const { x, y } = pending.pop()!
      for (const [dx, dy] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
        const key = `${x + dx},${y + dy}`
        if (level.rows[y + dy]?.[x + dx] !== undefined && level.rows[y + dy][x + dx] !== '#' && !reachable.has(key)) {
          reachable.add(key)
          pending.push({ x: x + dx, y: y + dy })
        }
      }
    }
    assert.equal(reachable.size, squares.length, `level ${level.scenario}: disconnected board`)
    const shape = boardShape(level.rows), opening = openingLayout(level.rows)
    assert.ok(!shapes.has(shape), `level ${level.scenario}: repeated board shape`)
    assert.ok(!openings.has(opening), `level ${level.scenario}: repeated opening layout`)
    shapes.add(shape)
    openings.add(opening)
    let match = createReversi(level.rows)
    assert.equal(match.turn, 1)
    assert.ok(reversiMoves(match, 1).length && reversiMoves(match, 2).length)
    let moveIndex = 0
    while (match.winner === null) {
      if (match.turn === 1) {
        const at = wins[index][moveIndex++]
        assert.ok(reversiMoves(match).includes(at), `level ${level.scenario}: invalid move ${at}`)
        match = playReversi(match, at)
      } else {
        match = computerReversi(match)
      }
    }
    assert.equal(moveIndex, wins[index].length)
    assert.equal(match.winner, 1, `level ${level.scenario} must be winnable`)
  }
})

test('free play has the standard opening', () => {
  const match = createReversi(FREE_REVERSI_ROWS)
  assert.equal(match.width, 8)
  assert.equal(match.height, 8)
  assert.equal(reversiMoves(match).length, 4)
})

test('campaign entries correspond one-to-one to the playable boards', () => {
  const directory = new URL('../levels/minigames/reversi/', import.meta.url)
  const files = readdirSync(directory).filter(file => file.endsWith('.json')).sort()
  assert.equal(files.length, 50)
  const ids = new Set<string>(), orders = new Set<number>(), scenarios = new Set<number>()
  for (const file of files) {
    const level = JSON.parse(readFileSync(new URL(file, directory), 'utf8'))
    assert.equal(level.kind, 'mini-game')
    assert.equal(level.game, 'reversi')
    assert.equal(typeof level.id, 'string')
    const number = String(level.scenario).padStart(2, '0')
    assert.equal(level.id, `mini-reversi-${number}`)
    assert.equal(file, `${number}.json`)
    assert.equal(level.order, level.scenario)
    assert.ok(!ids.has(level.id), `duplicate level id ${level.id}`)
    assert.ok(!orders.has(level.order), `duplicate level order ${level.order}`)
    assert.ok(!scenarios.has(level.scenario), `duplicate scenario ${level.scenario}`)
    assert.ok(level.title?.zh && level.title?.en, `${file} needs both titles`)
    ids.add(level.id); orders.add(level.order); scenarios.add(level.scenario)
  }
  const expected = Array.from({ length: 50 }, (_, index) => index + 1)
  assert.deepEqual([...orders].sort((a, b) => a - b), expected)
  assert.deepEqual([...scenarios].sort((a, b) => a - b), expected)
  assert.deepEqual([...scenarios].sort((a, b) => a - b), REVERSI_LEVELS.map(level => level.scenario))
})
