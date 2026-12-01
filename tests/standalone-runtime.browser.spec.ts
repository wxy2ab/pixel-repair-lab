import { expect, test, type Page } from '@playwright/test'
import sequence from '../levels/701-sequence-notes.json' with { type: 'json' }
import web from '../levels/6992-program-web.json' with { type: 'json' }
import warehouse from '../levels/2161-sokoban-first-nut-crate.json' with { type: 'json' }

// Serve the same module and bundled JSON shapes as the Android app. A real
// network request to the Node API is a test failure, even on the development host.
test.beforeEach(async ({ page, context }) => {
  await context.route('**/api/**', route => route.abort())
  const levels = [web, sequence]
  await context.route('**/offline/home.json', route => route.fulfill({ json: { levels, issues: [], version: 'test', challengeCount: 1,
    challengeIndex: [{ id: warehouse.id, title: warehouse.title, order: warehouse.order, type: 'warehouse', difficulty: 'starter' }] } }))
  await context.route('**/offline/levels.json', route => route.fulfill({ json: { levels: [...levels, warehouse], issues: [] } }))
  await context.route('**/standalone-test', route => route.fulfill({ contentType: 'text/html', body:
    '<script type="module">import { installStandaloneRuntime } from "/src/standalone/runtime.ts"; installStandaloneRuntime(); document.title = "ready";</script>' }))
  await page.goto('/standalone-test')
  await expect(page).toHaveTitle('ready')
})

function api(page: Page, path: string, method = 'GET', body?: unknown, user?: string) {
  return page.evaluate(async ({ path, method, body, user }) => {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' }
    if (user) headers['X-Progress-User'] = encodeURIComponent(user)
    const response = await fetch('/api/' + path, { method, headers, body: JSON.stringify(body) })
    return { status: response.status, body: await response.json() }
  }, { path, method, body, user })
}

test('local backup survives reload and account changes; concurrent writes cannot overwrite a newer save', async ({ page }) => {
  const user = '维修员'
  const login = { username: user, password: 'my-test-pass' }
  expect((await api(page, 'account/session')).body).toEqual({ user: null })
  expect((await api(page, 'account/register', 'POST', login)).status).toBe(201)
  expect((await api(page, 'account/progress-info')).body).toEqual({ revision: 0, savedAt: null })
  const entries = { 'pixel-repair-lab:completed': '["level1","level2"]', 'pixel-repair-lab:challenge-draft:level1': 'draft' }
  const save = () => api(page, 'account/progress', 'PUT', { entries, revision: 0 }, user)
  expect((await Promise.all([save(), save()])).map(reply => reply.status).sort()).toEqual([200, 409])
  await page.reload()
  await expect(page).toHaveTitle('ready')
  expect((await api(page, 'account/session')).body).toEqual({ user })
  expect((await api(page, 'account/progress')).body.entries).toEqual(entries)
  expect((await api(page, 'account/progress', 'DELETE', { revision: 1, categories: ['learning'], levelId: 'level1' }, '另一个用户')).status).toBe(409)
  const cleared = await api(page, 'account/progress', 'DELETE', { revision: 1, categories: ['learning'], levelId: 'level1' }, user)
  expect(cleared.body.entries).toEqual({ ...entries, 'pixel-repair-lab:completed': '["level2"]' })
  expect((await api(page, 'account/reports', 'POST', { category: 'learning', message: 'Check my lesson' }, user)).status).toBe(201)
  expect((await api(page, 'account/logout', 'POST', {}, user)).status).toBe(200)
  expect((await api(page, 'account/progress')).status).toBe(401)
  expect((await api(page, 'account/login', 'POST', { ...login, password: 'wrong-password' })).status).toBe(401)
  expect((await api(page, 'account/login', 'POST', login)).body).toEqual({ user })
  expect((await api(page, 'account/progress')).body.revision).toBe(2)
})

test('home resumes a selected challenge, the Web lesson runs its source, and creations run the same reference check', async ({ page }) => {
  const home = await api(page, 'levels/home', 'POST', { index: false, details: [] })
  expect(home.body.levels.map((l: { id: string }) => l.id)).not.toContain(warehouse.id)
  expect(home.body.challengeIndex).toEqual([])
  const resume = await api(page, 'levels/home', 'POST', { index: true, details: [warehouse.id] })
  expect(resume.body.levels.map((l: { id: string }) => l.id)).toContain(warehouse.id)
  expect(resume.body.challengeIndex[0].id).toBe(warehouse.id)
  expect((await api(page, 'program/run', 'POST', { levelId: web.id, input: 6 })).body).toEqual({ input: 6, output: '9' })
  expect((await api(page, 'program/run', 'POST', { levelId: web.id, input: 11 })).status).toBe(400)
  expect((await api(page, 'ai/settings')).body).toMatchObject({ canManage: false, offline: true })
  const copy = { ...warehouse, id: 'work-another-name' }
  const accepted = await api(page, 'ai/levels/validate', 'POST', { level: copy })
  expect(accepted.body).toEqual({ level: copy, duplicateMap: { id: warehouse.id, title: warehouse.title } })
  const near = await api(page, 'ai/levels/validate', 'POST', { level: { ...copy, tiles: ['#.###', ...copy.tiles.slice(1)] } })
  expect(near.status).toBe(200)
  expect(near.body.duplicateMap).toBeUndefined()
  expect(near.body.similarMap).toMatchObject({ id: warehouse.id, kind: 'wall', changed: [expect.anything()] })
  const rejected = await api(page, 'ai/levels/validate', 'POST', { level: { ...warehouse, solutionCards: [{ cardId: 'left' }] } })
  expect(rejected.status).toBe(422)
  expect(rejected.body.issues[0].path).toBe('/solutionCards')
})
