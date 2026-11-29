import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'

async function startServer(directory: string, development = false) {
  const app = spawn(process.execPath, ['--experimental-sqlite', '--import', 'tsx', 'src/server/index.ts', '--parent-stdin', ...(development ? [] : ['--production'])], {
    env: { ...process.env, PIXEL_REPAIR_DATA_DIR: directory, PORT: '0' },
    stdio: 'pipe', windowsHide: true,
  })
  const exited = once(app, 'exit')
  const address = await new Promise<string>((resolve, reject) => {
    let log = ''
    app.stdout.setEncoding('utf8').on('data', (chunk: string) => {
      log += chunk
      const url = log.match(/running at (http:\/\/127\.0\.0\.1:\d+)/)?.[1]
      if (url) resolve(url)
    })
    app.stderr.setEncoding('utf8').on('data', (chunk: string) => { log += chunk })
    exited.then(() => reject(new Error('Server ended before startup: ' + log)), reject)
  })
  return {
    address,
    stop: async () => {
      app.stdin.end()
      await exited
    },
  }
}

test('account backups isolate players, survive a restart, and clear only the chosen progress', { timeout: 60_000 }, async context => {
  const dir = await mkdtemp(join(tmpdir(), 'pixel-account-api-'))
  let app = await startServer(dir)
  context.after(async () => {
    await app.stop()
    await rm(dir, { recursive: true, force: true })
  })
  type Player = { user: string; cookie: string }
  const api = (route: string, method = 'GET', body?: unknown, player?: Player, extra?: Record<string, string>) => fetch(app.address + '/api/account/' + route, {
    method,
    headers: {
      ...(body !== undefined && { 'Content-Type': 'application/json' }),
      ...(player && { Cookie: player.cookie, 'X-Progress-User': encodeURIComponent(player.user) }),
      ...extra,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const credentials = (username: string) => ({ username, password: 'Puzzle session 123' })
  async function register(user: string): Promise<Player> {
    const response = await api('register', 'POST', credentials(user))
    assert.equal(response.status, 201)
    const cookie = response.headers.get('set-cookie')!
    assert.match(cookie, /; HttpOnly;/)
    assert.match(cookie, /; SameSite=Strict;/)
    assert.deepEqual(await response.json(), { user })
    return { user, cookie: cookie.split(';')[0] }
  }
  const initial = { revision: 0, entries: {}, savedAt: null }
  assert.deepEqual(await (await api('session')).json(), { user: null })
  assert.equal((await api('progress')).status, 401)
  assert.equal((await api('register', 'POST', credentials('松果'), undefined, { Origin: 'https://example.invalid' })).status, 403)
  const first = await register('松果')
  const other = await register('栗子')
  assert.equal((await api('register', 'POST', credentials(first.user))).status, 409)
  assert.equal((await api('login', 'POST', { username: first.user, password: 'wrong-pass' })).status, 401)
  assert.deepEqual(await (await api('progress', 'DELETE', { revision: 0, categories: ['matches'] }, first)).json(), initial)
  assert.deepEqual(await (await api('progress-info', 'GET', undefined, first)).json(), { revision: 0, savedAt: null })

  const completed = 'pixel-repair-lab:completed'
  const score = 'pixel-repair-lab:challenge-scores'
  const draft = 'pixel-repair-lab:challenge-draft:station-1'
  const entries = { [completed]: '["station-1"]', [score]: '{}', [draft]: 'x'.repeat(23_000) }
  assert.equal((await api('progress', 'PUT', { revision: 0, entries: { secret: 'no' } }, first)).status, 400)
  assert.equal((await api('progress', 'PUT', { revision: 0, entries }, { ...other, user: first.user })).status, 409)
  assert.equal((await api('progress', 'PUT', { revision: 0, entries }, undefined, { Cookie: first.cookie })).status, 409)
  const saves = await Promise.all([api('progress', 'PUT', { revision: 0, entries }, first), api('progress', 'PUT', { revision: 0, entries }, first)])
  assert.deepEqual(saves.map(res => res.status).sort(), [200, 409])
  assert.deepEqual(await saves.find(res => res.status === 409)!.json(), { error: 'conflict' })
  const saved = await saves.find(res => res.status === 200)!.json()
  assert.deepEqual(saved.entries, entries)
  assert.equal(saved.revision, 1)
  assert.equal(typeof saved.savedAt, 'number')
  assert.deepEqual(await (await api('progress', 'GET', undefined, other)).json(), initial)
  assert.deepEqual(await (await api('progress-info', 'GET', undefined, first)).json(), { revision: 1, savedAt: saved.savedAt })

  const secondDraft = 'pixel-repair-lab:challenge-draft:station-2'
  const twoLevels = { [completed]: '["station-1","station-2"]', [draft]: 'first program', [secondDraft]: 'second program' }
  assert.equal((await api('progress', 'PUT', { revision: 0, entries: twoLevels }, other)).status, 200)
  const selection = { revision: 1, categories: ['learning', 'drafts'], levelId: 'station-1' }
  assert.equal((await api('progress', 'DELETE', { ...selection, levelId: null }, other)).status, 400)
  assert.equal((await api('progress', 'DELETE', { ...selection, levelId: 'station/1' }, other)).status, 400)
  assert.equal((await api('progress', 'DELETE', { ...selection, categories: ['learning', 'algorithms'] }, other)).status, 400)
  assert.equal((await api('progress', 'DELETE', selection, other)).status, 200)
  const kept = await (await api('progress', 'GET', undefined, other)).json()
  assert.equal(kept.revision, 2)
  assert.deepEqual(kept.entries, { [completed]: '["station-2"]', [secondDraft]: 'second program' })
  assert.deepEqual(await (await api('progress', 'DELETE', { ...selection, revision: 2 }, other)).json(), kept)

  await app.stop()
  app = await startServer(dir)
  assert.deepEqual(await (await api('session', 'GET', undefined, first)).json(), { user: first.user })
  assert.deepEqual(await (await api('progress', 'GET', undefined, first)).json(), saved)
  const stale = await api('progress', 'DELETE', { revision: 0, categories: ['learning'] }, first)
  assert.equal(stale.status, 409)
  const clear = await (await api('progress', 'DELETE', { revision: 1, categories: ['learning', 'drafts'] }, first)).json()
  assert.equal(clear.revision, 2)
  assert.deepEqual(clear.entries, { [score]: '{}' })
  assert.deepEqual(await (await api('progress', 'DELETE', { revision: 2, categories: ['drafts'] }, first)).json(), clear)

  const report = { category: 'records', message: '昨天的练习次数少了一次。' }
  assert.equal((await api('reports', 'POST', report, { ...other, user: first.user })).status, 409)
  const receipt = await api('reports', 'POST', report, first)
  assert.equal(receipt.status, 201)
  const { id } = await receipt.json()
  const filename = join(dir, 'accounts.sqlite3')
  const row = execFileSync(process.execPath, ['--experimental-sqlite', '--input-type=commonjs', '-e', `
    const db = new (require('node:sqlite').DatabaseSync)(process.argv[1], {readOnly:true})
    console.log(JSON.stringify(db.prepare('SELECT username, category, message, revision FROM progress_reports WHERE id = ?').get(process.argv[2])))
  `, filename, id], { encoding: 'utf8', windowsHide: true })
  assert.deepEqual(JSON.parse(row), { username: first.user, ...report, revision: 2 })
  assert.equal((await readFile(filename)).includes(Buffer.from(credentials(first.user).password)), false)
  assert.equal((await fetch(app.address + '/accounts.sqlite3')).status, 404)

  assert.equal((await api('logout', 'POST', {}, { ...other, user: first.user })).status, 409)
  assert.equal((await api('logout', 'POST', {}, first)).status, 200)
  assert.equal((await api('progress', 'GET', undefined, first)).status, 401)
  assert.deepEqual(await (await api('session', 'GET', undefined, other)).json(), { user: other.user })
  const login = await api('login', 'POST', credentials(first.user))
  assert.equal(login.status, 200)
  const again = { user: first.user, cookie: login.headers.get('set-cookie')!.split(';')[0] }
  assert.deepEqual(await (await api('progress', 'GET', undefined, again)).json(), clear)
  await app.stop()
  app = await startServer(dir, true)
  const privateFile = filename.replaceAll('\\', '/')
  assert.equal((await fetch(app.address + '/@fs/' + privateFile + '?raw')).status, 404)
  assert.deepEqual(await (await api('progress-info', 'GET', undefined, again)).json(), { revision: 2, savedAt: clear.savedAt })
})
