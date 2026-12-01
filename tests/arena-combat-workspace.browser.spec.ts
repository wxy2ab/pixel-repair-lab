import { recordGameAudio } from './helpers/gameAudio'
import { expect, test, type Locator, type Page } from '@playwright/test'
import { ARENA_TURN_MS } from '../src/engine/realtimeProtocol'

test.use({ launchOptions: { args: [
  '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
  // A GPU-composited SwiftShader canvas can freeze Chromium's entire frame timeline
  // after scrolling back into view on macOS and Windows. Keep WebGL and composite in software.
  ...(['darwin', 'win32'].includes(process.platform) ? ['--disable-gpu-compositing'] : []),
] } })

async function openCup(page: Page) {
  await page.addInitScript(() => localStorage.setItem('pixel-repair-lab:board-view', '2d'))
  await page.goto('/#challenge-zone')
  await page.locator('[data-challenge-level="challenge-neon-pinball-cup"]').click()
  await expect(page.locator('.arena-combat-goal')).toContainText('对手已停机 0/3')
}

async function bounds(locator: Locator) {
  const box = await locator.boundingBox()
  if (!box) throw new Error('Expected a visible map element')
  return box
}

async function expectMapControls(page: Page) {
  const viewport = page.locator('.station-viewport')
  const controls = viewport.locator('.arena-map-controls')
  const fullscreen = controls.getByRole('button', { name: '全屏地图', exact: true })
  const toggle = controls.getByTestId('arena-console-toggle')
  await fullscreen.click({ trial: true })
  await toggle.click({ trial: true })
  const strip = await bounds(controls)
  const surface = await bounds(viewport.locator('.station-flat-board'))
  expect(strip.y + strip.height).toBeLessThanOrEqual(surface.y + 1)
  expect(surface.y - strip.y - strip.height).toBeLessThan(100)
  for (const button of [fullscreen, toggle]) {
    const box = await bounds(button)
    expect(box.x).toBeGreaterThanOrEqual(surface.x - 1)
    expect(box.x + box.width).toBeLessThanOrEqual(surface.x + surface.width + 1)
  }
  return toggle
}

test('a phone duel places its editor below the board and brings the shot into view when run', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.addInitScript(() => localStorage.setItem('pixel-repair-lab:board-view', '2d'))
  await page.goto('/#challenge-browse')
  await page.locator('[data-challenge-level="challenge-brass-bell-lane"]').click()
  const editor = page.locator('#advanced-python')
  const toggle = page.getByTestId('arena-console-toggle')
  const source = 'shoot("right")\nshoot("right")'
  await editor.fill(source)
  const shooter = page.locator('.station-flat-board .tile[data-x="1"][data-y="3"]')
  const covered = () => shooter.evaluate(tile => {
    const rect = tile.getBoundingClientRect()
    const top = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2)
    return !top || Boolean(top.closest('.arena-console'))
  })
  const consoleBox = await bounds(page.locator('.arena-console'))
  const field = await bounds(page.locator('.station-flat-board .tilemap'))
  expect(consoleBox.y).toBeGreaterThanOrEqual(field.y + field.height)
  // The floating Run toolbar and editor shortcut also work when the page is scrolled away from the map.
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
  await expect(shooter).not.toBeInViewport()
  await page.keyboard.press('Control+Enter')
  await expect(page.getByTestId('arena-turn')).toHaveText('回合 1/12')
  await expect(toggle).toHaveAttribute('aria-expanded', 'true')
  expect(await covered()).toBe(false)
  expect(await page.evaluate(() => localStorage.getItem('pixel-repair-lab:arena-console'))).toBeNull()
  await toggle.click()
  await expect(editor).toBeHidden()
  await toggle.click()
  await expect(editor).toBeVisible()
  await expect(editor).toHaveValue(source)
})

test('an unobstructed desktop duel keeps the inline console open while firing', async ({ page }) => {
  const voices = await recordGameAudio(page)
  await page.setViewportSize({ width: 1366, height: 900 })
  await page.addInitScript(() => localStorage.setItem('pixel-repair-lab:board-view', '2d'))
  await page.goto('/#challenge-browse')
  await page.locator('[data-challenge-level="challenge-brass-bell-lane"]').click()
  const editor = page.locator('#advanced-python')
  await editor.fill('shoot("right")')
  await page.getByTestId('play-toolbar').getByRole('button', { name: '运行', exact: true }).click()
  await expect(page.getByTestId('arena-turn')).toHaveText('回合 1/12')
  await expect(page.getByTestId('arena-console-toggle')).toHaveAttribute('aria-expanded', 'true')
  await expect(editor).toBeVisible()
  await expect.poll(voices).toContain('triangle')
})

test('a desktop single step uncovers the whole duel and waits if only a strip of the field remains onscreen', async ({ page }) => {
  test.slow()
  await page.setViewportSize({ width: 1791, height: 750 })
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/#challenge-browse')
  await page.locator('[data-challenge-level="challenge-brass-bell-lane"]').click()
  await page.locator('#advanced-python').fill('shoot("right")\nshoot("right")')
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
  const canvas = page.getByTestId('station-3d-canvas')
  await expect(canvas).toBeAttached()
  const step = page.getByTestId('play-toolbar').getByRole('button', { name: '单步执行' })
  // Start watching the short windup before clicking. Software WebGL can take
  // several frames to answer each layout assertion when a trace is recorded.
  await Promise.all([
    expect(canvas).toHaveAttribute('data-arena-motion', 'windup', { timeout: 15_000 }),
    expect(page.getByTestId('arena-console-toggle')).toHaveAttribute('aria-expanded', 'false'),
    expect(canvas).toBeInViewport({ ratio: .6 }),
    step.click(),
  ])
  // Leave a sliver of the canvas onscreen, behind the fixed run toolbar.
  await canvas.evaluate(surface => window.scrollBy({
    top: surface.getBoundingClientRect().top - window.innerHeight + 18, behavior: 'instant',
  }))
  await page.waitForTimeout(4100)
  await expect(step).toBeDisabled()
  await canvas.scrollIntoViewIfNeeded()
  await expect(canvas).toHaveAttribute('data-arena-motion', 'flight', { timeout: 15_000 })
  await expect(step).toBeEnabled({ timeout: 20_000 })
})

test('map controls sit above the board and the floating console preserves Python combat, replay position and draft', async ({ page }) => {
  await openCup(page)
  const toggle = await expectMapControls(page)
  const workspace = page.getByTestId('arena-map-workspace')
  const viewport = page.locator('.station-viewport')
  expect((await bounds(viewport)).width).toBeGreaterThan((await bounds(workspace)).width * .95)
  const editor = page.getByRole('textbox', { name: '编写 Python', exact: true })
  const source = 'move("right")\npick()\nshoot("right")\nguard()'
  await editor.fill(source)
  const board = page.locator('.tilemap')
  const open = await bounds(board)
  const panel = workspace.locator('.arena-console')
  const popup = await bounds(panel)
  const coveredWidth = Math.min(open.x + open.width, popup.x + popup.width) - Math.max(open.x, popup.x)
  const coveredHeight = Math.min(open.y + open.height, popup.y + popup.height) - Math.max(open.y, popup.y)
  expect(coveredWidth).toBeGreaterThan(0)
  expect(coveredWidth).toBeLessThan(open.width)
  expect(coveredHeight).toBeGreaterThan(0)
  await panel.getByRole('button', { name: '收起程序控制台', exact: true }).click()
  await expect(panel).toBeHidden()
  await expect(toggle).toBeFocused()
  await expect(editor).toBeHidden()
  await expect(toggle).toHaveAttribute('aria-expanded', 'false')
  const closed = await bounds(board)
  expect(closed.width).toBeCloseTo(open.width, 0)
  expect(closed.x).toBeCloseTo(open.x, 0)
  const step = page.getByTestId('play-toolbar').getByRole('button', { name: '单步执行' })
  const turn = page.getByTestId('arena-turn')
  await step.click()
  await expect(turn).toHaveText('回合 1/42')
  await step.click()
  await expect(page.locator('[data-robot-id="player"]')).toContainText('强化 +1')
  await step.click()
  await expect(board.locator('.arena-pulse-line[data-side="player"]').first()).toBeVisible()
  await expect(page.getByTestId('arena-turn-events').locator('[data-actor-id="player"]')).toContainText('向右发射')
  await toggle.click()
  await expect(panel).toBeFocused()
  await expect(editor).toHaveValue(source)
  await expect(toggle).toHaveAttribute('aria-expanded', 'true')
  await expect(turn).toHaveText('回合 3/42')
  await step.click()
  await expect(page.locator('[data-robot-id="player"]')).toContainText('防守中')
})

test('the folded console leaves all combat controls on screen on a phone and restores a paused match', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await openCup(page)
  const toggle = await expectMapControls(page)
  await toggle.click()
  await expect(page.locator('.arena-console')).toBeHidden()
  await toggle.click()
  await page.getByRole('textbox', { name: '编写 Python' }).click({ trial: true })
  await toggle.click()
  await page.getByRole('button', { name: '紧张', exact: true }).click()
  await expect(page.getByTestId('arena-console-toggle')).toHaveAttribute('aria-expanded', 'false')
  const bar = page.getByTestId('play-toolbar')
  await bar.getByRole('button', { name: '开始', exact: true }).click()
  const controls = bar.locator('[data-arena-action]')
  await expect(controls).toHaveCount(11)
  for (const button of await controls.all()) await expect(button).toBeInViewport({ ratio: 1 })
  const turn = page.getByTestId('arena-turn')
  await bar.locator('[data-arena-action="right"]').click()
  await expect(turn).toHaveText('回合 1/42')
  await bar.locator('[data-arena-action="shoot-right"]').click()
  await expect(turn).toHaveText('回合 2/42')
  await expect(page.getByTestId('arena-turn-events').locator('[data-actor-id="player"]')).toContainText('向右发射')
  await bar.locator('[data-arena-action="guard"]').click()
  await expect(page.locator('[data-robot-id="player"]')).toContainText('防守中')
  await bar.getByRole('button', { name: '暂停对局' }).click()
  const savedTurn = await turn.textContent()
  await page.reload()
  await expect(turn).toHaveText(savedTurn!)
  await expect(page.getByTestId('arena-console-toggle')).toHaveAttribute('aria-expanded', 'false')
  await expect(bar.getByRole('button', { name: '继续对局' })).toBeEnabled()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
})

test('timed volleys keep a full decision window, accept queued actions and save that window when interrupted', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await openCup(page)
  await page.getByRole('button', { name: '紧张', exact: true }).click()
  const bar = page.getByTestId('play-toolbar')
  await bar.getByRole('button', { name: '开始', exact: true }).click()
  const turn = page.getByTestId('arena-turn')
  const clock = bar.locator('.arena-clock')
  const timer = clock.getByRole('progressbar')
  const shoot = bar.locator('[data-arena-action="shoot-right"]')
  await shoot.click()
  await expect(turn).toHaveText('回合 1/42')
  await expect(clock).toContainText('交火中')
  await expect(timer).toHaveAttribute('value', String(ARENA_TURN_MS))
  await shoot.click()
  await expect(shoot).toHaveAttribute('aria-pressed', 'true')
  await expect(clock).toHaveAttribute('data-paused', 'false', { timeout: 15_000 })
  await expect(turn).toHaveText('回合 1/42')

  await expect(turn).toHaveText('回合 2/42')
  await expect(clock).toContainText('交火中')
  const guard = bar.locator('[data-arena-action="guard"]')
  await guard.click()
  await expect(guard).toHaveAttribute('aria-pressed', 'true')
  await page.reload()
  await expect(turn).toHaveText('回合 2/42')
  await expect(page.getByRole('progressbar', { name: '距离下一回合' })).toHaveAttribute('value', String(ARENA_TURN_MS))
  await bar.getByRole('button', { name: '继续对局' }).click()
  await expect(turn).toHaveText('回合 3/42')
  await expect(page.locator('[data-robot-id="player"]')).toContainText('防守中')
})

test('the 3D combat board stays full width, follows Sprout and shows firing and guarding gestures', async ({ page }) => {
  test.slow()
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openCup(page)
  await page.getByRole('button', { name: '3D', exact: true }).click()
  const scene = page.locator('.station-viewport')
  await expect(scene).toHaveAttribute('data-ready', 'true', { timeout: 20000 })
  const canvas = page.getByTestId('station-3d-canvas')
  const openWidth = (await bounds(canvas)).width
  expect(openWidth).toBeGreaterThan((await bounds(page.getByTestId('arena-map-workspace'))).width * .95)
  await page.getByRole('button', { name: '跟随芽芽' }).click()
  await page.getByRole('textbox', { name: '编写 Python' }).fill('shoot("right")\nguard()')
  await page.getByTestId('arena-console-toggle').click()
  expect((await bounds(canvas)).width).toBeCloseTo(openWidth, 0)
  await expect(scene).toHaveAttribute('data-camera', 'follow')
  const step = page.getByTestId('play-toolbar').getByRole('button', { name: '单步执行' })
  await step.click()
  await expect(canvas).toHaveAttribute('data-robot-action', 'shoot')
  await step.click()
  await expect(canvas).toHaveAttribute('data-robot-action', 'guard')
  await expect(scene).toHaveAttribute('data-ready', 'true')
})
