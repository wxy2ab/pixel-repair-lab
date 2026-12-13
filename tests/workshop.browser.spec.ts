import { expect, test, type Page } from '@playwright/test'
import type { Catalog } from '../src/shared/types'
import type { WorkshopLevel } from '../src/shared/workshops/types'

function completed(page: Page, id: string) {
  return page.evaluate(key => JSON.parse(localStorage.getItem('pixel-repair-lab:completed') ?? '[]').includes(key), id)
}

const stem = ['bridge', 'orbit', 'glider', 'ecology', 'reaction', 'harmony']
for (const mode of ['sorter', 'town', 'traffic', 'training', ...stem]) {
  test(mode + ' elective grades the simulation and saves the final project separately', async ({ page, request }, testInfo) => {
    const mobile = ['town', 'training', 'glider', 'ecology', 'reaction'].includes(mode)
    const locale = mobile ? 'en' : 'zh'
    if (mobile) {
      await page.setViewportSize({ width: 390, height: 844 })
      await page.addInitScript(() => localStorage.setItem('pixel-repair-lab:locale', 'en'))
    }
    const { levels } = await (await request.get('/api/levels')).json() as Catalog
    const project = levels.find((l): l is WorkshopLevel => l.kind === 'workshop' && l.workshop.mode === mode && !!l.courseFinal)!
    await page.goto('/')
    const link = page.locator('[data-roadmap-unit="' + mode + '"]')
    await expect(link).toHaveAttribute('data-state', 'not-started', { timeout: 15000 })
    const before = await page.locator('.roadmap-total strong').innerText()
    const track = page.getByRole('region', { name: project.unit!.title[locale], exact: true })
    await track.locator('.model-course-contents > summary').click()
    await track.locator('[data-outline-lesson="' + project.id + '"]').click()
    const bench = page.locator('[data-workshop="' + mode + '"]')
    const check = page.getByTestId('workshop-check')
    const skip = bench.getByRole('button', { name: mobile ? 'Skip to result' : '跳到结果' })
    await expect(check).toBeDisabled()
    await skip.click()
    await check.click()
    await expect(bench.locator('.workshop-result')).toHaveAttribute('data-pass', 'false')
    expect(await completed(page, project.id)).toBe(false)
    for (const [key, value] of Object.entries(project.workshop.solution!)) {
      await bench.locator('[data-control="' + key + '"] [data-value="' + value + '"]').click()
    }
    await expect(check).toBeDisabled()
    await skip.click()
    await bench.screenshot({ path: testInfo.outputPath(mode + '.png') })
    await check.click()
    await expect(bench.locator('.workshop-result')).toHaveAttribute('data-pass', 'true')
    await expect.poll(() => completed(page, project.id)).toBe(true)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    await page.goto('/')
    await expect(link).toHaveAttribute('data-state', 'in-progress')
    await expect(page.locator('.roadmap-total strong')).toHaveText(before)
  })
}

test('the STEM section opens a separate course with optional sound and a Python demo', async ({ page }, testInfo) => {
  await page.goto('/')
  await page.getByRole('link', { name: 'STEM 综合教育', exact: true }).click()
  const section = page.locator('#track-stem')
  await expect(section).toBeInViewport()
  await expect(section.locator('[data-roadmap-unit]')).toHaveCount(stem.length)
  await section.screenshot({ path: testInfo.outputPath('stem.png') })
  await section.locator('[data-roadmap-unit="harmony"]').click()
  const rail = page.locator('.mission-rail__open')
  if (await rail.isVisible()) await rail.click()
  await page.locator('.mission-list').getByText('给街口的旋律试音', { exact: true }).click()
  const bench = page.locator('[data-workshop="harmony"]')
  const stop = bench.getByRole('button', { name: '停止', exact: true })
  await expect(stop).toBeDisabled()
  await bench.getByRole('button', { name: '听合奏' }).click()
  await expect(stop).toBeEnabled()
  await stop.click()
  await expect(stop).toBeDisabled()
  await bench.locator('.workshop-code summary').click()
  await expect(bench.locator('.workshop-code code')).toContainText('print(')
})

test('a lesson opens from the roadmap and lets the learner rewind, change and record a demo', async ({ page }) => {
  await page.goto('/')
  await page.locator('[data-roadmap-unit="sorter"]').click()
  await expect(page.locator('h1')).toHaveText('排好同一批电池，谁更省电？')
  const rail = page.locator('.mission-rail__open')
  if (await rail.isVisible()) await rail.click()
  await page.locator('.mission-list').getByText('跟着机械臂数比较', { exact: true }).click()
  const bench = page.locator('[data-workshop="sorter"]')
  const press = (name: string) => bench.getByRole('button', { name, exact: true }).click()
  await bench.locator('.workshop-code summary').click()
  await expect(bench.locator('.workshop-code code')).toContainText('row[j] < row[best]')
  await press('运行实验')
  await press('暂停')
  await press('复位')
  await press('下一步')
  await expect(bench.locator('.sort-readout strong').first()).toHaveText('1')
  await press('上一步')
  await expect(bench.locator('.sort-readout strong').first()).toHaveText('0')
  await press('跳到结果')
  await expect(bench.locator('.sort-readout strong').first()).toHaveText('15')
  await press('插入排序')
  await expect(bench.locator('.workshop-code code')).toContainText('row[i-1] > row[i]')
  await expect(page.getByTestId('workshop-check')).toBeDisabled()
  await press('跳到结果')
  await expect(bench.locator('.sort-readout strong').first()).toHaveText('6')
  await press('记录观察')
  await expect.poll(() => completed(page, 'sorter-cost-demo')).toBe(true)
})
