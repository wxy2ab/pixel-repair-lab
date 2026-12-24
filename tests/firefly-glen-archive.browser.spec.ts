import { readFile } from 'node:fs/promises'
import { test, expect, type Locator, type Page } from '@playwright/test'
import { pack, preferences, unpack } from '../games/firefly-glen/archiveFormat'
import { startStory } from '../games/firefly-glen/story'
import { CHAPTERS, freeSetup } from '../src/web/minigames/firefly-glen/chapters'
import { createGlen } from '../src/web/minigames/firefly-glen/glen'

const route = '/games/firefly-glen/index.html?lang=', legacy = 'pixel-repair-lab:firefly-glen'
// Saved towns should remain recoverable even on a machine without working graphics.
test.use({ reducedMotion: 'reduce', launchOptions: { args: ['--disable-webgl'] } })
test.beforeEach(({}, info) => info.setTimeout(100_000))

async function readTransfer(page: Page, button: Locator) {
  const download = page.waitForEvent('download')
  await button.click()
  const file = await download
  expect(file.suggestedFilename()).toMatch(/^firefly-glen-.*\.json$/)
  return readFile(await file.path(), 'utf-8')
}
async function upload(dialog: Locator, body: string) {
  await dialog.locator('input[type=file]').setInputFiles({ name: 'my-town.json', mimeType: 'application/json', buffer: Buffer.from(body) })
}

test('a legacy town and its fixed view are copied only after confirmation, backed up, exported, restored and deleted independently', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', e => errors.push(e.message))
  await page.goto(route + 'zh')
  await expect(page.getByRole('button', { name: '读取存档' })).toBeVisible({ timeout: 45000 })
  const original = await page.evaluate(async ({ key, chapter, valley }) => {
    const src = document.createElement('canvas').toDataURL('image/jpeg')
    const id = 'old-town'
    const entries = [
      [key, JSON.stringify({ levels: { 5: { stars: 3, days: 4 } }, speed: 4, autoVisits: false })],
      [key + ':chapter', JSON.stringify(chapter)],
      [key + ':valley', JSON.stringify({ ...valley, annalsId: id })],
      [key + ':album', JSON.stringify([{ id: 1, day: 1, hour: 12, season: 0, words: null, src }])],
    ]
    for (const [k, value] of entries) localStorage.setItem(k, value)
    await new Promise<void>((resolve, reject) => {
      const req = indexedDB.open(key + ':annals', 1)
      req.onerror = () => reject(req.error)
      req.onupgradeneeded = () => req.result.createObjectStore('annals')
      req.onsuccess = () => {
        const tx = req.result.transaction('annals', 'readwrite')
        tx.objectStore('annals').put({ id, views: [{ year: 1, season: 0, folk: 5, homes: 2, joy: 50, src }] }, 'valley')
        tx.oncomplete = () => { req.result.close(); resolve() }
        tx.onabort = () => reject(tx.error)
      }
    })
    return entries
  }, { key: legacy, chapter: createGlen(CHAPTERS[12].setup), valley: createGlen(freeSetup(316)) })
  const shelf = page.locator('dialog.fg-archive')
  const open = () => page.getByRole('button', { name: '读取存档' }).click()
  const old = () => shelf.getByRole('button', { name: '导入小游戏存档' }).click()
  await open()
  await old()
  await expect(shelf).toContainText('第 13 章')
  await page.keyboard.press('Escape')
  await expect(shelf.locator('[data-slot]')).toHaveCount(0)
  await old()
  await shelf.getByRole('checkbox').check()
  await shelf.locator('article').filter({ hasText: '无尽小镇' }).getByRole('button').click()
  const towns = shelf.locator('[data-slot=endless]')
  await expect(towns).toHaveCount(1)
  const text = await readTransfer(page, towns.getByText('导出文件'))
  const exported = unpack(text)
  expect(exported.g.seed).toBe(316)
  expect(exported.views.map(v => v.year)).toEqual([1])
  expect(exported.album).toHaveLength(1)
  expect(exported.kept.levels[5].stars).toBe(3)
  expect(exported.kept.speed).toBe(4)
  expect(exported.g).not.toHaveProperty('annalsId')
  await towns.getByText('另存备份').click()
  await shelf.getByRole('textbox').fill('一盏灯的春天')
  await shelf.getByRole('button', { name: '另存新档' }).click()
  await expect(towns).toHaveCount(2)
  await page.reload()
  await open()
  const copy = towns.filter({ hasText: '一盏灯的春天' })
  await expect(copy).toBeVisible()
  const duplicate = unpack(await readTransfer(page, copy.getByText('导出文件')))
  expect(duplicate.views).toEqual(exported.views)
  expect(duplicate.album).toEqual(exported.album)
  await copy.getByText('删除').click()
  await shelf.getByRole('button', { name: '保留' }).click()
  await expect(towns).toHaveCount(2)
  await copy.getByText('删除').click()
  await shelf.getByRole('button', { name: '确认删除' }).click()
  await expect(towns).toHaveCount(1)
  await upload(shelf, text.replace('"version":1', '"version":7'))
  await expect(shelf.getByRole('status')).toContainText('新版')
  await upload(shelf, text.replace('endless', 'altered'))
  await expect(shelf.getByRole('status')).toContainText('校验未通过')
  await expect(towns).toHaveCount(1)
  await upload(shelf, text)
  await shelf.getByRole('button', { name: '确认导入新档' }).click()
  await expect(towns).toHaveCount(2)
  await old()
  await shelf.locator('article').filter({ hasText: '第 13 章' }).getByRole('button').click()
  await expect(shelf.locator('[data-slot=story]')).toHaveCount(1)
  const same = await page.evaluate(entries => entries.every(([key, value]) => localStorage.getItem(key) === value), original)
  expect(same).toBe(true)
  await page.reload()
  await open()
  await expect(shelf.locator('[data-slot]')).toHaveCount(3)
  expect(errors).toEqual([])
})

test('touch import without IndexedDB survives a reload and can be exported across devices', async ({ browser, baseURL }) => {
  const page = await browser.newPage({ baseURL, viewport: { width: 360, height: 680 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' })
  await page.addInitScript(() => Object.defineProperty(window, 'indexedDB', { value: undefined }))
  await page.goto(route + 'en')
  const open = () => page.getByRole('button', { name: 'Saves', exact: true }).tap()
  const dialog = page.locator('dialog.fg-archive')
  await open()
  const town = startStory(44), name = 'Lanterns from the far side of the river'
  const file = pack({ g: town, name, mode: 'story', album: [], views: [], kept: preferences() })
  await upload(dialog, file)
  await dialog.getByRole('button', { name: 'Import as a new save' }).tap()
  await expect(dialog.locator('article')).toContainText(name)
  await expect(dialog.locator('article')).toContainText('Ch. 44')
  expect(await dialog.evaluate(d => d.scrollWidth <= d.clientWidth)).toBe(true)
  await page.reload()
  await expect(page.locator('.fg-storage-alert')).toContainText('limited browser storage')
  await open()
  const restored = unpack(await readTransfer(page, dialog.getByRole('button', { name: 'Export file' })))
  expect(restored.g.rng).toBe(town.rng)
  expect(restored.g.t).toBe(town.t)
  expect(restored.g.journey).toEqual(town.journey)
  expect(restored.name).toBe(name)
  await page.close()
})
