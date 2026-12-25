import { expect, test } from '@playwright/test'

test.use({ launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } })
test.setTimeout(150_000)

test('a cleared profile can preview all recruits, select the assassin and let her dance', async ({page}) => {
  const errors: string[] = []
  page.on('pageerror', e => errors.push(e.message))
  await page.setViewportSize({width:1280,height:800})
  await page.addInitScript(() => {
    const wins = Object.fromEntries(Array.from({length:16}, (_,i) => [i+1, 0]))
    localStorage.setItem('pixel-repair-lab:minigames:hero-towers:cleared',JSON.stringify(wins))
  })
  await page.goto('/games/hero-towers/index.html')
  await page.getByText('无尽模式').click()
  await page.getByRole('combobox').selectOption('meadow')
  await page.getByText('进入战场').click()
  const game = page.getByTestId('hero-towers')
  const roster = game.locator('.ht-loadout-hero')
  await roster.click({timeout:50000})
  await expect(game.locator('.ht-hero-option')).toHaveCount(9)
  for (const id of ['dragonlord','shadowlord','flameblade']) {
    const option = game.locator('[data-hero="'+id+'"] button[role=radio]')
    await expect(option).toBeEnabled()
    await option.click()
    await roster.click()
    await expect(option).toHaveAttribute('aria-checked','true')
    await expect(game.locator('.ht-growth .ht-hero-art')).toHaveCount(4)
    await expect(game.locator('.ht-growth .ht-hero-art').first()).toHaveCSS('background-image', /url\(/)
  }
  await roster.click()
  await game.getByText('开始布防').click()
  await game.locator('canvas').focus()
  await page.keyboard.press('t')
  await game.getByRole('button',{name:/^箭塔/}).first().click()
  await expect(game).toHaveAttribute('data-towers','1')
  await game.locator('.ht-call').click()
  await expect(game).toHaveAttribute('data-wave','1')
  // Flashfire needs somebody to leap at. While nobody is near, it stays ready, and the dance of flames can always be danced.
  const [dance, leap] = [1, 2].map(i => game.locator('.ht-skill > button').nth(i))
  await leap.click()
  await dance.click()
  await expect(dance).toHaveAttribute('data-cooling','true')
  await expect(leap).not.toHaveAttribute('data-cooling','true')
  expect(errors).toEqual([])
})
