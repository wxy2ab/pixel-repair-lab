import { expect, test, type APIRequestContext, type Page } from '@playwright/test'
import { cardsToPython } from '../src/shared/cards'
import type { Catalog } from '../src/shared/types'

const progressKey = 'pixel-repair-lab:completed'
const skipsKey = 'pixel-repair-lab:challenge-route-skips'
const firstGridId = 'limited-battery-salvage'
const secondGridId = 'challenge-two-lane-dispatch'
const thirdGridId = 'challenge-six-step-detour'
const tiers = { starter: 0, intermediate: 1, advanced: 2, expert: 3 }
const routeKinds = [
  ['grid', 'grid'], ['warehouse', 'grid'], ['warehouse-enhanced', 'grid'], ['warehouse-hard', 'grid'], ['arena', 'arena'], ['runner', 'runner'], ['algorithm', 'algorithm'],
  ['tower-defense', 'tower-defense'], ['survival', 'survival'], ['flight', 'flight'], ['plane-fight-arcade', 'flight'],
  ['pin-rescue', 'pin-rescue'], ['systems', 'machine'], ['data', 'data'], ['vision', 'vision'],
  ['design-patterns', 'algorithm'], ['artificial-intelligence', 'model'], ['ai', 'ai'],
] as const

async function challengeLevels(request: APIRequestContext) {
  const response = await request.get('/api/levels')
  expect(response.ok()).toBe(true)
  const { levels } = await response.json() as Catalog
  return levels.filter(level => level.unit?.id === 'challenge-zone')
}

async function openWithProgress(page: Page, completed: string[] = [], skipped: string[] = []) {
  await page.addInitScript(({ completed, skipped, progressKey, skipsKey }) => {
    if (!localStorage.getItem(progressKey)) localStorage.setItem(progressKey, JSON.stringify(completed))
    if (!localStorage.getItem(skipsKey)) localStorage.setItem(skipsKey, JSON.stringify(skipped))
  }, { completed, skipped, progressKey, skipsKey })
  await page.goto('/#challenge-zone')
  const routes = page.getByRole('region', { name: '闯关路线', exact: true })
  await expect(routes).toBeVisible({ timeout: 20_000 })
  return routes
}

test('long Sokoban range options keep the next actions and steps inside the phone panel', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 820 })
  await openWithProgress(page)
  const detail = page.locator('#challenge-route-detail')
  for (const width of [375, 320]) {
    if (width === 320) {
      await page.setViewportSize({ width, height: 720 })
      await page.getByRole('button', { name: 'EN', exact: true }).click()
    }
    for (const type of ['warehouse-enhanced', 'warehouse-hard']) {
      await page.locator(`[data-challenge-route="${type}"]`).click()
      const range = detail.getByRole('combobox')
      await expect(range).toBeVisible()
      await range.selectOption('1')
      await expect(detail.locator('ol')).toHaveAttribute('start', '51')
      const overflow = await detail.evaluate(panel => {
        const bounds = panel.getBoundingClientRect()
        return [...panel.querySelectorAll('select, [data-route-next], [data-route-skip], ol, li')].filter(el => {
          const rect = el.getBoundingClientRect()
          return rect.left < bounds.left || rect.right > bounds.right
        }).map(el => el.className || el.tagName)
      })
      expect(overflow, `${type} at ${width}px`).toEqual([])
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    }
  }
})

test('all gameplay routes include every challenge in difficulty order and fit a bilingual phone layout', async ({ page, request }) => {
  // The hard warehouse catalogue alone spans around a hundred real page changes.
  test.setTimeout(180_000)
  const challenges = await challengeLevels(request)
  expect(challenges.length).toBeGreaterThanOrEqual(120)
  expect(challenges.filter(level => level.kind === 'arena').length).toBeGreaterThan(100)
  await page.setViewportSize({ width: 320, height: 720 })
  const routes = await openWithProgress(page, [firstGridId])
  await expect(routes.locator('[data-challenge-route]')).toHaveCount(routeKinds.length)
  await expect(routes.locator('[data-challenge-route="flight"]')).toHaveAccessibleName('飞行射击')
  await expect(routes.locator('[data-challenge-route="plane-fight-arcade"]')).toHaveAccessibleName('雷霆飞机大战')
  await expect(routes.locator(`[data-route-step="${firstGridId}"]`)).toHaveAttribute('data-route-status', 'cleared')
  await expect(routes.locator(`[data-route-next="${secondGridId}"]`)).toBeVisible()
  const covered: string[] = []

  for (const [type, kind] of routeKinds) {
    const select = routes.locator(`[data-challenge-route="${type}"]`)
    await select.click()
    await expect(select).toHaveAttribute('aria-pressed', 'true')
    const expected = challenges.filter(level => {
      if (level.kind === 'algorithm') return (level.challengeCategory ?? 'algorithm') === type
      if (level.kind !== kind) return false
      if (level.kind === 'flight') return (level.flight.variant ?? 'flight') === type
      if (level.kind !== 'grid') return true
      if (level.warehouse?.collection === 'boxoban-hard') return type === 'warehouse-hard'
      if (level.warehouse?.collection === 'enhanced') return type === 'warehouse-enhanced'
      return type === (level.warehouse ? 'warehouse' : 'grid')
    })
      .sort((left, right) => tiers[left.difficulty ?? 'intermediate'] - tiers[right.difficulty ?? 'intermediate']
        || left.order - right.order || left.id.localeCompare(right.id, 'en'))
      .map(level => level.id)
    const stepIds = () => routes.locator('[data-route-step]').evaluateAll(
      steps => steps.map(step => step.getAttribute('data-route-step')),
    )
    if ((type === 'warehouse-hard' || type === 'warehouse-enhanced') && expected.length > 50) {
      const range = routes.getByRole('combobox', { name: '关卡范围' })
      const pageCount = Math.ceil(expected.length / 50)
      await expect(range.locator('option')).toHaveCount(pageCount)
      for (let pageIndex = 0; pageIndex < pageCount; pageIndex++) {
        await range.selectOption(String(pageIndex))
        const ids = await stepIds()
        expect(ids).toEqual(expected.slice(pageIndex * 50, (pageIndex + 1) * 50))
        covered.push(...ids.map(String))
      }
    } else {
      await expect.poll(stepIds).toEqual(expected)
      covered.push(...expected)
    }
  }

  expect(covered.sort()).toEqual(challenges.map(level => level.id).sort())
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
  await page.getByRole('button', { name: 'EN', exact: true }).click()
  const english = page.getByRole('region', { name: 'Challenge routes', exact: true })
  await expect(english.getByRole('button', { name: /Robot battles/u })).toBeVisible()
  await expect(english.getByRole('button', { name: /Hard Sokoban/u })).toBeVisible()
  await expect(english.getByRole('button', { name: 'Design patterns', exact: true })).toBeVisible()
  await expect(english.getByRole('button', { name: 'Artificial intelligence', exact: true })).toBeVisible()
  await expect(english.locator('[data-challenge-route="flight"]')).toHaveAccessibleName('Flight Arcade')
  await expect(english.locator('[data-challenge-route="plane-fight-arcade"]')).toHaveAccessibleName('Plane Fight Arcade')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
  const ai = english.locator('[data-challenge-route="ai"]')
  await expect(ai).toHaveAttribute('aria-pressed', 'true')
  await english.locator('[data-route-next]').click()
  await page.getByRole('button', { name: 'Back to challenge routes', exact: true }).click()
  await expect(ai).toHaveAttribute('aria-pressed', 'true')
})

test('the design patterns route opens from home and records a strategy challenge win', async ({ page }) => {
  test.slow()
  const id = 'challenge-pattern-bay-strategy'
  await page.goto('/')
  await page.getByRole('region', { name: '继续闯关', exact: true }).getByRole('button', { name: '选择路线', exact: true }).click()
  const routes = page.getByRole('region', { name: '闯关路线', exact: true })
  await routes.getByRole('button', { name: '设计模式', exact: true }).click()
  const browse = page.getByRole('region', { name: '自由选关', exact: true })
  const type = browse.getByRole('combobox', { name: '类型', exact: true })
  const card = browse.locator(`[data-challenge-level="${id}"]`)
  await type.selectOption({ label: '算法编程' })
  await expect(card).toHaveCount(0)
  await type.selectOption({ label: '设计模式' })
  await expect(card).toBeVisible()
  await routes.locator(`[data-route-next="${id}"]`).click()
  await expect(page.getByRole('heading', { level: 1, name: '给维修车选工位', exact: true })).toBeVisible()
  await page.getByRole('button', { name: '低温卡比较温度', exact: true }).click()
  await page.getByRole('button', { name: '交给选位器', exact: true }).click()
  await page.getByRole('button', { name: '运行', exact: true }).click()
  await page.getByRole('region', { name: '通关总结', exact: true }).getByRole('button', { name: '返回闯关路线', exact: true }).click()
  await expect(routes.locator(`[data-route-step="${id}"]`)).toHaveAttribute('data-route-status', 'cleared')
})

test('free choice keeps AI collaboration separate and grades the model settings on all samples', async ({ page }) => {
  test.slow()
  await page.goto('/#challenge-browse')
  const browse = page.getByRole('region', { name: '自由选关', exact: true })
  const type = browse.getByRole('combobox', { name: '类型', exact: true })
  const id = 'challenge-ai-sorter-score'
  const card = browse.locator(`[data-challenge-level="${id}"]`)
  await type.selectOption({ label: 'AI 协作' })
  await expect(card).toHaveCount(0)
  await type.selectOption({ label: '人工智能' })
  await browse.getByRole('combobox', { name: '难度', exact: true }).selectOption('starter')
  await card.click()
  const bench = page.getByTestId('model-workbench')
  const end = bench.getByRole('button', { name: '跳到结尾' })
  const check = bench.getByRole('button', { name: '验证设置' })
  await end.click()
  await check.click()
  await expect(bench.locator('.model-report p')).toContainText('有读数和目标不同')
  await expect(page.getByRole('region', { name: '失败复盘', exact: true })).toBeVisible()
  await bench.getByRole('group', { name: '每个蓝件的分值' }).getByRole('button', { name: '+3', exact: true }).click()
  await bench.getByRole('group', { name: '每个黄件的分值' }).getByRole('button', { name: '−2', exact: true }).click()
  await end.click()
  await check.click()
  await expect(bench.locator('.model-report p')).toHaveText('所有目标都达到了。')
  const summary = page.getByRole('region', { name: '通关总结', exact: true })
  await expect(summary.locator('[data-score-metric="cases"]').getByRole('cell').first()).toHaveText(/4\s*\/\s*4/)
  await expect(summary.locator('[data-score-metric="checks"]').getByRole('cell').first()).toHaveText('2')
  await page.goto('/#challenge-routes')
  await page.reload()
  const routes = page.getByRole('region', { name: '闯关路线', exact: true })
  await routes.getByRole('button', { name: '人工智能', exact: true }).click()
  await expect(routes.locator(`[data-route-step="${id}"]`)).toHaveAttribute('data-route-status', 'cleared')
})

test('skipping persists without counting as a win and still allows free play and restoration', async ({ page, request }) => {
  const skipped = (await challengeLevels(request)).find(level => level.id === secondGridId)
  if (!skipped) throw new Error('Missing the second grid challenge')
  const routes = await openWithProgress(page, [firstGridId])
  const step = routes.locator(`[data-route-step="${skipped.id}"]`)
  await expect(step).toHaveAttribute('data-route-status', 'next')
  await routes.locator(`[data-route-skip="${skipped.id}"]`).click()
  await expect(step).toHaveAttribute('data-route-status', 'skipped')
  await expect(routes.locator(`[data-route-next="${thirdGridId}"]`)).toBeVisible()
  await expect(routes.locator('[data-route-status="cleared"]')).toHaveCount(1)

  await page.reload()
  await expect(step).toHaveAttribute('data-route-status', 'skipped')
  await expect(routes.locator(`[data-route-next="${thirdGridId}"]`)).toBeVisible()
  const browse = page.getByRole('region', { name: '自由选关', exact: true })
  await browse.getByRole('combobox', { name: '类型', exact: true }).selectOption('grid')
  await browse.getByRole('combobox', { name: '难度', exact: true }).selectOption('starter')
  const freeCard = browse.locator(`[data-challenge-level="${skipped.id}"]`)
  await expect(freeCard).toBeVisible()
  await expect(freeCard.locator('[aria-label="已完成"]')).toHaveCount(0)
  await freeCard.click()
  await expect(page.getByRole('heading', { name: skipped.title.zh, level: 1, exact: true })).toBeVisible()

  await page.getByRole('button', { name: '挑战场', exact: true }).click()
  await expect(step).toHaveAttribute('data-route-status', 'skipped')
  await routes.locator(`[data-route-unskip="${skipped.id}"]`).click()
  await expect(step).toHaveAttribute('data-route-status', 'next')
  await page.reload()
  await expect(routes.locator(`[data-route-next="${skipped.id}"]`)).toBeVisible()
})

test('a route win recommends the next unskipped challenge in that route and updates its progress', async ({ page, request }) => {
  const challenges = await challengeLevels(request)
  const first = challenges.find(level => level.id === firstGridId)
  const next = challenges.find(level => level.id === thirdGridId)
  if (first?.kind !== 'grid' || !next) throw new Error('Missing route challenges')
  const routes = await openWithProgress(page, [], [secondGridId])
  await routes.locator(`[data-route-next="${first.id}"]`).click()
  await expect(page.getByRole('heading', { name: first.title.zh, level: 1, exact: true })).toBeVisible()
  await page.getByRole('tab', { name: 'Python', exact: true }).click()
  await page.getByRole('textbox', { name: '编写 Python', exact: true }).fill(cardsToPython(first.cards, first.solutionCards))
  await page.getByRole('button', { name: '运行', exact: true }).click()
  await page.getByRole('button', { name: '查看结果', exact: true }).click()

  const summary = page.getByRole('region', { name: '通关总结', exact: true })
  await expect(summary.getByRole('button', { name: '返回闯关路线', exact: true })).toBeVisible()
  await summary.locator(`[data-next-challenge="${next.id}"]`).click()
  await expect(page.getByRole('heading', { name: next.title.zh, level: 1, exact: true })).toBeVisible()
  await page.getByRole('button', { name: '返回闯关路线', exact: true }).click()
  await expect(routes.locator(`[data-route-step="${first.id}"]`)).toHaveAttribute('data-route-status', 'cleared')
  await expect(routes.locator(`[data-route-step="${secondGridId}"]`)).toHaveAttribute('data-route-status', 'skipped')
  await expect(routes.locator(`[data-route-next="${next.id}"]`)).toBeVisible()
})
