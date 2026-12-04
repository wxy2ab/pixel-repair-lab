import { recordGameAudio } from './helpers/gameAudio'
import { expect, test, type APIRequestContext, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { runProgram } from '../src/engine/run'
import { cardsToPython } from '../src/shared/cards'
import { gridOffsets } from '../src/shared/gridDevices'
import type { Catalog, Direction, GridLevel } from '../src/shared/types'

test.use({ launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } })

async function warehouses(request: APIRequestContext, difficulty: 'advanced' | 'expert') {
  const { levels, issues } = await (await request.get('/api/levels')).json() as Catalog
  expect(issues).toEqual([])
  const pack = levels.filter((level): level is GridLevel => level.kind === 'grid' && !!level.warehouse
    && !level.warehouse.collection && level.unit?.id === 'challenge-zone' && level.difficulty === difficulty)
  expect(pack.length).toBeGreaterThanOrEqual(90)
  return pack.sort((a, b) => a.order - b.order)
}

async function openRoute(page: Page, level: Pick<GridLevel, 'id'>, type: 'warehouse' | 'warehouse-hard' = 'warehouse') {
  await page.addInitScript(() => localStorage.setItem('pixel-repair-lab:board-view', '2d'))
  await page.goto('/#challenge-zone')
  await page.locator(`[data-challenge-route="${type}"]`).click()
  await page.locator(`[data-route-step="${level.id}"] .challenge-route-step-open`).click()
}

test('2D Sprout breathes and blinks while waiting, then yields to the push and reduced-motion setting', async ({ page }) => {
  test.slow()
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await openRoute(page, { id: 'challenge-sokoban-twin-service-bays' })
  const sprite = page.locator('.station-flat-board .pixel-bot--sprout')
  const figure = page.locator('.station-flat-board .sprout-figure')
  await expect(figure).toBeVisible({ timeout: 25_000 })
  const idlePose = async (breathe: number, blink: number) => {
    await figure.evaluate((node, times) => {
      for (const animation of node.getAnimations({ subtree: true })) {
        if (!(animation instanceof CSSAnimation)) continue
        animation.pause()
        animation.currentTime = animation.animationName === 'sprout-breathe' ? times[0] : times[1]
      }
    }, [breathe, blink])
    return sprite.screenshot({ animations: 'allow' })
  }
  await expect(figure).toHaveCSS('animation-name', 'sprout-breathe')
  const awake = await idlePose(0, 0)
  expect((await idlePose(1400, 0)).equals(awake)).toBe(false)
  expect((await idlePose(0, 3770)).equals(awake)).toBe(false)
  const readout = page.getByTestId('warehouse-readout')
  await expect(readout).toContainText('步数 0')
  await page.locator('[data-push-direction="right"]').click()
  await page.locator('[data-push-direction="up"]').click()
  await expect(readout).toContainText('推箱 1')
  await expect(page.locator('.station-flat-board .action-robot__body')).toHaveCSS('animation-name', 'robot-move')
  await expect(figure).toHaveCSS('animation-delay', '0.75s')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(figure).toHaveCSS('animation-name', 'none')
  expect(await figure.evaluate(el => getComputedStyle(el, '::after').animationName)).toBe('none')
})

test('warehouse buttons, arrows and undo restore real box positions, resume a draft and earn one route win', async ({ page, request }) => {
  test.setTimeout(90000)
  await page.addInitScript(() => localStorage.setItem('pixel-repair-lab:warehouse-sound', 'off'))
  const [level] = await warehouses(request, 'advanced')
  const answer = runProgram(level, cardsToPython(level.cards, level.solutionCards))
  expect(answer.won).toBe(true)
  let cell = level.start
  const directions = answer.frames.filter(frame => frame.action === 'move').map(frame => {
    const dir = (Object.keys(gridOffsets) as Direction[]).find(key => {
      const offset = gridOffsets[key]
      return cell.x + offset.x === frame.state.player.x && cell.y + offset.y === frame.state.player.y
    })
    if (!dir) throw new Error('Expected one step')
    cell = frame.state.player
    return dir
  })
  const firstPush = answer.frames.findIndex(frame => level.warehouse!.boxes.some((box, index) =>
    box.x !== frame.state.boxes![index].x || box.y !== frame.state.boxes![index].y))
  expect(firstPush).toBeGreaterThanOrEqual(0)
  await page.setViewportSize({ width: 390, height: 844 })
  await openRoute(page, level)
  await expect(page.getByRole('button', { name: '推箱音效' })).toHaveAttribute('aria-pressed', 'false')
  const readout = page.getByTestId('warehouse-readout')
  const move = (dir: Direction) => page.locator(`[data-push-direction="${dir}"]`)
  for (const dir of directions.slice(0, firstPush + 1)) await move(dir).click()
  await expect(readout).toContainText('推箱 1')
  await page.getByRole('button', { name: '撤销一步' }).click()
  await expect(readout).toContainText('推箱 0')
  const dir = directions[firstPush]
  await move(dir).press('Arrow' + dir[0].toUpperCase() + dir.slice(1))
  await expect(readout).toContainText('推箱 1')
  await page.reload()
  await page.locator(`[data-continue-challenge="${level.id}"]`).click()
  await expect(readout).toContainText('步数 ' + (firstPush + 1))
  await expect(readout).toContainText('推箱 1')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
  for (const dir of directions.slice(firstPush + 1)) await move(dir).click()
  await expect(readout).toHaveAttribute('data-won', 'true')
  const receipt = page.getByTestId('warehouse-receipt')
  await expect(receipt).toContainText('整仓交付')
  await receipt.getByRole('button', { name: '看成绩' }).click()
  const summary = page.getByRole('region', { name: '通关总结' })
  await expect(summary).toBeFocused()
  await expect(summary.locator('[data-score-metric="turns"] td').first()).toHaveText(String(answer.final.turn))
  await summary.getByRole('button', { name: '再玩一次' }).click()
  await expect(readout).toContainText('步数 0')
  await expect(page.getByRole('button', { name: '撤销一步' })).toBeDisabled()
})

test('the final warehouse can be cleared with the same moves in Python and reopened in direct play', async ({ page, request }) => {
  test.setTimeout(90000)
  const level = (await warehouses(request, 'expert')).at(-1)!
  await openRoute(page, level)
  await page.getByRole('button', { name: '指令卡 / Python' }).click()
  await page.getByRole('tab', { name: 'Python', exact: true }).click()
  const source = cardsToPython(level.cards, level.solutionCards)
  await page.getByRole('textbox', { name: '编写 Python' }).fill(source)
  await page.getByRole('button', { name: '运行', exact: true }).click()
  await page.getByRole('button', { name: '查看结果' }).click()
  await expect(page.getByRole('region', { name: '通关总结' })).toBeVisible()
  await expect(page.getByTestId('warehouse-receipt')).toContainText('整仓交付')
  await page.getByRole('button', { name: '直接推箱' }).click()
  await expect(page.getByTestId('warehouse-readout')).toContainText('步数 0')
  await page.getByRole('button', { name: '指令卡 / Python' }).click()
  await expect(page.getByRole('textbox', { name: '编写 Python' })).toHaveValue(source)
})

test.describe('Boxoban on a phone', () => {
  test.use({ hasTouch: true })

  test('a Boxoban route accepts a touch push and a Python clear, then resumes its next board from home', async ({ page }) => {
    test.setTimeout(90_000)
    const level: GridLevel = JSON.parse(await readFile(new URL('../levels/3207-boxoban-hard-000-000.json', import.meta.url), 'utf8'))
    await page.setViewportSize({ width: 390, height: 844 })
    await openRoute(page, level, 'warehouse-hard')
    const readout = page.getByTestId('warehouse-readout')
    await expect(readout).toContainText('步数 0')
    await page.locator('[data-push-direction="left"]').tap()
    await expect(readout).toContainText('推箱 1')
    await page.getByRole('button', { name: '撤销一步' }).click()
    await expect(readout).toContainText('推箱 0')
    await page.getByRole('button', { name: '指令卡 / Python' }).click()
    await page.getByRole('tab', { name: 'Python', exact: true }).click()
    await page.getByRole('textbox', { name: '编写 Python' }).fill(cardsToPython(level.cards, level.solutionCards))
    await page.getByRole('button', { name: '运行', exact: true }).click()
    await page.getByRole('button', { name: '查看结果' }).click()
    await expect(page.getByTestId('warehouse-receipt')).toContainText('整仓交付')
    await page.goto('/')
    const next = page.locator('[data-continue-challenge="challenge-boxoban-hard-000-001"]')
    await expect(next).toBeVisible()
    await expect(page.getByTestId('continue-challenge-progress')).toContainText(/1\s*\/\s*3332/)
    await next.click()
    await expect(page.getByRole('heading', { level: 1, name: 'Boxoban 仓库 000-001' })).toBeVisible()
  })
})

test('warehouse audio follows real pushes, honors mute and does not repeat landing sounds on undo or rewind', async ({ page }) => {
  test.slow()
  const base: GridLevel = JSON.parse(await readFile(new URL('../levels/2163-sokoban-platform-loop.json', import.meta.url), 'utf8'))
  const level: GridLevel = {
    ...base, tiles: ['#######', '#.....#', '#.....#', '#.....#', '#######'], start: { x: 1, y: 2 },
    warehouse: { boxes: [{ x: 2, y: 2 }, { x: 2, y: 3 }], targets: [{ x: 3, y: 2 }, { x: 3, y: 3 }] },
    solutionCards: ['right', 'left', 'down', 'right'].map(cardId => ({ cardId })),
  }
  await page.addInitScript(() => localStorage.setItem('pixel-repair-lab:board-view', '2d'))
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const voices = await recordGameAudio(page)
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: '关卡预览', exact: true }).click()
  await page.getByLabel('关卡 JSON 文件').setInputFiles({ name: 'dock.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(level)) })
  await page.getByRole('button', { name: '一键试玩', exact: true }).click()
  const seal = page.locator('.cargo-arrival[data-x="3"][data-y="2"]')
  const right = page.locator('[data-push-direction="right"]')
  const lit = page.locator('.warehouse-pads__lights [data-lit]')
  await expect(seal).toHaveCount(0)
  await right.click()
  await expect(seal).toBeVisible()
  await expect.poll(voices).toEqual(['triangle', 'sine', 'sine'])
  await expect(lit).toHaveCount(1)
  await right.click()
  await expect.poll(voices).toEqual(['triangle', 'sine', 'sine', 'noise', 'triangle'])
  await expect(seal).toHaveCount(0)
  await page.getByRole('button', { name: '撤销一步' }).click()
  await expect.poll(voices).toHaveLength(6)
  expect((await voices()).at(-1)).toBe('sine')
  await expect(page.getByTestId('warehouse-readout')).toContainText('1/2')
  await expect(seal).toHaveCount(0)
  await expect(lit).toHaveCount(0)
  const sound = page.getByRole('button', { name: '推箱音效' })
  await expect(sound).toHaveAttribute('aria-pressed', 'true')
  await sound.click()
  await expect(sound).toHaveAttribute('aria-pressed', 'false')
  await page.locator('[data-push-direction="left"]').click()
  expect(await voices()).toHaveLength(6)
  await sound.click()
  await expect(sound).toHaveAttribute('aria-pressed', 'true')
  await page.locator('[data-push-direction="left"]').press('ArrowLeft')
  await expect.poll(voices).toHaveLength(8)
  expect((await voices()).slice(-2)).toEqual(['sine', 'triangle'])
  await page.getByRole('button', { name: '指令卡 / Python' }).click()
  await page.getByRole('tab', { name: 'Python', exact: true }).click()
  await page.getByRole('textbox', { name: '编写 Python' }).fill(cardsToPython(level.cards, level.solutionCards))
  const step = page.getByTestId('grid-single-step')
  await step.click()
  await expect(seal).toBeVisible()
  await expect.poll(voices).toHaveLength(11)
  await step.click()
  await expect.poll(voices).toHaveLength(12)
  await page.getByRole('button', { name: '回看上一步' }).click()
  await expect(seal).toHaveCount(0)
  expect(await voices()).toHaveLength(12)
  await page.getByRole('button', { name: '查看结果' }).click()
  await expect(page.getByTestId('warehouse-receipt')).toContainText('2 箱全部就位 · 4 步 · 推箱 2 次')
  await expect(page.locator('.cargo-arrival')).toHaveCount(0)
  await expect.poll(voices).toHaveLength(16)
  expect((await voices()).slice(-4)).toEqual(['sine', 'sine', 'sine', 'sine'])
  await sound.click()
  await page.goto('/#challenge-browse')
  await page.reload()
  await page.locator('[data-challenge-level][data-type="runner"]').first().click()
  await expect(page.getByTestId('runner-game').getByRole('button', { name: '挑战音效' })).toHaveAttribute('aria-pressed', 'false', { timeout: 20_000 })
})

test('a gray question crate can block a bay in both views, then be pushed aside for delivery', async ({ page }) => {
  test.slow()
  const base: GridLevel = JSON.parse(await readFile(new URL('../levels/2163-sokoban-platform-loop.json', import.meta.url), 'utf8'))
  const route = ['down', 'down', 'up', 'right', 'right', 'down', 'left']
  const level: GridLevel = {
    ...base, id: 'test-gray-crate', tiles: ['######', '#....#', '#....#', '#....#', '#....#', '######'],
    start: { x: 2, y: 1 }, warehouse: {
      boxes: [{ x: 2, y: 2, type: 'blocker' }, { x: 3, y: 3 }], targets: [{ x: 2, y: 3 }],
    }, solutionCards: route.map(cardId => ({ cardId })),
  }
  await page.addInitScript(() => localStorage.setItem('pixel-repair-lab:board-view', '2d'))
  const voices = await recordGameAudio(page)
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: '关卡预览', exact: true }).click()
  await page.getByLabel('关卡 JSON 文件').setInputFiles({ name: 'gray-crate.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(level)) })
  await page.getByRole('button', { name: '一键试玩', exact: true }).click()
  const viewport = page.locator('.station-viewport[data-warehouse]')
  const readout = page.getByTestId('warehouse-readout')
  await expect(viewport.locator('.cargo-overlay .cargo-glyph[data-blocker]')).toBeVisible()
  await page.locator('[data-push-direction="down"]').click()
  await expect(viewport.locator('.tile[data-box-type="blocker"][data-loading-pad]')).toHaveAttribute('title', /货位被占/)
  await expect(readout).toContainText('0/1')
  await expect(viewport.locator('.cargo-arrival')).toHaveCount(0)
  await expect.poll(voices).toEqual(['noise', 'triangle'])
  await viewport.getByRole('button', { name: '3D', exact: true }).click()
  await expect(viewport).toHaveAttribute('data-ready', 'true', { timeout: 25_000 })
  await page.getByRole('button', { name: '撤销一步' }).click()
  await expect(viewport.locator('.tile[data-box-type="blocker"]')).toHaveAttribute('data-y', '2')
  for (const direction of route) await page.locator(`[data-push-direction="${direction}"]`).click()
  await expect(page.getByTestId('warehouse-receipt')).toContainText('推箱 3 次')
  await expect(viewport.locator('.tile[data-crate="parked"]')).toHaveCount(1)
  await expect(viewport.locator('.tile[data-box-type="blocker"]')).toHaveAttribute('data-y', '4')
})

test.describe('desktop warehouse controls', () => {
  test('saving a partial warehouse route keeps the editor in the same native fullscreen session', async ({ page }) => {
    await openRoute(page, { id: 'challenge-sokoban-lift-delivery' })
    const board = page.getByTestId('arena-map-workspace')
    await board.getByRole('button', { name: '全屏地图', exact: true }).click()
    await expect.poll(() => page.evaluate(() => !!document.fullscreenElement)).toBe(true)
    const surface = await page.evaluateHandle(() => document.fullscreenElement!)
    const fullscreen = page.getByRole('dialog', { name: '升降台送件' })
    const editor = fullscreen.getByRole('textbox', { name: '编写 Python' })
    await board.locator('[data-push-direction="right"]').click()
    await board.getByRole('button', { name: '保存步骤到代码' }).click()
    await expect(editor).toBeHidden()
    await expect(fullscreen.getByTestId('warehouse-readout')).toContainText('步数 1')
    await expect(fullscreen.locator('.tilemap')).toHaveAttribute('aria-label', '机器人位于 2，4')
    await fullscreen.getByRole('button', { name: '查看代码', exact: true }).click()
    await expect(editor).toHaveValue('move("right")')
    await editor.fill('move("right")\nmove("up")')
    expect(await surface.evaluate(node => node === document.fullscreenElement && node.contains(document.activeElement))).toBe(true)
    await fullscreen.getByTestId('arena-console-toggle').click()
    await expect(editor).toBeHidden()
    await expect(fullscreen.locator('.tile[data-x="1"][data-y="4"] [data-trail="recent"][data-direction="right"]')).toBeVisible()
    await fullscreen.locator('[data-push-direction="up"]').click()
    await expect(fullscreen.getByTestId('warehouse-readout')).toContainText('推箱 1')
    await expect(fullscreen.locator('.tile[data-x="2"][data-y="2"]')).toHaveAttribute('data-crate', 'loose')
    expect(await surface.evaluate(node => node === document.fullscreenElement)).toBe(true)
    await fullscreen.getByRole('button', { name: '退出全屏', exact: true }).click()
    await expect.poll(() => page.evaluate(() => document.fullscreenElement)).toBe(null)
    await expect(board.getByRole('button', { name: '全屏地图', exact: true })).toBeVisible()
    await surface.dispose()
  })

  for (const view of ['2d', '3d'] as const) {
    test(`mouse walks around and pushes the crate, then N advances in ${view}`, async ({ page }) => {
      test.slow()
      await page.addInitScript(view => localStorage.setItem('pixel-repair-lab:board-view', view), view)
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.goto('/#challenge-zone')
      await page.locator('[data-challenge-route="warehouse"]').click()
      await page.locator('[data-route-step="challenge-sokoban-platform-loop"] .challenge-route-step-open').click()
      const board = page.getByTestId('arena-map-workspace')
      const tilemap = board.locator('.tilemap')
      const canvas = board.getByTestId('station-3d-canvas')
      if (view === '3d') {
        await board.getByRole('button', { name: '全屏地图', exact: true }).click()
        await expect(board.locator('.station-viewport')).toHaveAttribute('data-ready', 'true')
      }
      async function clickCell(x: number, y: number) {
        if (view === '2d') return board.locator(`.tile[data-x="${x}"][data-y="${y}"]`).click()
        // Center the camera with the minimap and click the physical WebGL surface.
        const minimap = board.getByTestId('minimap-surface')
        const point = await minimap.evaluate((node, { x, y }) => {
          const matrix = (node as SVGSVGElement).getScreenCTM()!
          const pixel = new DOMPoint(x + .5, y + .5).matrixTransform(matrix)
          return { x: pixel.x, y: pixel.y }
        }, { x, y })
        await page.mouse.click(point.x, point.y)
        await expect(canvas).toHaveAttribute('data-camera-center', `${x.toFixed(2)},${y.toFixed(2)}`)
        await canvas.click()
      }

      const readout = board.getByTestId('warehouse-readout')
      await expect(readout).toBeVisible({ timeout: 20_000 })
      await page.keyboard.press('n')
      await expect(readout).toContainText('步数 0')
      await clickCell(2, 2)
      await expect(tilemap).toHaveAttribute('aria-label', '机器人位于 2，2')
      await expect(readout).toContainText('步数 4')
      await expect(readout).toContainText('推箱 0')
      await clickCell(3, 2)
      await expect(readout).toContainText('推箱 1')
      await expect(tilemap.locator('[data-crate][data-x="4"][data-y="2"]')).toHaveCount(1)
      await clickCell(4, 2)
      const receipt = board.getByTestId('warehouse-receipt')
      await expect(receipt).toContainText('6 步 · 推箱 2 次')
      const next = receipt.getByRole('button', { name: '下一关', exact: true })
      await expect(next).toHaveAttribute('aria-keyshortcuts', /\bN\b/i)
      const title = await next.getAttribute('title')
      expect(title).toBeTruthy()
      await page.keyboard.press('Shift+N')
      await expect(receipt).toBeVisible()
      await page.keyboard.press('n')
      if (view === '3d') await expect(page.getByRole('dialog', { name: title!, exact: true })).toBeVisible()
      else await expect(page.getByRole('heading', { name: title!, level: 1, exact: true })).toBeVisible()
      await expect(board.getByTestId('warehouse-readout')).toContainText('步数 0')
    })
  }
})

test('the exchange warehouse starts with two mismatches and credits keyboard play only after the swap', async ({ page }) => {
  const level: GridLevel = JSON.parse(await readFile('levels/3206-sokoban-color-exchange.json', 'utf8'))
  await page.addInitScript(() => localStorage.setItem('pixel-repair-lab:board-view', '2d'))
  await page.goto('/#challenge-zone')
  const browse = page.getByRole('region', { name: '自由选关', exact: true })
  await browse.getByRole('combobox', { name: '类型', exact: true }).selectOption('warehouse')
  const rules = browse.getByRole('combobox', { name: '推箱玩法', exact: true })
  await rules.selectOption('blocker')
  await expect(browse.locator('[data-challenge-level="challenge-sokoban-service-alcove"]')).toBeVisible()
  await expect(browse.locator('[data-challenge-level="challenge-sokoban-color-exchange"]')).toHaveCount(0)
  await rules.selectOption('colored')
  await expect(browse.locator('[data-challenge-level="challenge-sokoban-signal-bays"]')).toBeVisible()
  await expect(browse.locator('[data-challenge-level="challenge-sokoban-twin-service-bays"]')).toHaveCount(0)
  await browse.locator('[data-challenge-level="' + level.id + '"]').click()
  const board = page.locator('.station-flat-board')
  await expect(board.locator('[data-crate="loose"][data-target-color]')).toHaveCount(2)
  await expect(board.locator('[data-box-color="red"][data-target-color="blue"]')).toHaveAttribute('title', /颜色不匹配/)
  await expect(page.getByTestId('warehouse-readout')).toContainText('0/2')
  for (const { cardId } of level.solutionCards) {
    await page.locator('[data-push-direction="up"]').press('Arrow' + cardId[0].toUpperCase() + cardId.slice(1))
  }
  await expect(page.getByTestId('warehouse-receipt')).toBeVisible()
  await expect(board.locator('[data-crate="parked"]')).toHaveCount(2)
})
