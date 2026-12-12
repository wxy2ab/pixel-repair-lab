import { expect, test } from '@playwright/test'

test('Secret Pact keeps private information, turn order and a once-only skill through a reload', async ({ page }) => {
  await page.goto('/#minigames/three-kingdoms/1')
  const game = page.locator('.sg-game')
  const hidden = game.locator('.sg-seat[data-team=unknown]')
  await expect(hidden).toHaveCount(2)
  await game.locator('[data-card=scout]').first().click()
  const skill = game.locator('[data-action=skill]')
  await skill.click()
  const city = game.locator('[data-city="0"]')
  await expect(city.locator('.sg-claim')).toContainText('+6')
  await city.click()
  await game.locator('[data-action=pause]').click()
  await expect(hidden).toHaveCount(0)
  await expect(city.locator('.sg-influence b').first()).toHaveText('6')
  await page.reload()
  await expect(game).toHaveAttribute('data-turn', '1')
  await expect(game.locator('[data-action=pause]')).toHaveText('继续')
  await expect(game.locator('.sg-seat[data-team=ally]')).toHaveCount(1)
  await expect(city.locator('.sg-influence b').first()).toHaveText('6')
  await expect(skill).toContainText('已用')
  await game.locator('[data-action=reset]').click()
  await game.locator('dialog').getByRole('button', { name: '确认重开' }).click()
  await expect(hidden).toHaveCount(2)
  await expect(skill).toBeEnabled()
})

for (const [id, game, speed, auto] of [
  ['three-kingdoms', '.sg-game', '[data-action=speed]', '[data-action=auto]'],
  ['bridge', '.bridge-game', '.bridge-speed', '.bridge-auto'],
  ['holdem', '.he-game', '[data-action=speed]', '[data-action=auto]'],
]) {
  test(id + ' plays a full table and advances the campaign once', async ({ page }) => {
    test.setTimeout(60_000)
    await page.goto('/#minigames/' + id + '/1')
    const table = page.locator(game)
    await table.locator(speed).click()
    if (id !== 'holdem') await table.locator(speed).click()
    await table.locator(auto).click()
    await expect(table).toHaveAttribute('data-phase', 'finished', { timeout: 35_000 })
    await expect(page.locator('.mini-stage-count')).toContainText('1 / 50')
    await table.locator('a[href="#minigames/' + id + '/2"]').click()
    await expect(page.locator('.mini-workbench')).toHaveAttribute('data-level', '2')
    await expect(page.locator('.mini-stage-count')).toContainText('1 / 50')
  })
}

for (const id of ['freecell', 'spider']) {
  test(id + ' preserves the undo cursor, separates free play and restarts the original layout', async ({ page }) => {
    await page.goto('/#minigames/' + id + '/50')
    const game = page.locator('.solitaire-game')
    const action = (id: string) => game.locator('[data-sol-action=' + id + ']')
    const cards = game.locator('[data-sol-card]')
    await expect(game).toHaveAttribute('data-moves', '0')
    const layout = () => cards.evaluateAll(elements => elements.map(el => el.getAttribute('aria-label')))
    const first = await layout()
    expect(first.length).toBeGreaterThan(5)
    await action('hint').click()
    await action('apply').click()
    await expect(game).toHaveAttribute('data-moves', '1')
    await action('undo').click()
    await page.reload()
    await action('redo').click()
    await expect(game).toHaveAttribute('data-moves', '1')
    await page.locator('.mini-free').click()
    await expect(game).toHaveAttribute('data-moves', '0')
    await page.goto('/#minigames/' + id + '/50')
    await expect(game).toHaveAttribute('data-moves', '1')
    await action('restart').click()
    await action('confirm').click()
    await expect(game).toHaveAttribute('data-moves', '0')
    expect(await layout()).toEqual(first)
  })
}
