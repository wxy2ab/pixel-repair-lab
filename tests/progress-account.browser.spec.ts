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

async function openAccount(page: Page, entries: Record<string, string>, url = '/') {
  // Seed an existing browser before the game reads its persisted state.
  await page.goto('/api/ai/status')
  await page.evaluate(values => {
    for (const [key, value] of Object.entries(values)) localStorage.setItem(key, value)
  }, entries)
  await page.goto(url)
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

test('auto-save keeps a live warehouse draft in the account only while the device switch is on', async ({ page }) => {
  test.slow()
  await page.clock.install()
  const username = 'sprout-' + randomUUID().slice(0, 12)
  const levelId = 'challenge-sokoban-lift-delivery'
  const warehouseDraft = 'pixel-repair-lab:challenge-draft:' + levelId
  const dialog = await openAccount(page, { 'pixel-repair-lab:board-view': '2d' })
  await register(dialog, username, randomUUID())
  const autoSave = dialog.getByRole('switch', { name: '自动保存', exact: true })
  const toast = page.getByTestId('progress-autosave-toast')
  await expect(autoSave).not.toBeChecked()
  await dialog.getByRole('button', { name: '关闭', exact: true }).click()
  await page.goto('/#challenge-browse')
  await page.locator(`[data-challenge-level="${levelId}"]`).click()
  await page.locator('[data-push-direction="right"]').click()
  await expect(page.getByTestId('warehouse-readout')).toContainText('步数 1')
  await page.clock.fastForward(15_000)
  expect((await remoteBackup(page, username)).revision).toBe(0)

  const account = page.getByTestId('progress-account-trigger')
  await account.click()
  await autoSave.check()
  await dialog.getByRole('button', { name: '关闭', exact: true }).click()
  const saved = page.waitForResponse(response => {
    if (!response.url().endsWith('/api/account/progress') || response.request().method() !== 'PUT') return false
    const entry = response.request().postDataJSON().entries[warehouseDraft]
    return !!entry && JSON.parse(entry).warehouse.path === 'ru'
  })
  const up = page.locator('[data-push-direction="up"]')
  await up.click()
  expect((await saved).ok()).toBe(true)
  await expect(toast).toContainText('进度已自动保存')
  await expect(up).toBeFocused()
  await expect(dialog).toBeHidden()
  const backup = await remoteBackup(page, username)
  expect(JSON.parse(backup.entries[warehouseDraft]).warehouse.path).toBe('ru')
  await expect(toast).toBeHidden({ timeout: 10_000 })

  await page.reload()
  await page.locator(`[data-continue-challenge="${levelId}"]`).click()
  await account.click()
  await expect(autoSave).toBeChecked()
  await autoSave.uncheck()
  await dialog.getByRole('button', { name: '关闭', exact: true }).click()
  await page.getByRole('button', { name: '撤销一步' }).click()
  await expect(page.getByTestId('warehouse-readout')).toContainText('步数 1')
  expect(JSON.parse((await localValue(page, warehouseDraft))!).warehouse.path).toBe('r')
  await page.clock.fastForward(15_000)
  expect((await remoteBackup(page, username)).entries[warehouseDraft]).toBe(backup.entries[warehouseDraft])
})

test('two players sharing a browser keep separate auto-save choices and backups', async ({ page }) => {
  await page.clock.install()
  const first = 'sprout-' + randomUUID().slice(0, 12)
  const second = 'sprout-' + randomUUID().slice(0, 12)
  const password = randomUUID()
  const dialog = await openAccount(page, { ...guestProgress, 'pixel-repair-lab:board-view': '2d' })
  const autoSave = dialog.getByRole('switch', { name: '自动保存', exact: true })
  const logout = dialog.getByRole('button', { name: '退出登录', exact: true })
  await register(dialog, first, password)
  await autoSave.check()
  await expect.poll(async () => (await remoteBackup(page, first)).entries[completedKey]).toBe(completions)
  const firstBackup = await remoteBackup(page, first)
  await logout.click()
  await register(dialog, second, randomUUID())
  await expect(autoSave).not.toBeChecked()

  await dialog.getByRole('button', { name: '关闭', exact: true }).click()
  await page.goto('/#challenge-browse')
  await page.locator('[data-challenge-level="challenge-sokoban-lift-delivery"]').click()
  await page.locator('[data-push-direction="right"]').click()
  await expect(page.getByTestId('warehouse-readout')).toContainText('步数 1')
  await page.clock.fastForward(15_000)
  expect((await remoteBackup(page, second)).entries).toEqual({})

  await page.getByTestId('progress-account-trigger').click()
  await logout.click()
  await credentials(dialog, first, password)
  await dialog.getByRole('button', { name: '登录', exact: true }).click()
  await expect(autoSave).toBeChecked()
  await page.clock.fastForward(15_000)
  expect(await remoteBackup(page, first)).toEqual(firstBackup)
})

test('turning off auto-save during an upload still lets the player save manually', async ({ page }) => {
  const username = 'sprout-' + randomUUID().slice(0, 12)
  const dialog = await openAccount(page, guestProgress)
  await register(dialog, username, randomUUID())
  const autoSave = dialog.getByRole('switch', { name: '自动保存', exact: true })
  let release!: () => void
  const held = new Promise<void>(resolve => { release = resolve })
  await page.route('**/api/account/progress', async route => {
    await held
    await route.continue()
  }, { times: 1 })
  const uploading = page.waitForRequest(request => request.method() === 'PUT' && request.url().endsWith('/api/account/progress'))
  await autoSave.check()
  await uploading
  try {
    await autoSave.uncheck()
    await dialog.getByRole('button', { name: '保存进度', exact: true }).click()
    await dialog.getByRole('button', { name: '确认保存', exact: true }).click()
  } finally { release() }
  await expect(dialog.getByRole('status')).toContainText('进度已保存到账号')
  const backup = await remoteBackup(page, username)
  expect(backup.revision).toBe(2)
  expect(backup.entries).toMatchObject(guestProgress)
  await expect(autoSave).not.toBeChecked()
})

test('a conflicting auto-save preserves the newer backup and lets the player restore it', async ({ page }) => {
  test.slow()
  const username = 'sprout-' + randomUUID().slice(0, 12)
  const levelId = 'challenge-sokoban-lift-delivery'
  const warehouseDraft = 'pixel-repair-lab:challenge-draft:' + levelId
  const dialog = await openAccount(page, { ...guestProgress, 'pixel-repair-lab:board-view': '2d' })
  await register(dialog, username, randomUUID())
  await dialog.getByRole('switch', { name: '自动保存', exact: true }).check()
  await dialog.getByRole('button', { name: '关闭', exact: true }).click()
  await page.goto('/#challenge-browse')
  await page.locator(`[data-challenge-level="${levelId}"]`).click()
  await page.locator('[data-push-direction="right"]').click()
  await expect.poll(async () => {
    const entry = (await remoteBackup(page, username)).entries[warehouseDraft]
    return entry && JSON.parse(entry).warehouse.path
  }).toBe('r')
  const base = await remoteBackup(page, username)
  const newer = { [completedKey]: JSON.stringify(['challenge-sokoban-first-nut-crate']) }
  const updated = await page.request.put('/api/account/progress', {
    headers: { 'X-Progress-User': encodeURIComponent(username) }, data: { revision: base.revision, entries: newer },
  })
  expect(updated.ok()).toBe(true)
  const rejected = page.waitForResponse(response => response.url().endsWith('/api/account/progress')
    && response.request().method() === 'PUT' && response.status() === 409)
  await page.locator('[data-push-direction="up"]').click()
  await rejected
  await expect(page.getByTestId('progress-autosave-toast')).toContainText('自动保存已暂停')
  await expect(dialog).toBeHidden()
  expect((await remoteBackup(page, username)).entries).toEqual(newer)
  expect(await localValue(page, completedKey)).toBe(completions)
  await page.getByTestId('progress-account-trigger').click()
  await dialog.getByRole('button', { name: '恢复进度', exact: true }).click()
  await dialog.getByRole('button', { name: '确认恢复', exact: true }).click()
  await expect(dialog.getByRole('status')).toContainText('进度已恢复到本机')
  expect(await localValue(page, completedKey)).toBe(newer[completedKey])
  expect((await remoteBackup(page, username)).entries).toEqual(newer)
})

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

test('the clear picker shows current campaign counts and play modes on a phone', async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const won = 'pixel-repair-lab:mini-campaign:won:mini-'
  const dialog = await openAccount(page, {
    ...Object.fromEntries(Array.from({ length: 12 }, (_, index) => [won + 'mistvale-' + String(index + 1).padStart(2, '0'), '1'])),
    [won + 'sudoku-01']: '1', [won + 'sudoku-99']: '1', [won + 'horde-rush-story-01']: '1',
  })
  await dialog.getByRole('button', { name: '管理本机进度' }).click()
  await dialog.getByRole('checkbox', { name: '小游戏进度' }).check()
  const picker = dialog.getByTestId('progress-clear-minigame')
  const game = (name: string) => picker.getByRole('checkbox', { name, exact: true })
  await expect(game('数独')).toHaveAccessibleDescription('已通关 1 / 50')
  await expect(game('雾河战记')).toHaveAccessibleDescription('全部通关 12 / 12')
  await expect(game('英雄塔防')).toHaveAccessibleDescription('已通关 0 / 80')
  await expect(game('军团塔防')).toHaveAccessibleDescription('经典版 · 已通关 0 / 50')
  await expect(game('1024')).toHaveAccessibleDescription('无尽模式')
  await expect(game('江汉春秋')).toHaveAccessibleDescription('自由模式')
  expect(await picker.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true)

  await game('数独').check()
  await picker.getByRole('searchbox').fill('Sudoku')
  const other = await context.newPage()
  await other.goto('/api/ai/status')
  await other.evaluate(key => localStorage.setItem(key, '1'), won + 'sudoku-02')
  await expect(game('数独')).toHaveAccessibleDescription('已通关 2 / 50')
  await expect(game('数独')).toBeChecked()
})

test('a guest can clear mini-game progress from an open game without losing favorites or lessons', async ({ page }) => {
  const campaign = 'pixel-repair-lab:mini-campaign:'
  const win = campaign + 'won:mini-sudoku-01'
  const favorite = campaign + 'favorite:sudoku'
  const saved = 'pixel-repair-lab:boards:chess:free'
  const dialog = await openAccount(page, {
    ...guestProgress, [languageKey]: 'en', [win]: '1', [favorite]: '1', [saved]: 'chess game',
  }, '/#minigames/sudoku/1')
  await expect(page.locator('.mini-stage-count')).toContainText('1 / 50')
  await dialog.getByRole('button', { name: 'Manage device progress' }).click()
  const games = dialog.getByRole('checkbox', { name: 'Mini-game progress' })
  const clear = dialog.getByRole('button', { name: 'Clear selected progress' })
  await games.check()
  await dialog.getByRole('button', { name: 'One level' }).click()
  await expect(games).toBeHidden()
  await dialog.getByRole('button', { name: 'All levels' }).click()
  await expect(games).not.toBeChecked()
  await expect(clear).toBeDisabled()
  await games.check()
  const all = dialog.getByTestId('progress-clear-minigame').getByRole('checkbox', { name: 'All mini-games', exact: true })
  await expect(all).not.toBeChecked()
  await expect(clear).toBeDisabled()
  await all.check()
  const sudoku = dialog.getByRole('checkbox', { name: 'Sudoku', exact: true })
  await expect(sudoku).toBeChecked()
  await sudoku.uncheck()
  await expect(all).toHaveJSProperty('indeterminate', true)
  await sudoku.check()
  await expect(all).toBeChecked()
  await clear.click()
  await dialog.getByRole('button', { name: 'Cancel', exact: true }).click()
  await expect(all).toBeChecked()
  expect(await localValue(page, win)).toBe('1')
  expect(await localValue(page, campaign + 'recent:sudoku')).toBe('mini-sudoku-01')
  expect(await localValue(page, saved)).toBe('chess game')
  await clear.click()
  await dialog.getByRole('button', { name: 'Confirm clear', exact: true }).click()
  await expect(dialog.getByRole('status')).toContainText('Selected progress cleared')
  await expect(page).toHaveURL(/#minigames$/)
  for (const key of [win, campaign + 'last', campaign + 'recent:sudoku', saved]) expect(await localValue(page, key)).toBeNull()
  expect(await localValue(page, favorite)).toBe('1')
  expect(await localValue(page, completedKey)).toBe(completions)
})

for (const [id, title] of [['sudoku', '数独'], ['chess', '国际象棋']]) {
  test('a guest playing Sudoku can clear only ' + id, async ({ page }) => {
    const campaign = 'pixel-repair-lab:mini-campaign:'
    const win = campaign + 'won:mini-sudoku-01'
    const favorite = campaign + 'favorite:' + id
    const chess = 'pixel-repair-lab:boards:chess:free'
    const dialog = await openAccount(page, {
      ...guestProgress, [win]: '1', [favorite]: '1', [chess]: 'saved game',
    }, '/#minigames/sudoku/1')
    await expect(page.locator('.mini-stage-count')).toContainText('1 / 50')
    await dialog.getByRole('button', { name: '管理本机进度' }).click()
    const picker = dialog.getByTestId('progress-clear-minigame')
    const clear = dialog.getByRole('button', { name: '清除所选进度', exact: true })
    await expect(picker).toBeHidden()
    await dialog.getByRole('checkbox', { name: '小游戏进度' }).check()
    const game = picker.getByRole('checkbox', { name: title, exact: true })
    await game.check()
    await game.uncheck()
    await expect(clear).toBeDisabled()
    await game.check()
    await clear.click()
    await expect(dialog.getByRole('region', { name: '确认操作' })).toContainText(title)
    await dialog.getByRole('button', { name: '取消', exact: true }).click()
    await expect(game).toBeChecked()
    expect(await localValue(page, win)).toBe('1')
    expect(await localValue(page, chess)).toBe('saved game')
    const started = await page.evaluate(() => performance.timeOrigin)
    await clear.click()
    await dialog.getByRole('button', { name: '确认清除', exact: true }).click()
    await expect(dialog.getByRole('status')).toContainText('清除')
    const clearedSudoku = id === 'sudoku'
    await expect(page).toHaveURL(clearedSudoku ? /#minigames$/ : /#minigames\/sudoku\/1$/)
    if (!clearedSudoku) expect(await page.evaluate(() => performance.timeOrigin)).toBe(started)
    expect(await localValue(page, win)).toBe(clearedSudoku ? null : '1')
    expect(await localValue(page, campaign + 'recent:sudoku')).toBe(clearedSudoku ? null : 'mini-sudoku-01')
    expect(await localValue(page, campaign + 'last')).toBe(clearedSudoku ? null : 'sudoku')
    expect(await localValue(page, chess)).toBe(clearedSudoku ? 'saved game' : null)
    expect(await localValue(page, favorite)).toBe('1')
    expect(await localValue(page, completedKey)).toBe(completions)
  })
}

test('clearing several games updates the gallery and only reloads tabs playing a selected game', async ({ page, context }) => {
  const best = 'pixel-repair-lab:mini-numbers:1024:best'
  const kenkenWin = 'pixel-repair-lab:mini-campaign:won:mini-kenken-01'
  const dialog = await openAccount(page, {
    [languageKey]: 'en', 'pixel-repair-lab:mini-campaign:won:mini-sudoku-01': '1', [best]: '123', [kenkenWin]: '1',
  }, '/#minigames')
  const card = page.locator('.mini-card[aria-label="Sudoku"]')
  await expect(card).toContainText('1 / 50')
  const sudoku = await context.newPage()
  await sudoku.goto('/#minigames/sudoku/1')
  await expect(sudoku.locator('.mini-stage-count')).toContainText('1 / 50')
  const kenken = await context.newPage()
  await kenken.goto('/#minigames/kenken/1')
  await expect(kenken.locator('.mini-stage-count')).toBeVisible()
  const started = await kenken.evaluate(() => performance.timeOrigin)
  await dialog.getByRole('button', { name: 'Manage device progress' }).click()
  await dialog.getByRole('checkbox', { name: 'Mini-game progress' }).check()
  const picker = dialog.getByTestId('progress-clear-minigame')
  const selected = ['1024', 'Sudoku']
  for (const name of selected) {
    await picker.getByRole('searchbox').fill(name)
    await picker.getByRole('checkbox', { name, exact: true }).check()
  }
  await expect(picker).toContainText('Selected 2 /')
  const clear = dialog.getByRole('button', { name: 'Clear selected progress' })
  await clear.click()
  const confirm = dialog.locator('.progress-account-confirm')
  for (const name of selected) await expect(confirm).toContainText(name)
  await expect(confirm).not.toContainText('KenKen')
  await dialog.getByRole('button', { name: 'Cancel', exact: true }).click()
  for (const name of selected) await expect(picker.getByRole('checkbox', { name, exact: true })).toBeChecked()
  expect(await localValue(page, best)).toBe('123')
  await clear.click()
  await dialog.getByRole('button', { name: 'Confirm clear' }).click()
  await expect(dialog.getByRole('status')).toContainText('Selected progress cleared')
  await expect(card).toContainText('0 / 50')
  expect(await localValue(page, best)).toBeNull()
  expect(await localValue(page, kenkenWin)).toBe('1')
  await expect(sudoku).toHaveURL(/#minigames$/)
  await expect(sudoku.locator('.mini-hub')).toBeVisible()
  await expect(kenken).toHaveURL(/#minigames\/kenken\/1$/)
  expect(await kenken.evaluate(() => performance.timeOrigin)).toBe(started)
  await dialog.getByRole('button', { name: 'Manage device progress' }).click()
  await dialog.getByRole('checkbox', { name: 'Mini-game progress' }).check()
  await expect(picker.getByRole('checkbox', { name: 'Sudoku', exact: true })).toHaveAccessibleDescription('Cleared 0 / 50')
  await expect(picker.getByRole('checkbox', { name: 'KenKen', exact: true })).toHaveAccessibleDescription('Cleared 1 / 50')
  await expect(picker.getByRole('checkbox', { name: '1024', exact: true })).toHaveAccessibleDescription('Endless play')
})

test('clearing only mini-game progress leaves a signed-in player’s backup unchanged', async ({ page }) => {
  const username = 'sprout-' + randomUUID().slice(0, 12)
  const best = 'pixel-repair-lab:mini-numbers:1024:best'
  const dialog = await openAccount(page, { ...guestProgress, [best]: '123' })
  await register(dialog, username, randomUUID())
  await dialog.getByRole('button', { name: '保存进度', exact: true }).click()
  await dialog.getByRole('button', { name: '确认保存', exact: true }).click()
  await expect(dialog.getByRole('status')).toContainText('进度已保存到账号')
  const before = await remoteBackup(page, username)
  expect(before.entries[best]).toBeUndefined()
  const deletes: string[] = []
  page.on('request', request => {
    if (request.method() === 'DELETE' && request.url().endsWith('/api/account/progress')) deletes.push(request.url())
  })
  await dialog.getByRole('button', { name: '按类别清除' }).click()
  await dialog.getByRole('checkbox', { name: '小游戏进度' }).check()
  await dialog.getByTestId('progress-clear-minigame').getByRole('checkbox', { name: '全部小游戏', exact: true }).check()
  await dialog.getByRole('button', { name: '清除所选进度' }).click()
  await dialog.getByRole('button', { name: '确认清除' }).click()
  await expect(dialog.getByRole('status')).toContainText('清除')
  expect(await localValue(page, best)).toBeNull()
  expect(await remoteBackup(page, username)).toEqual(before)
  expect(deletes).toEqual([])

  // Mixing a local-only selection with a backed-up category still clears both.
  const other = 'pixel-repair-lab:mini-campaign:won:mini-sudoku-01'
  const chess = 'pixel-repair-lab:boards:chess:free'
  await page.evaluate(({ best, chess, other }) => {
    localStorage.setItem(best, '246')
    localStorage.setItem(chess, 'saved game')
    localStorage.setItem(other, '1')
  }, { best, chess, other })
  await dialog.getByRole('button', { name: '按类别清除' }).click()
  await dialog.getByRole('checkbox', { name: '小游戏进度' }).check()
  await dialog.getByRole('checkbox', { name: '代码与指令卡草稿' }).check()
  await expect(dialog.getByRole('button', { name: '清除所选进度' })).toBeDisabled()
  const picker = dialog.getByTestId('progress-clear-minigame')
  await picker.getByRole('checkbox', { name: '1024', exact: true }).check()
  await picker.getByRole('checkbox', { name: '国际象棋', exact: true }).check()
  await dialog.getByRole('button', { name: '清除所选进度' }).click()
  await expect(dialog.getByRole('region', { name: '确认操作' })).toContainText('1024')
  await expect(dialog.getByRole('region', { name: '确认操作' })).toContainText('国际象棋')
  await dialog.getByRole('button', { name: '确认清除' }).click()
  await expect(dialog.getByRole('status')).toContainText('清除')
  expect(await localValue(page, best)).toBeNull()
  expect(await localValue(page, chess)).toBeNull()
  expect(await localValue(page, other)).toBe('1')
  expect(await localValue(page, draftKey)).toBeNull()
  const { entries } = await remoteBackup(page, username)
  expect(entries[draftKey]).toBeUndefined()
  expect(entries[completedKey]).toBe(completions)
  expect(deletes).toHaveLength(1)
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
