import assert from 'node:assert/strict'
import { test } from 'node:test'
import { computerMove, goScore, newMatch, passGo, placeStone, type StoneMatch } from '../src/web/minigames/stoneRules'
import { inGoal, starEdges, starMoves, starPoints, type Cell } from '../src/web/minigames/starCheckers'

const go = (x: number, y: number) => y * 9 + x
const five = (x: number, y: number) => y * 15 + x
const hex = (q: number, r: number) => starPoints.findIndex(p => p.q === q && p.r === r)
function play(match: StoneMatch, to: number, from?: number) {
  const result = placeStone(match, to, from)
  assert.ok('next' in result, JSON.stringify(result))
  return result.next
}
test('freestyle Gomoku counts five or an overline on either diagonal and respects board edges', () => {
  for (const slope of [-1, 1]) {
    const match = newMatch('gomoku'), y = slope === 1 ? 0 : 9
    for (const x of [0, 1, 2, 4, 5]) match.cells[five(x, y + x * slope)] = 1
    const next = play(match, five(3, y + 3 * slope))
    assert.equal(next.winner, 1)
    assert.equal(next.last.length, 6)
    assert.equal(match.cells[five(3, y + 3 * slope)], 0)
    assert.deepEqual(placeStone(next, 210), { error: 'illegal' })
  }
  const wrapped = newMatch('gomoku')
  for (const i of [12, 13, 14, 15]) wrapped.cells[i] = 1
  assert.equal(play(wrapped, 16).winner, null)
})
test('Gomoku computer wins before blocking and blocks an immediate threat', () => {
  const match = newMatch('gomoku')
  for (const x of [0, 1, 2, 3]) match.cells[five(x, 2)] = 2
  assert.equal(computerMove(match).last[0], five(4, 2))
  for (const x of [0, 1, 2, 3]) match.cells[five(x, 8)] = 1
  assert.equal(computerMove(match).winner, 1)
})
test('Go captures all neighboring groups without liberties and rejects suicide', () => {
  const match = newMatch('go')
  match.cells[go(1, 0)] = 2; match.cells[go(0, 1)] = 2
  assert.deepEqual(placeStone(match, go(0, 0)), { error: 'suicide' })
  for (const i of [go(2, 0), go(1, 1), go(0, 2)]) match.cells[i] = 1
  const next = play(match, go(0, 0))
  assert.deepEqual(next.captures, [2, 0])
  assert.equal(next.cells[go(1, 0)], 0)
  assert.equal(next.cells[go(0, 1)], 0)
  assert.deepEqual(placeStone(next, go(0, 0)), { error: 'occupied' })
})
test('Go simple ko forbids immediate recapture and permits it after an intervening exchange', () => {
  const match = newMatch('go')
  for (const p of [[1, 2], [3, 2], [2, 3]]) match.cells[go(p[0], p[1])] = 1
  for (const p of [[2, 2], [1, 1], [3, 1], [2, 0]]) match.cells[go(p[0], p[1])] = 2
  const captured = play(match, go(2, 1))
  assert.deepEqual(placeStone(captured, go(2, 2)), { error: 'ko' })
  const recaptured = play(play(play(captured, go(7, 7)), go(7, 6)), go(2, 2))
  assert.deepEqual(recaptured.captures, [1, 1])
})
test('Go double pass enters area scoring, respects neutral regions, dead stones and komi', () => {
  const start = newMatch('go'), pass = passGo(start), end = passGo(pass)
  assert.equal(play(pass, 3).passes, 0)
  assert.equal(end.passes, 2)
  assert.deepEqual(placeStone(end, 3), { error: 'illegal' })
  assert.deepEqual(goScore(end.cells), { black: 0, white: 6.5 })
  assert.equal(computerMove(pass).passes, 2)
  const split = start.cells.map((_, i): Cell => i % 9 < 4 ? 1 : i % 9 > 4 ? 2 : 0)
  split[go(1, 1)] = 0; split[go(6, 1)] = 0
  assert.deepEqual(goScore(split), { black: 36, white: 42.5 })
  split[go(1, 1)] = 2
  assert.deepEqual(goScore(split, new Set([go(1, 1)])), { black: 36, white: 42.5 })
  assert.equal(split[go(1, 1)], 2)
})
test('Chinese checkers has the six-arm 121-hole star and ten men in each opposite camp', () => {
  const match = newMatch('halma')
  assert.equal(starPoints.length, 121)
  assert.equal(new Set(starPoints.map(p => p.q + ',' + p.r)).size, 121)
  assert.deepEqual([1, 2].map(side => match.cells.filter(c => c === side).length), [10, 10])
  for (const [i, cell] of match.cells.entries()) if (cell) assert.equal(inGoal(i, cell), false)
  assert.equal(starEdges[hex(0, 0)].filter(p => p.step !== undefined).length, 6)
})
test('Chinese checkers chains jumps over either color in one turn without captures or following a step', () => {
  const match = newMatch('halma')
  match.cells.fill(0)
  const from = hex(-4, 0), to = hex(2, 0)
  match.cells[from] = 1; match.cells[hex(-3, 0)] = 2; match.cells[hex(-1, 0)] = 1; match.cells[hex(1, 0)] = 2
  const choices = starMoves(match.cells, from)
  assert.deepEqual(choices.get(to), [from, hex(-2, 0), hex(0, 0), to])
  assert.equal(choices.has(hex(3, 0)), false)
  assert.equal(choices.has(from), false)
  const next = play(match, to, from)
  assert.equal(next.turn, 2)
  assert.equal(next.cells[from], 0)
  assert.equal(next.cells[to], 1)
  assert.equal(next.cells.filter(Boolean).length, match.cells.filter(Boolean).length)
})
test('Chinese checkers ends only after the final piece arrives, and computer can finish the game', () => {
  const match = newMatch('halma')
  match.cells.fill(0)
  const goal = starPoints.flatMap((_, i) => inGoal(i, 1) ? [i] : [])
  for (const i of goal) match.cells[i] = 1
  const last = goal.at(-1)!
  const outside = starEdges[last].find(edge => edge.step !== undefined && !inGoal(edge.step, 1))!.step!
  match.cells[last] = 0; match.cells[outside] = 1
  assert.equal(play(match, last, outside).winner, 1)
  let cpu = newMatch('halma')
  for (let turns = 0; turns < 300 && !cpu.winner; turns++) {
    const next = computerMove(cpu)
    assert.ok(next.last.length >= 2)
    assert.deepEqual(starMoves(cpu.cells, next.last[0]).get(next.last.at(-1)!), next.last)
    cpu = next
  }
  assert.ok(cpu.winner)
})
