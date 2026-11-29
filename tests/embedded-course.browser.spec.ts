import { expect, test, type APIRequestContext, type Page } from '@playwright/test'
import { runEmbedded, runEmbeddedChecks } from '../src/engine/embedded'
import type { EmbeddedLevel } from '../src/shared/embedded'
import type { Catalog, Locale } from '../src/shared/types'

async function openLab(page: Page, request: APIRequestContext, id: string, locale: Locale = 'zh') {
  const catalog = await (await request.get('/api/levels')).json() as Catalog
  expect(catalog.issues).toEqual([])
  const lab = catalog.levels.find((level): level is EmbeddedLevel => level.kind === 'embedded' && level.id === id)
  if (!lab?.unit) throw new Error('Missing lab ' + id)
  await page.goto('/#track-embedded')
  await page.locator('[data-unit="' + lab.unit.id + '"]').click()
  const rail = page.locator('.mission-rail__open')
  if (await rail.isVisible()) await rail.click()
  await page.locator('.mission-list').getByText(lab.title[locale], { exact: true }).click()
  await expect(page.getByTestId('embedded-bench')).toBeVisible()
  return lab
}

async function setControls(page: Page, lab: EmbeddedLevel, settings: Record<string, number>, locale: Locale) {
  for (const control of lab.embedded.controls) {
    const option = control.options.find(item => item.value === settings[control.key])
    if (option) await page.locator('fieldset[data-control="' + control.key + '"]').getByRole('button', { name: option.label[locale], exact: true }).click()
  }
}

async function finishTrace(page: Page, lab: EmbeddedLevel, settings: Record<string, number>) {
  const steps = runEmbedded(lab.embedded.mode, { ...lab.embedded.initial, ...settings }).frames.length
  for (let i = 0; i < steps; i++) await page.getByTestId('embedded-step').click()
  await page.getByTestId('embedded-check').click()
}

test('the UART monitor exposes the serial frame, supports pause and step, and records an observation', async ({ page, request }) => {
  const lab = await openLab(page, request, 'emb-interface-uart-demo')
  const bench = page.getByTestId('embedded-bench')
  const play = page.getByTestId('embedded-play')
  await expect(page.getByTestId('embedded-check')).toBeDisabled()
  await play.click()
  await expect(play).toHaveText('暂停')
  await play.click()
  await expect(play).toHaveText('继续播放')
  await bench.getByRole('button', { name: '复位实验台' }).click()
  const frames = runEmbedded('uart', lab.embedded.initial).frames
  for (const frame of frames) {
    await page.getByTestId('embedded-step').click()
    await expect(page.getByTestId('embedded-frame-value')).toHaveText(frame.value)
    await expect(bench.locator('.embedded-source code')).toHaveText(frame.code)
    if (frame.waves) await expect(bench.getByRole('img', { name: /^TX / })).toBeVisible()
  }
  await page.getByTestId('embedded-check').click()
  await expect(bench.locator('[data-pass="true"][role="status"]')).toBeVisible()
  await expect.poll(() => page.evaluate(id => JSON.parse(localStorage.getItem('pixel-repair-lab:completed') ?? '[]').includes(id), lab.id)).toBe(true)
})

test('a single set of controls must pass cold and hot commissioning checks on a narrow English screen', async ({ page, request }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.addInitScript(() => localStorage.setItem('pixel-repair-lab:locale', 'en'))
  const lab = await openLab(page, request, 'emb-commission-station', 'en')
  const { initial, controls, solution } = lab.embedded
  if (!solution) throw new Error('Missing commissioning settings')
  const threshold = controls.find(control => control.key === 'threshold')!
  const nearMiss = threshold.options.map(option => ({ ...initial, ...solution, threshold: option.value })).find(settings => {
    const checks = runEmbeddedChecks(lab.embedded, settings)
    return checks[0].passed && checks.some(check => !check.passed)
  })
  if (!nearMiss) throw new Error('The final should distinguish a warm-only solution from an all-weather solution')
  await setControls(page, lab, nearMiss, 'en')
  await finishTrace(page, lab, nearMiss)
  const bench = page.getByTestId('embedded-bench')
  await expect(bench.locator('.embedded-case[data-pass="false"]').first()).toBeVisible()
  await expect(bench.locator('.embedded-case[data-pass="true"]').first()).toBeVisible()
  await setControls(page, lab, { ...initial, ...solution }, 'en')
  await expect(page.getByTestId('embedded-check')).toBeDisabled()
  await finishTrace(page, lab, solution)
  await expect(bench.locator('.embedded-case[data-pass="true"]')).toHaveCount(1 + (lab.embedded.cases?.length ?? 0))
  await expect(bench.locator('[role="status"][data-pass="true"]')).toBeVisible()
  expect(await bench.evaluate(element => element.scrollWidth <= element.clientWidth + 1)).toBe(true)
})
