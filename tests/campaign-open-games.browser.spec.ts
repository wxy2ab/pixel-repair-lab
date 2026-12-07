import { expect, test, type Page } from '@playwright/test'

type GamePage = {
  stationGame: { phase(): string; restart(): void; pause(): void; state?(): Record<string, unknown> }
  __omGame?: { getState(): Record<string, unknown> }
}

async function open(page: Page, id: string, level: number) {
  await page.goto(`/minigames/opengame/${id}/index.html?lang=en&level=${level}`)
  await expect.poll(() => page.evaluate(() => (window as unknown as GamePage).stationGame?.phase())).toBe('ready')
}

function stageSetup(page: Page, id: string) {
  return page.evaluate(game => {
    const { stationGame, __omGame } = window as unknown as GamePage
    const state = stationGame.state?.() ?? __omGame?.getState() ?? {}
    switch (game) {
      case 'starlight-bastion': return document.querySelector('#wave')?.textContent
      case 'castle-crush': return [state.level, state.shots, state.guardsRemaining]
      case 'merge-bakery': return [state.board, state.target]
      case 'rooftop-roast': return [state.beans, state.cafe]
      case 'slime-swell': return state.aiCap
      case 'sort-stack': return state.rods
      case 'tilt-temple': return state.level
      default: throw Error(game)
    }
  }, id)
}

for (const id of ['starlight-bastion', 'castle-crush', 'merge-bakery', 'rooftop-roast', 'slime-swell', 'sort-stack', 'tilt-temple']) {
  test(id + ' loads a distinct late stage and keeps the selected stage on replay', async ({ page }) => {
    await open(page, id, 1)
    const first = await stageSetup(page, id)
    await open(page, id, 50)
    const last = await stageSetup(page, id)
    expect(last).not.toEqual(first)
    await page.evaluate(() => {
      const { stationGame } = window as unknown as GamePage
      stationGame.restart()
      stationGame.pause()
    })
    expect(await stageSetup(page, id)).toEqual(last)
  })
}

test('a single sorted campaign board wins immediately and replay restores its rings', async ({ page }) => {
  await open(page, 'sort-stack', 1)
  const initial = await stageSetup(page, 'sort-stack')
  await page.locator('canvas').focus()
  // 0001 / 0111 / empty: collect the blue rings on the spare pole and join the reds.
  for (const key of ['2', '3', '1', '3', '2', '1']) await page.keyboard.press(key)
  await expect.poll(() => page.evaluate(() => (window as unknown as GamePage).stationGame.phase())).toBe('won')
  await page.keyboard.press('Enter')
  expect(await stageSetup(page, 'sort-stack')).toEqual(initial)
})
