import { expect, test, type Page } from '@playwright/test'
import type { ModelLevel } from '../src/shared/modelLab'
import type { Catalog, Locale } from '../src/shared/types'
import { courseFor } from '../src/web/LearningCourse'

async function openModel(page: Page, id: string, locale: Locale) {
  const { levels } = await (await page.request.get('/api/levels')).json() as Catalog
  const level = levels.find((candidate): candidate is ModelLevel => candidate.kind === 'model' && candidate.id === id)
  if (!level?.unit) throw new Error('Missing model lesson ' + id)
  await page.goto('/#track-' + courseFor(level)?.id)
  await page.locator('[data-unit="' + level.unit.id + '"]').click()
  const rail = page.locator('.mission-rail__open')
  if (await rail.isVisible()) await rail.click()
  await page.locator('.mission-list').getByText(level.title[locale], { exact: true }).click()
  const bench = page.getByTestId('model-workbench')
  await expect(bench).toBeVisible()
  return { level, bench }
}

test('the AI outline opens five independent courses and a syllabus can launch an advanced experiment directly', async ({ page }) => {
  const { levels } = await (await page.request.get('/api/levels')).json() as Catalog
  const advanced = levels.find(level => level.unit?.id === 'ai-rl-planning' && level.stage === 'demo')
  if (!advanced?.topic) throw new Error('Missing planning experiment')
  await page.addInitScript(() => {
    localStorage.setItem('pixel-repair-lab:completed', JSON.stringify(['lm-ticket-dispatch']))
  })
  await page.goto('/#track-ai-models')
  const directory = page.getByRole('navigation', { name: '五门人工智能课程' })
  await expect(directory.getByRole('button')).toHaveCount(5)
  await expect(page.locator('[data-roadmap-course="ai-transformer"]')).toHaveAttribute('data-state', 'in-progress')
  await expect(page.locator('[data-roadmap-course="ai-rl"]')).toHaveAttribute('data-state', 'not-started')
  await directory.getByRole('button', { name: /强化学习课程/ }).click()
  await expect(page.getByRole('heading', { name: '为什么派送车有时该走远路？', exact: true, level: 1 })).toBeVisible()
  const contents = page.locator('.model-course-contents')
  await contents.locator('summary').first().click()
  const chapter = contents.locator('.model-outline-topic').filter({ has: page.getByText(advanced.topic.title.zh, { exact: true }) })
  await chapter.locator('summary').click()
  await chapter.locator('[data-outline-lesson="' + advanced.id + '"]').click()
  await expect(page.getByTestId('model-workbench')).toBeVisible()
  await expect(page.locator('.course-progress-summary')).toContainText('阶段 2/2')
  await page.getByRole('button', { name: '课程全貌', exact: true }).click()
  await expect(page.getByRole('heading', { name: '为什么派送车有时该走远路？', level: 1 })).toBeVisible()
})

test('stepping a gradient update moves the marker, and changing a knob starts a fresh observation', async ({ page }) => {
  const { bench, level } = await openModel(page, 'model-math-gradient-demo', 'zh')
  const next = bench.getByRole('button', { name: '下一步', exact: true })
  const finish = bench.getByRole('button', { name: '记录观察', exact: true })
  await expect(finish).toBeDisabled()
  await next.click()
  await expect(bench.locator('.model-formula')).toContainText('g')
  await next.click()
  await expect(bench.locator('.model-curve figcaption')).toContainText('(4, 0.5)')
  await bench.getByRole('group', { name: '学习率 η' }).getByRole('button', { name: '1', exact: true }).click()
  await expect(finish).toBeDisabled()
  await bench.getByRole('button', { name: '跳到结尾' }).click()
  await expect(bench.locator('.model-curve figcaption')).toContainText('(3, 0)')
  await finish.click()
  await expect.poll(() => page.evaluate(id => JSON.parse(localStorage.getItem('pixel-repair-lab:completed') ?? '[]').includes(id), level.id)).toBe(true)
})

test('a saved foundation project continues in the same subject and each loss curve follows the selected checkpoint', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('pixel-repair-lab:completed', JSON.stringify(['lm-ticket-dispatch']))
  })
  await page.goto('/#track-ai-transformer')
  await page.getByRole('button', { name: '继续学习Transformer 模型与 LLM', exact: true }).click()
  await expect(page.locator('.course-progress-summary')).toContainText('阶段 2/2')
  await expect(page.getByRole('heading', { level: 1, name: '标签机怎样学会把字母装成词块？' })).toBeVisible()
  await page.getByRole('button', { name: '学习模块', exact: true }).click()
  const { bench, level } = await openModel(page, 'deep-validation-rewind', 'zh')
  await bench.getByRole('button', { name: '跳到结尾' }).click()
  const chart = bench.locator('.model-series')
  await expect(chart.locator('polyline')).toHaveCount(2)
  await expect(chart.locator('figcaption')).toContainText('轮次 3')
  const control = level.lab.controls.find(control => control.key === 'keepBest')!
  await bench.getByRole('group', { name: control.label.zh }).getByRole('button', { name: control.options[1].label.zh, exact: true }).click()
  await bench.getByRole('button', { name: '跳到结尾' }).click()
  await expect(chart.locator('figcaption')).toContainText('轮次 1')
  await expect(chart.locator('figcaption [data-series="1"] b')).toHaveText('0')
})

test('a mobile English decoder checks the same settings on all tickets and records a corrected result', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.addInitScript(() => localStorage.setItem('pixel-repair-lab:locale', 'en'))
  const { level, bench } = await openModel(page, 'lm-ticket-dispatch', 'en')
  const check = bench.getByRole('button', { name: 'Check settings' })
  await bench.getByRole('button', { name: 'Skip to end' }).click()
  await check.click()
  await expect(bench.locator('.model-report p')).toContainText('differs')
  await expect(bench.locator('.model-report details[open]').first()).toBeVisible()
  await bench.getByRole('combobox', { name: 'Trial sample' }).selectOption('1')
  for (const control of level.lab.controls) {
    const option = control.options.find(item => item.value === level.lab.solution?.[control.key])
    if (option) await bench.getByRole('group', { name: control.label.en, exact: true }).getByRole('button', { name: option.label.en, exact: true }).click()
  }
  await expect(check).toBeDisabled()
  await bench.getByRole('button', { name: 'Skip to end' }).click()
  await check.click()
  await expect(bench.locator('.model-report p')).toHaveText('All targets reached.')
  await expect(bench.locator('.model-report details')).toHaveCount(4)
  await expect(bench.locator('.model-report details[open]')).toHaveCount(0)
  expect(await bench.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true)
  await expect.poll(() => page.evaluate(id => JSON.parse(localStorage.getItem('pixel-repair-lab:completed') ?? '[]').includes(id), level.id)).toBe(true)
})
