import { expect, test } from '@playwright/test'
import { kenkenPuzzles, sudokuPuzzles } from '../src/web/minigames/numberPuzzles'
import { computerMove, RoyalMatch } from '../src/web/minigames/royalRules'
import chess from '../src/web/minigames/puzzles/chess.json' with { type: 'json' }
import xiangqi from '../src/web/minigames/puzzles/xiangqi.json' with { type: 'json' }
import chessWins from './fixtures/minigames/chess-mates.json' with { type: 'json' }
import xiangqiWins from './fixtures/minigames/xiangqi-mates.json' with { type: 'json' }
import gomokuWins from './fixtures/minigames/gomoku-solutions.json' with { type: 'json' }
import goWins from './fixtures/minigames/go-solutions.json' with { type: 'json' }
import halmaWins from './fixtures/minigames/halma-solutions.json' with { type: 'json' }

test('sudoku marks wrong entries on input and clears each mark on correction or erase', async ({ page }) => {
  await page.goto('/#minigames/sudoku/1')
  const grid = page.getByRole('group', { name: '数独棋盘' })
  const first = grid.locator('[data-cell="2"]')
  const second = grid.locator('[data-cell="3"]')
  const marked = grid.locator('[aria-invalid="true"]')
  const feedback = page.locator('.number-feedback')
  await expect(first).toBeVisible()
  await expect(marked).toHaveCount(0)

  await first.click()
  await page.getByRole('group', { name: '数字键盘' }).getByRole('button', { name: '8' }).click()
  await expect(first).toHaveAttribute('data-error', 'true')
  await second.press('1')
  await expect(marked).toHaveCount(2)
  await expect(feedback).toContainText('有 2 格需要修改')

  await first.press('4')
  await expect(marked).toHaveCount(1)
  await expect(second).toHaveAttribute('aria-invalid', 'true')
  await second.click()
  await page.getByRole('button', { name: '擦除' }).click()
  await expect(marked).toHaveCount(0)
  await expect(feedback).not.toContainText('需要修改')
})

for (const [game, bank] of Object.entries({ sudoku: sudokuPuzzles, kenken: kenkenPuzzles })) {
  test(game + ' records its fiftieth puzzle only after filling every cell', async ({ page }) => {
    await page.goto('/#minigames/' + game + '/50')
    await expect(page.locator('.mini-stage-count')).toHaveText('已通关 0 / 50')
    const puzzle = bank[49]
    for (const [i, digit] of puzzle.solution.entries()) {
      if (puzzle.givens[i]) continue
      await page.locator('[data-cell="' + i + '"]').press(String(digit))
    }
    await expect(page.locator('.number-feedback')).toContainText('全部正确')
    await expect(page.locator('.mini-stage-count')).toHaveText('已通关 1 / 50')
    await page.reload()
    await expect(page.locator('.mini-stage-picker summary')).toContainText('本关已通关')
  })
}

type Witness = { [move: string]: true | Witness }
for (const game of ['chess', 'xiangqi'] as const) {
  test(game + ' can complete the fiftieth endgame against the computer', async ({ page }) => {
    await page.goto('/#minigames/' + game + '/50')
    const position = (game === 'chess' ? chess : xiangqi)[49]
    const match = new RoyalMatch(game, position.fen)
    let proof = (game === 'chess' ? chessWins : xiangqiWins)[49] as unknown as Witness
    for (let turn = 0; turn < position.moves; turn++) {
      const attack = Object.keys(proof)[0]
      await expect(page.locator('.royal-instruction')).not.toContainText('电脑正在思考')
      await page.locator('[data-square="' + attack.slice(0, 2) + '"]').click()
      await page.locator('[data-square="' + attack.slice(2, 4) + '"]').click()
      match.play(attack.slice(0, 2), attack.slice(2, 4), attack[4])
      if (match.result()) break
      const reply = computerMove(match)!
      const promotion = 'promotion' in reply ? reply.promotion : undefined
      match.play(reply.from, reply.to, promotion)
      proof = (proof[attack] as Witness)[reply.from + reply.to + (promotion ?? '')] as Witness
    }
    await expect(page.locator('.mini-stage-count')).toHaveText('已通关 1 / 50')
  })
}

for (const [game, bank] of Object.entries({ gomoku: gomokuWins, go: goWins, halma: halmaWins })) {
  test(game + ' registers a victory using the fiftieth board and its move limit', async ({ page }) => {
    await page.goto('/#minigames/' + game + '/50')
    for (const step of bank[49]) {
      await expect(page.locator('.stone-score strong')).not.toContainText('电脑思考中')
      for (const square of Array.isArray(step) ? step : [step]) {
        await page.locator('[data-point="' + square + '"]').click()
      }
    }
    await expect(page.locator('.stone-score strong')).toHaveText('本关完成')
    await expect(page.locator('.mini-stage-count')).toHaveText('已通关 1 / 50')
  })
}
