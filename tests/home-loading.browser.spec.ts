import { expect, test } from '@playwright/test'
import type { Catalog } from '../src/shared/types'
import type { HomeCatalog } from '../src/shared/challengeDirectory'

test('a fresh home loads courses only and first entry into the arena reuses those courses', async ({ page }) => {
  const requests: string[] = []
  page.on('request', request => {
    const path = new URL(request.url()).pathname
    if (path.startsWith('/api/levels')) requests.push(path)
  })
  const homeResponse = page.waitForResponse(response => new URL(response.url()).pathname === '/api/levels/home')
  await page.goto('/')
  const home = await (await homeResponse).json() as HomeCatalog
  const roadmap = page.getByRole('region', { name: '总学习路线图', exact: true })
  await expect(roadmap).toBeVisible()
  expect(home.levels.length).toBeGreaterThan(0)
  expect(home.levels.every(level => level.unit?.id !== 'challenge-zone')).toBe(true)
  expect(home.challengeCount).toBeGreaterThan(0)
  expect(home.challengeIndex).toEqual([])
  await expect(page.locator('[data-challenge-level]')).toHaveCount(0)
  await page.getByTestId('roadmap-resume').click()
  await expect(page.getByRole('button', { name: '刷新关卡列表', exact: true })).toBeAttached()
  await page.getByRole('button', { name: '学习模块', exact: true }).click()
  await expect(roadmap).toBeVisible()
  expect(requests).toEqual(['/api/levels/home'])

  const arenaButton = page.getByRole('button', { name: '挑战场', exact: true })
  let expansion!: Catalog & { coursesUnchanged: string }
  // Read the real catalog before forwarding it: the full collection can exceed Chrome's inspector body cache.
  await page.route('**/api/levels', async route => {
    const response = await route.fetch()
    expansion = await response.json()
    await route.fulfill({ response })
  })
  const challengeResponse = page.waitForResponse(response => new URL(response.url()).pathname === '/api/levels')
  await arenaButton.click()
  await challengeResponse
  expect(home.version).toBeTruthy()
  expect(expansion.coursesUnchanged).toBe(home.version)
  expect(expansion.levels).toHaveLength(home.challengeCount)
  expect(expansion.levels.every(level => level.unit?.id === 'challenge-zone')).toBe(true)
  const cards = page.locator('[data-challenge-level]')
  const boxobanCount = expansion.levels.filter(level => level.kind === 'grid' && level.warehouse?.collection === 'boxoban-hard').length
  const enhancedCount = expansion.levels.filter(level => level.kind === 'grid' && level.warehouse?.collection === 'enhanced').length
  const visibleCount = home.challengeCount - Math.max(0, boxobanCount - 50) - Math.max(0, enhancedCount - 50)
  await expect(cards).toHaveCount(visibleCount)
  await page.goBack()
  await expect(roadmap).toBeVisible()
  await expect(cards).toHaveCount(0)
  await page.goForward()
  await expect(cards).toHaveCount(visibleCount)
  expect(requests).toEqual(['/api/levels/home', '/api/levels'])
})

test('a bookmarked challenge route loads directly and retries a failed request', async ({ page }) => {
  const requests: string[] = []
  await page.route('**/api/levels*', async route => {
    const path = new URL(route.request().url()).pathname
    requests.push(path)
    if (requests.length === 1) await route.fulfill({ status: 503 })
    else await route.continue()
  })
  await page.goto('/#challenge-routes')
  await page.getByRole('button', { name: '重试', exact: true }).click()
  await expect(page.getByRole('region', { name: '闯关路线', exact: true })).toBeFocused()
  expect(requests).toEqual(['/api/levels', '/api/levels'])
})

test('leaving a loading challenge view keeps the course home available', async ({ page }) => {
  await page.goto('/')
  const roadmap = page.getByRole('region', { name: '总学习路线图', exact: true })
  await expect(roadmap).toBeVisible()
  let release!: () => void
  const hold = new Promise<void>(resolve => { release = resolve })
  await page.route('**/api/levels', async route => {
    await hold
    await route.abort()
  })
  const loading = page.waitForRequest(request => new URL(request.url()).pathname === '/api/levels')
  await page.getByRole('button', { name: '挑战场', exact: true }).click()
  await loading
  const aborted = page.waitForEvent('requestfailed', request => new URL(request.url()).pathname === '/api/levels')
  await page.getByRole('button', { name: '学习模块', exact: true }).click()
  release()
  await aborted
  await expect(roadmap).toBeVisible()
  await expect(page.getByRole('alert')).toHaveCount(0)
  await expect(page.locator('[data-challenge-level]')).toHaveCount(0)
})
