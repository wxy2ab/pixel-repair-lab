import { expect, test, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import type { CardInstance } from '../src/shared/types'
import starterWarehouse from '../levels/2161-sokoban-first-nut-crate.json' with { type: 'json' }

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('pixel-repair-lab:board-view', '2d'))
  await page.goto('/')
  await page.getByRole('button', { name: '关卡预览', exact: true }).click()
  await page.getByRole('button', { name: '创作关卡', exact: true }).click()
})

test('draw, import, verify and reopen an enhanced portal warehouse', async ({ page }) => {
  test.setTimeout(75_000)
  await page.getByLabel('玩法', { exact: true }).selectOption('warehouse-enhanced')
  await page.getByLabel('起始设计').selectOption('template-enhanced-portal')
  await page.getByRole('button', { name: '手绘地图' }).click()
  const editor = page.getByRole('region', { name: '增强仓库画板' })
  await editor.getByLabel('图层').selectOption('object')
  await editor.getByLabel('画笔').selectOption('$X')
  const portalCell = editor.locator('[data-terrain="tR"]').first()
  await portalCell.click()
  await expect(portalCell).toHaveAttribute('data-object', '$X')
  await expect(portalCell.getByRole('img')).toHaveAccessibleName('红色传送门 · 灰色障碍箱')
  await editor.getByRole('button', { name: '撤销' }).click()
  await expect(portalCell).toHaveAttribute('data-object', '__')
  await editor.getByText('导入地图或复制布局', { exact: true }).click()
  const raw = editor.getByLabel('布局编码或关卡 JSON')
  const design = await raw.inputValue()
  await raw.fill(JSON.stringify({ data: { puzzle: { design, puzzletype: 'modern' } } }))
  await editor.getByRole('button', { name: '应用布局' }).click()
  await expect(raw).toHaveValue(design)
  const verified = page.waitForResponse(response => response.url().endsWith('/api/ai/levels/validate'))
  await editor.getByRole('button', { name: '求解并验关' }).click()
  const { level } = await (await verified).json()
  await expect(page.getByText('已通过验关', { exact: true })).toBeVisible({ timeout: 30_000 })
  await expect(editor.getByRole('status')).toContainText('1 次操作')
  await page.getByLabel('作品名称').fill('双传送门测试')
  await page.getByRole('button', { name: '保存作品', exact: true }).click()
  await expect(page.getByRole('button', { name: '已保存', exact: true })).toBeVisible()
  await page.getByRole('button', { name: '我的作品', exact: true }).click()
  await page.getByRole('button', { name: '打开作品', exact: true }).click()
  await page.getByRole('button', { name: '编辑这张地图' }).click()
  await expect(page.locator('.enhanced-editor-board button[data-terrain="tR"]')).toHaveCount(2)
  await page.getByRole('button', { name: '导入 JSON', exact: true }).click()
  await page.getByLabel('关卡 JSON 文件').setInputFiles({ name: 'portal.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(level)) })
  await page.getByRole('button', { name: '在增强仓库画板中编辑' }).click()
  await expect(page.locator('.enhanced-editor-board button[data-terrain="tR"]')).toHaveCount(2)
})

test('create, clear, name, reopen and export a separate warehouse at the real preview entry', async ({ page }) => {
  test.setTimeout(100_000)
  const checked = page.waitForResponse(response => response.url().endsWith('/api/ai/levels/validate'))
  await page.getByRole('button', { name: '生成并验关' }).click()
  const { level } = await (await checked).json()
  const name = page.getByLabel('作品名称')
  await expect(name).toBeVisible({ timeout: 40_000 })
  await name.fill('我的出发仓')
  await page.getByRole('button', { name: '保存作品', exact: true }).click()
  await expect(page.getByRole('button', { name: '已保存', exact: true })).toBeDisabled()
  const progressKeys = () => page.evaluate(() => Object.fromEntries(Object.entries(localStorage).filter(([k]) => /progress|challenge-draft|runner-ghost|score/i.test(k))))
  const original = await progressKeys()
  await page.getByRole('button', { name: '一键试玩' }).click()
  for (const card of level.solutionCards as CardInstance[]) {
    await page.locator(`[data-push-direction="${card.cardId}"]`).click()
  }
  await expect(page.getByText('试玩成功', { exact: true })).toBeVisible()
  expect(await progressKeys()).toEqual(original)
  await page.reload()
  await page.getByRole('button', { name: '关卡预览', exact: true }).click()
  await page.getByRole('button', { name: '我的作品', exact: true }).click()
  await expect(page.getByText('我的出发仓', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: '打开作品' }).click()
  await expect(name).toHaveValue('我的出发仓')
  await name.fill('我的维修仓')
  await page.getByRole('button', { name: '保存作品', exact: true }).click()
  await expect(page.getByRole('button', { name: '已保存', exact: true })).toBeDisabled()
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: '导出 JSON' }).click()
  const file = await (await download).path()
  const json = await readFile(file!)
  expect(JSON.parse(json.toString()).id).toMatch(/^work-/)
  await page.getByRole('button', { name: '导入 JSON' }).click()
  await page.getByLabel('关卡 JSON 文件').setInputFiles({ name: 'warehouse.json', mimeType: 'application/json', buffer: json })
  await expect(page.getByText('配置校验通过')).toBeVisible()
  await expect(page.getByRole('heading', { name: '我的维修仓' })).toBeVisible()
  await expect(page.getByRole('status').filter({ hasText: '与我的作品《我的维修仓》相同' })).toBeVisible()
  await page.getByRole('button', { name: '创作关卡', exact: true }).click()
  await page.getByRole('button', { name: '生成并验关' }).click()
  const match = page.getByRole('status').filter({ hasText: '与我的作品《我的维修仓》相同' })
  await expect(match).toBeVisible()
  await page.getByRole('button', { name: '重新检查并保存' }).click()
  await expect(match).toBeVisible()
  await page.getByRole('button', { name: '我的作品', exact: true }).click()
  await expect(page.locator('.creator-shelf li')).toHaveCount(1)
})

test('renaming a built-in map leaves it playable and exportable without adding a shelf copy', async ({ page }) => {
  test.setTimeout(80_000)
  await page.getByLabel('地图改动').selectOption('original')
  await page.getByRole('button', { name: '生成并验关' }).click()
  const duplicate = page.getByRole('status').filter({ hasText: '与内置关卡《第一箱螺母》相同' })
  await expect(duplicate).toBeVisible({ timeout: 40_000 })
  await expect(page.getByTestId('warehouse-comparison')).toHaveCount(0)
  await page.getByLabel('作品名称').fill('新名字')
  await expect(page.getByRole('button', { name: '保存作品' })).toBeDisabled()
  await expect(page.getByRole('button', { name: '导出 JSON' })).toBeEnabled()
  await page.getByRole('button', { name: '一键试玩' }).click()
  await page.locator('[data-push-direction="right"]').click()
  await expect(page.getByText('试玩成功', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'EN', exact: true }).click()
  await expect(page.getByText(/match the built-in level “The First Nut Crate”/)).toBeVisible()
  await page.getByRole('button', { name: 'My creations', exact: true }).click()
  await expect(page.getByText('No saved creations yet.', { exact: false })).toBeVisible()
})

test('two tabs cannot both add the same map or overwrite a different work with it', async ({ page, context }) => {
  const second = await context.newPage()
  await second.goto('/level.schema.json')
  const save = (tab: Page, id: string, turnLimit: number, name: string) => tab.evaluate(async ({ id, turnLimit, name, template }) => {
    const path = '/src/web/creationStore.ts'
    const { saveCreation } = await import(path)
    return saveCreation({ ...template, turnLimit, id, title: { ...template.title, en: name } }, [template])
  }, { id, turnLimit, name, template: starterWarehouse })
  const ids = ['work-first-tab', 'work-second-tab']
  const results = await Promise.all([save(page, ids[0], 5, 'First tab'), save(second, ids[1], 5, 'Second tab')])
  const inserted = results.findIndex(result => result === undefined)
  expect(inserted).toBeGreaterThanOrEqual(0)
  expect(results[1 - inserted]).toMatchObject({ source: 'shelf', id: ids[inserted] })
  expect(await save(page, ids[inserted], 5, 'Renamed')).toBeUndefined()
  const otherId = ids[1 - inserted]
  expect(await save(second, otherId, 7, 'Second map')).toBeUndefined()
  expect(await save(second, otherId, 5, 'Duplicate edit')).toMatchObject({ source: 'shelf', id: ids[inserted], title: { en: 'Renamed' } })
  const works = await page.evaluate(async () => {
    const path = '/src/web/creationStore.ts'
    return (await import(path)).listCreations()
  })
  expect(works).toHaveLength(2)
  expect(works).toEqual(expect.arrayContaining([expect.objectContaining({ id: otherId, level: expect.objectContaining({ turnLimit: 7 }) })]))
})

test('a blocked local shelf still lets the child generate, play and export', async ({ page }) => {
  test.setTimeout(80_000)
  await page.evaluate(() => {
    const open = indexedDB.open.bind(indexedDB)
    indexedDB.open = (...args) => {
      if (args[0] === 'pixel-repair-lab-creations') throw new DOMException('Storage disabled', 'SecurityError')
      return open(...args)
    }
  })
  await page.getByRole('button', { name: '生成并验关' }).click()
  await expect(page.getByLabel('作品名称')).toBeVisible({ timeout: 40_000 })
  await page.getByRole('button', { name: '保存作品' }).click()
  await expect(page.getByRole('alert')).toContainText('浏览器无法读写作品')
  const downloaded = page.waitForEvent('download')
  await page.getByRole('button', { name: '导出 JSON' }).click()
  const download = await downloaded
  expect(download.suggestedFilename()).toMatch(/^work-.*\.json$/)
  await page.getByRole('button', { name: '一键试玩' }).click()
  await expect(page.getByRole('button', { name: '返回预览' })).toBeVisible()
  await page.getByRole('button', { name: '导入 JSON' }).click()
  await page.getByLabel('关卡 JSON 文件').setInputFiles({ name: 'offline.json', mimeType: 'application/json',
    buffer: await readFile((await download.path())!) })
  await expect(page.getByText('配置校验通过')).toBeVisible()
  await page.getByRole('button', { name: '一键试玩' }).click()
  await expect(page.getByRole('button', { name: '返回预览' })).toBeVisible()
})

test('imported challenge copies show their source while course maps and later files keep their own preview', async ({ page }) => {
  test.setTimeout(80_000)
  await page.getByRole('button', { name: '导入 JSON' }).click()
  const input = page.getByLabel('关卡 JSON 文件')
  const file = (name: string, level: unknown) => ({ name, mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(level)) })
  const copy = { ...starterWarehouse, id: 'written-copy', title: { zh: '新仓', en: 'New warehouse' } }
  await input.setInputFiles(file('copy.json', copy))
  await expect(page.getByText('配置校验通过')).toBeVisible()
  await expect(page.getByRole('status').filter({ hasText: '与内置关卡《第一箱螺母》相同' })).toBeVisible()
  await page.getByRole('button', { name: '一键试玩' }).click()
  await page.locator('[data-push-direction="right"]').click()
  await expect(page.getByText('试玩成功', { exact: true })).toBeVisible()
  // A slow disk read of the first file may finish after the user has already opened the second.
  const releaseRead = await page.evaluateHandle(() => {
    const read = File.prototype.text
    let resume!: () => void, finish!: () => void
    const gate = new Promise<void>(resolve => { resume = resolve })
    const done = new Promise<void>(resolve => { finish = resolve })
    File.prototype.text = async function () {
      if (this.name !== 'delayed.json') return read.call(this)
      await gate
      const text = await read.call(this)
      setTimeout(finish, 0)
      return text
    }
    return () => { resume(); return done }
  })
  await input.setInputFiles(file('delayed.json', copy))
  const course = { ...copy, id: 'class-practice', stage: 'exercise', unit: { ...copy.unit, id: 'foundations' }, title: { zh: '课堂练习', en: 'Practice' } }
  await input.setInputFiles(file('class.json', course))
  await expect(page.getByRole('heading', { name: '课堂练习', exact: true })).toBeVisible()
  await releaseRead.evaluate(release => release())
  await releaseRead.dispose()
  await expect(page.getByText('配置校验通过')).toBeVisible()
  await expect(page.getByRole('heading', { name: '课堂练习', exact: true })).toBeVisible()
  await expect(page.getByRole('status').filter({ hasText: '地图和规则' })).toHaveCount(0)
})

test('templates open the real track, defense and arena scenes', async ({ page }) => {
  test.setTimeout(130_000)
  for (const kind of ['tower-defense', 'runner', 'arena']) {
    await page.getByLabel('玩法', { exact: true }).selectOption(kind)
    await page.getByLabel('难度', { exact: true }).selectOption('expert')
    const validated = page.waitForResponse(r => r.url().endsWith('/api/ai/levels/validate'))
    await page.getByRole('button', { name: '生成并验关' }).click()
    const response = await validated
    expect(response.ok(), await response.text()).toBeTruthy()
    const result = await response.json()
    await expect(page.getByLabel('作品名称')).toHaveValue(result.level.title.zh)
    await expect(page.getByRole('heading', { name: kind === 'tower-defense' ? '防守路线' : kind === 'runner' ? '赛道预览' : '初始棋盘' })).toBeVisible()
    await page.getByRole('button', { name: '一键试玩' }).click()
    await expect(page.getByRole('button', { name: '返回预览' })).toBeVisible()
    await page.getByRole('button', { name: '返回预览' }).click()
  }
})

test('model setup unlocks prompt creation and an invalid revision preserves the current work', async ({ page }) => {
  test.setTimeout(80_000)
  let available = false
  await page.route('**/api/ai/status', route => route.fulfill({ json: { available } }))
  await page.route('**/api/ai/settings', route => {
    if (route.request().method() === 'PUT') available = true
    return route.fulfill({ json: { canManage: true, available, hasKey: available, model: '', baseUrl: '' } })
  })
  await page.route('**/api/ai/settings/test', route => route.fulfill({ json: { ok: true } }))
  const settings = page.getByRole('button', { name: '模型连接设置' })
  await settings.click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('服务地址').fill('http://localhost:9191/v1')
  await dialog.getByLabel('模型名称').fill('playtest')
  await dialog.getByLabel('服务密钥').fill('test-only')
  await dialog.getByRole('button', { name: '测试连接' }).click()
  await expect(dialog.getByRole('status')).toContainText('测试成功')
  await dialog.getByRole('button', { name: '保存设置' }).click()
  await expect(dialog.getByRole('status')).toContainText('设置已生效')
  await dialog.getByRole('button', { name: '关闭' }).click()
  await expect(settings).toBeFocused()
  await page.getByRole('button', { name: 'AI 提示词' }).click()
  await page.getByLabel('你想设计什么挑战？').fill('把仓库叫作回声仓')
  let release: (() => void) | undefined
  await page.route('**/api/ai/levels/generate', async route => {
    const { base, prompt } = route.request().postDataJSON()
    if (prompt === '错误样例') return route.fulfill({ status: 422, json: { error: 'invalid-level', issues: [{ path: '/solutionCards', code: 'solution', message: 'Reference passed 0 of 1 scenarios.' }] } })
    if (prompt === '等一下') {
      await new Promise<void>(resolve => { release = resolve })
      await route.abort().catch(() => {})
      return
    }
    base.title.zh = prompt === '改名' ? '回声二号仓' : '回声仓'
    return route.fulfill({ json: { level: base } })
  })
  await page.getByRole('button', { name: '生成并验关' }).click()
  await expect(page.getByLabel('作品名称')).toHaveValue('回声仓')
  await page.getByLabel('请 AI 修改这个作品').fill('错误样例')
  await page.getByRole('button', { name: '修改并验关' }).click()
  await expect(page.getByRole('alert')).toContainText('/solutionCards')
  await expect(page.getByLabel('作品名称')).toHaveValue('回声仓')
  const revision = page.getByLabel('请 AI 修改这个作品')
  await revision.fill('等一下')
  await page.getByRole('button', { name: '修改并验关' }).click()
  await expect.poll(() => Boolean(release)).toBe(true)
  await page.getByRole('button', { name: '取消', exact: true }).click()
  release!()
  await expect(page.getByLabel('作品名称')).toHaveValue('回声仓')
  await revision.fill('改名')
  await page.getByRole('button', { name: '修改并验关' }).click()
  await expect(page.getByLabel('作品名称')).toHaveValue('回声二号仓')
})
