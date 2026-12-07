import assert from 'node:assert/strict'
import test from 'node:test'
import { RoyalMatch, type RoyalKind, type RoyalMove } from '../src/web/minigames/royalRules'
import chess from '../src/web/minigames/puzzles/chess.json' with { type: 'json' }
import xiangqi from '../src/web/minigames/puzzles/xiangqi.json' with { type: 'json' }
import chessWins from './fixtures/minigames/chess-mates.json' with { type: 'json' }
import xiangqiWins from './fixtures/minigames/xiangqi-mates.json' with { type: 'json' }
import { openStonePuzzle, solvedStonePuzzle, stonePuzzles } from '../src/web/minigames/stoneCampaign'
import { computerMove, goGroup, placeStone } from '../src/web/minigames/stoneRules'
import gomokuWins from './fixtures/minigames/gomoku-solutions.json' with { type: 'json' }
import goWins from './fixtures/minigames/go-solutions.json' with { type: 'json' }
import halmaWins from './fixtures/minigames/halma-solutions.json' with { type: 'json' }

type Witness = { [move: string]: true | Witness }
const coordinateMove = (move: RoyalMove) => move.from + move.to + ('promotion' in move ? move.promotion ?? '' : '')

function replayMate(match: RoyalMatch, proof: Witness, remaining: number) {
  assert.ok(remaining >= 1)
  const [key] = Object.keys(proof)
  const move = match.legal().find(option => coordinateMove(option) === key)
  assert.ok(move, 'legal attacking move ' + key)
  match.play(move.from, move.to, 'promotion' in move ? move.promotion : undefined)
  if (!match.result()) {
    const defenses = proof[key]
    assert.notEqual(defenses, true)
    const replies = match.legal()
    assert.deepEqual(replies.map(coordinateMove).sort(), Object.keys(defenses).sort(), 'covers every legal defense')
    for (const reply of replies) {
      match.play(reply.from, reply.to, 'promotion' in reply ? reply.promotion : undefined)
      replayMate(match, (defenses as Witness)[coordinateMove(reply)] as Witness, remaining - 1)
      match.undo()
    }
  } else {
    assert.equal(match.result()?.winner, 'w')
    assert.ok(['mate', 'trapped'].includes(match.result()!.reason))
  }
  match.undo()
}

for (const kind of ['chess', 'xiangqi'] satisfies RoyalKind[]) {
  test(kind + ' publishes fifty distinct positions with forced wins against every defense', () => {
    const levels = kind === 'chess' ? chess : xiangqi
    const wins = (kind === 'chess' ? chessWins : xiangqiWins) as unknown as Witness[]
    assert.equal(levels.length, 50)
    assert.equal(new Set(levels.map(p => p.fen.split(' ')[0])).size, 50)
    for (const [i, level] of levels.entries()) {
      const match = new RoyalMatch(kind, level.fen)
      assert.equal(match.engine.turn(), 'w')
      assert.equal(match.result(), undefined)
      replayMate(match, wins[i], level.moves)
      assert.equal(match.engine.fen(), level.fen)
    }
  })
}

for (const game of ['gomoku', 'go', 'halma'] as const) {
  test(game + ' has fifty different playable positions that meet their move limits', () => {
    const levels = stonePuzzles[game]
    const solutions = { gomoku: gomokuWins, go: goWins, halma: halmaWins }[game]
    assert.equal(levels.length, 50)
    assert.equal(new Set(levels.map(p => JSON.stringify([p.black, p.white]))).size, 50)
    for (const [i, level] of levels.entries()) {
      let match = openStonePuzzle(game, level)
      assert.equal(match.cells.filter(cell => cell === 1).length, level.black.length)
      assert.equal(match.cells.filter(cell => cell === 2).length, level.white.length)
      if (game === 'gomoku') assert.equal(level.black.length, level.white.length)
      if (game === 'halma') assert.equal(level.black.length + level.white.length, 20)
      if (game === 'go') match.cells.forEach((cell, at) => { if (cell) assert.ok(goGroup(match.cells, at).liberties.length) })
      const line = solutions[i]
      assert.ok(line.length <= level.moves)
      for (const step of line) {
        assert.equal(solvedStonePuzzle(match, level), false)
        const [from, to] = Array.isArray(step) ? step : [undefined, step]
        const result = placeStone(match, to, from)
        assert.ok('next' in result)
        match = result.next
        if (game === 'halma') match.turn = 1
        else if (!solvedStonePuzzle(match, level)) match = computerMove(match)
      }
      assert.equal(solvedStonePuzzle(match, level), true, 'level ' + (i + 1))
    }
  })
}
