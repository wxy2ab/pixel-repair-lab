import { randomUUID } from 'node:crypto'
import { test, expect, type Locator, type Page } from '@playwright/test'

const completedKey = 'pixel-repair-lab:completed'
const algorithmsKey = 'pixel-repair-lab:algorithms'
const draftKey = 'pixel-repair-lab:challenge-draft:challenge-brass-bell-lane'
const languageKey = 'pixel-repair-lab:locale'
const completions = JSON.stringify(['python-program-basics'])
const algorithms = JSON.stringify({ charge: 'def charge(value):\n    return value + 3' })
const draft = JSON.stringify({ kind: 'arena', mode: 'relaxed', source: 'wait()\n' })
const guestProgress = { [completedKey]: completions, [algorithmsKey]: algorithms, [draftKey]: draft }

test.use({ reducedMotion: 'reduce' })

async function openAccount(page: Page, entries: Record<string, string>) {
  // Seed an existing browser before the game reads its persisted state.
  await page.goto('/api/ai/status')
  await page.evaluate(values => {
    for (const [key, value] of Object.entries(values)) localStorage.setItem(key, value)
  }, entries)
  await page.goto('/')
  await page.getByTestId('progress-account-trigger').click()
  return page.getByTestId('progress-account-dialog')
}

async function credentials(dialog: Locator, username: string, password: string) {
  await dialog.locator('input[name="username"]').fill(username)
  await dialog.locator('input[name="password"]').fill(password)
}

async function register(dialog: Locator, username: string, password: string) {
  await dialog.getByRole('button', { name: '创建账号', exact: true }).click()
  await credentials(dialog, username, password)
  await dialog.getByRole('button', { name: '注册并登录', exact: true }).click()
  await expect(dialog.getByText(username, { exact: true })).toBeVisible()
}

const localValue = (page: Page, key: string) => page.evaluate(id => localStorage.getItem(id), key)

async function remoteBackup(page: Page, username: string) {
  const response = await page.request.get('/api/account/progress', { headers: { 'X-Progress-User': encodeURIComponent(username) } })
  expect(response.ok()).toBe(true)
  return response.json() as Promise<{ revision: number; entries: Record<string, string> }>
}

test('a guest saves existing progress, recovers on another device and clears only the chosen category', async ({ page, browser, baseURL }) => {
  test.slow()
  const username = 'sprout-' + randomUUID().slice(0, 12)
  const password = randomUUID()
  const first = await openAccount(page, { ...guestProgress, [languageKey]: 'zh' })
  await register(first, username, password)
  expect((await remoteBackup(page, username)).entries).toEqual({})
  await first.getByRole('button', { name: '保存进度', exact: true }).click()
  await first.getByRole('button', { name: '确认保存', exact: true }).click()
  await expect(first.getByRole('status')).toContainText('进度已保存到账号')
  const backup = await remoteBackup(page, username)
  expect(backup.entries).toMatchObject(guestProgress)
  expect(backup.entries[languageKey]).toBeUndefined()

  const device = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' })
  try {
    const next = await device.newPage()
    const second = await openAccount(next, { [languageKey]: 'en' })
    await credentials(second, username, password)
    await second.getByRole('button', { name: 'Sign in', exact: true }).click()
    await second.getByRole('button', { name: 'Restore progress', exact: true }).click()
    expect(await localValue(next, algorithmsKey)).toBeNull()
    await second.getByRole('button', { name: 'Confirm restore', exact: true }).click()
    await expect(second.getByRole('status')).toContainText('restored on this device')
    expect(await localValue(next, completedKey)).toBe(completions)
    expect(await localValue(next, algorithmsKey)).toBe(algorithms)
    expect(await localValue(next, draftKey)).toBe(draft)
    expect(await localValue(next, languageKey)).toBe('en')

    await second.getByRole('button', { name: 'Clear by category' }).click()
    await second.getByRole('checkbox', { name: 'Code and card drafts' }).check()
    await second.getByRole('button', { name: 'Clear selected progress' }).click()
    await second.getByRole('button', { name: 'Cancel', exact: true }).click()
    expect(await localValue(next, draftKey)).toBe(draft)
    await second.getByRole('button', { name: 'Clear selected progress' }).click()
    await second.getByRole('button', { name: 'Confirm clear', exact: true }).click()
    await expect(second.getByRole('status')).toContainText('Selected progress cleared')
    expect(await localValue(next, draftKey)).toBeNull()
    expect(await localValue(next, algorithmsKey)).toBe(algorithms)
    expect(await localValue(next, completedKey)).toBe(completions)
    expect(await localValue(next, languageKey)).toBe('en')
    const cleared = await remoteBackup(page, username)
    expect(cleared.entries).toMatchObject({ [algorithmsKey]: algorithms, [completedKey]: completions })
    expect(cleared.entries[draftKey]).toBeUndefined()

    await second.getByRole('button', { name: 'Report a progress issue' }).click()
    await second.getByLabel('Progress category').selectOption('drafts')
    await second.getByLabel('What happened?').fill('My last card was missing.')
    await second.getByRole('button', { name: 'Submit report' }).click()
    await expect(second.getByRole('status')).toContainText(/Report ID \S+/)
  } finally {
    await device.close()
  }
})

test('incorrect credentials and a stale save leave guest progress and the newer backup intact', async ({ page }) => {
  const username = 'sprout-' + randomUUID().slice(0, 12)
  const password = randomUUID()
  const dialog = await openAccount(page, guestProgress)
  await credentials(dialog, username, password)
  await dialog.getByRole('button', { name: '登录', exact: true }).click()
  await expect(dialog.getByRole('alert')).toContainText('用户名或密码有误')
  expect(await localValue(page, algorithmsKey)).toBe(algorithms)
  await register(dialog, username, password)
  const newer = { [completedKey]: '["other-device-level"]' }
  const changed = await page.request.put('/api/account/progress', {
    headers: { 'X-Progress-User': encodeURIComponent(username) }, data: { revision: 0, entries: newer },
  })
  expect(changed.ok()).toBe(true)
  await dialog.getByRole('button', { name: '保存进度', exact: true }).click()
  await dialog.getByRole('button', { name: '确认保存', exact: true }).click()
  await expect(dialog.getByRole('alert')).toContainText('另一处更新了备份')
  expect(await localValue(page, completedKey)).toBe(completions)
  expect(await localValue(page, algorithmsKey)).toBe(algorithms)
  expect((await remoteBackup(page, username)).entries).toEqual(newer)
})

test('a guest clears only study history, and an open mistake notebook updates in another tab', async ({ page, context }) => {
  const recordKey = 'pixel-repair-lab:learning-record'
  const mistakes = JSON.stringify({ 'first-steps': { mistakes: 2, lastMistakeAt: 1700000000000, pending: true } })
  const backupRequests: string[] = []
  context.on('request', request => {
    if (new URL(request.url()).pathname.startsWith('/api/account/progress')) backupRequests.push(request.method())
  })
  const account = await openAccount(page, { ...guestProgress, [recordKey]: mistakes, [languageKey]: 'en' })
  await expect(account.getByRole('button', { name: 'Sign in', exact: true })).toBeVisible()
  const notebook = await context.newPage()
  await notebook.goto('/#mistake-notebook')
  const exercise = notebook.locator('[data-mistake-level="first-steps"]')
  await expect(exercise).toContainText('2 mistakes')

  await account.getByRole('button', { name: 'Manage device progress' }).click()
  await account.getByRole('checkbox', { name: 'Study history and mistakes' }).check()
  await account.getByRole('button', { name: 'Clear selected progress' }).click()
  await account.getByRole('button', { name: 'Cancel', exact: true }).click()
  expect(await localValue(page, recordKey)).toBe(mistakes)
  await expect(exercise).toContainText('2 mistakes')
  await account.getByRole('button', { name: 'Clear selected progress' }).click()
  await account.getByRole('button', { name: 'Confirm clear', exact: true }).click()
  await expect(account.getByRole('status')).toContainText('Selected progress cleared')
  await expect(notebook.getByText(/No mistakes recorded yet/)).toBeVisible()
  await expect(exercise).toHaveCount(0)
  expect(await localValue(notebook, completedKey)).toBe(completions)
  expect(await localValue(notebook, languageKey)).toBe('en')
  expect(await (await page.request.get('/api/account/session')).json()).toEqual({ user: null })
  expect(backupRequests).toEqual([])
})

test('clearing one level removes only its selected data from the device and account', async ({ page }) => {
  const username = 'sprout-' + randomUUID().slice(0, 12)
  const original = ['first-steps', 'challenge-brass-bell-lane']
  const dialog = await openAccount(page, { ...guestProgress, [completedKey]: JSON.stringify(original) })
  await register(dialog, username, randomUUID())
  await dialog.getByRole('button', { name: '保存进度', exact: true }).click()
  await dialog.getByRole('button', { name: '确认保存', exact: true }).click()
  await expect(dialog.getByRole('status')).toBeVisible()
  await dialog.getByRole('button', { name: '按类别清除', exact: true }).click()
  await dialog.getByRole('button', { name: '指定关卡', exact: true }).click()
  await dialog.getByRole('checkbox', { name: '通关进度与学习位置' }).check()
  const next = dialog.getByRole('button', { name: '清除所选进度', exact: true })
  await expect(next).toBeDisabled()
  await dialog.getByRole('searchbox', { name: '搜索关卡' }).fill('first-steps')
  await dialog.getByTestId('progress-clear-level').selectOption('first-steps')
  await next.click()
  const confirmation = dialog.getByRole('region', { name: '确认操作' })
  await expect(confirmation).toContainText('first-steps')
  await confirmation.getByRole('button', { name: '确认清除', exact: true }).click()
  await expect(dialog.getByRole('status')).toContainText('清除')
  const remaining = JSON.stringify(['challenge-brass-bell-lane'])
  expect(await localValue(page, completedKey)).toBe(remaining)
  expect(await localValue(page, draftKey)).toBe(draft)
  const backup = await remoteBackup(page, username)
  expect(backup.entries).toMatchObject({ [completedKey]: remaining, [draftKey]: draft, [algorithmsKey]: algorithms })
})
