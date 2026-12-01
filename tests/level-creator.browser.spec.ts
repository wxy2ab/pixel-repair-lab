import { expect, test } from '@playwright/test'
import { readFile } from 'node:fs/promises'

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('pixel-repair-lab:board-view', '2d'))
  await page.goto('/')
  await page.getByRole('button', { name: '关卡预览', exact: true }).click()
  await page.getByRole('button', { name: '创作关卡', exact: true }).click()
})

test('create, clear, name, reopen and export a separate warehouse at the real preview entry', async ({ page }) => {
  test.setTimeout(100_000)
  await page.getByRole('button', { name: '生成并验关' }).click()
  const name = page.getByLabel('作品名称')
  await expect(name).toBeVisible({ timeout: 40_000 })
  await name.fill('我的镜面货仓')
  await page.getByRole('button', { name: '保存作品', exact: true }).click()
  await expect(page.getByRole('button', { name: '已保存', exact: true })).toBeDisabled()
  const progressKeys = () => page.evaluate(() => Object.fromEntries(Object.entries(localStorage).filter(([k]) => /progress|challenge-draft|runner-ghost|score/i.test(k))))
  const original = await progressKeys()
  await page.getByRole('button', { name: '一键试玩' }).click()
  await page.locator('[data-push-direction="left"]').click()
  await expect(page.getByText('试玩成功', { exact: true })).toBeVisible()
  expect(await progressKeys()).toEqual(original)
  await page.reload()
  await page.getByRole('button', { name: '关卡预览', exact: true }).click()
  await page.getByRole('button', { name: '我的作品', exact: true }).click()
  await expect(page.getByText('我的镜面货仓', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: '打开作品' }).click()
  await expect(name).toHaveValue('我的镜面货仓')
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: '导出 JSON' }).click()
  const file = await (await download).path()
  const json = await readFile(file!)
  expect(JSON.parse(json.toString()).id).toMatch(/^work-/)
  await page.getByRole('button', { name: '导入 JSON' }).click()
  await page.getByLabel('关卡 JSON 文件').setInputFiles({ name: 'warehouse.json', mimeType: 'application/json', buffer: json })
  await expect(page.getByText('配置校验通过')).toBeVisible()
  await expect(page.getByRole('heading', { name: '我的镜面货仓' })).toBeVisible()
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
