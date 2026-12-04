import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { createServer, request } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { parseEnv } from 'node:util'
import { fileURLToPath } from 'node:url'
import type { Issue, Level } from '../src/shared/types'
import { configMessage } from '../src/web/text'
import { canManageSettings } from '../src/server/aiSettings'
import type { IncomingMessage } from 'node:http'

const project = fileURLToPath(new URL('../', import.meta.url))
const examples = [
  '2161-sokoban-first-nut-crate', '8301-tower-river-relay', '2201-brass-bell-lane', '7903-runner-skybridge-relay',
]

test('provider administration requires a direct connection to a loopback host', () => {
  const check = (remoteAddress: string, host: string, headers = {}) =>
    canManageSettings({ socket: { remoteAddress }, headers: { host, ...headers } } as IncomingMessage)
  assert.equal(check('192.168.1.20', 'localhost:5173'), false)
  assert.equal(check('127.0.0.1', 'classroom.test'), false)
  assert.equal(check('::1', '[::1]:5173'), true)
  assert.equal(check('::ffff:127.0.0.1', 'localhost:5173'), true)
  assert.equal(check('127.0.0.1', 'localhost:5173', { 'x-forwarded-for': '192.168.1.20' }), false)
})

test('host edits live provider settings; local and generated challenges run the official reference checks', { timeout: 120_000 }, async context => {
  const directory = await mkdtemp(join(tmpdir(), 'repair-ai-'))
  context.after(() => rm(directory, { recursive: true, force: true }))
  const file = join(directory, '.env')
  const original = "# keep the classroom settings\r\nHOST=127.0.0.1\r\nNOTES=\"room A\r\nAI_API_MODEL=part of the note\"\r\nAI_API_MODEL=old\r\n"
  await writeFile(file, original)
  let result: unknown = { ok: true }
  const calls: { auth?: string; model: string; messages: { content: string }[] }[] = []
  const provider = createServer(async (req, res) => {
    let data = ''
    for await (const bytes of req) data += bytes
    const { model, messages } = JSON.parse(data)
    calls.push({ auth: req.headers.authorization, model, messages })
    res.setHeader('Content-Type', 'application/json')
    res.end(JSON.stringify({ choices: [{ message: { content: JSON.stringify(result) } }] }))
  })
  provider.listen(0, '127.0.0.1')
  await once(provider, 'listening')
  context.after(() => { provider.closeAllConnections(); provider.close() })
  const address = provider.address()
  assert.ok(address && typeof address === 'object')
  const api = 'http://127.0.0.1:' + address.port + '/v1'
  const key = 'test-key#local'
  const app = spawn(process.execPath, ['--import', 'tsx', 'src/server/index.ts', '--production'], {
    cwd: project, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, HOST: '127.0.0.1', PORT: '0', PIXEL_REPAIR_ENV_FILE: file, AI_API_BASE_URL: '', AI_API_MODEL: '', AI_API_KEY: '' },
  })
  context.after(async () => {
    if (app.exitCode !== null || app.signalCode !== null) return
    const ended = once(app, 'exit')
    app.kill()
    await ended
  })
  const endpoint = await new Promise<string>((resolve, reject) => {
    let output = ''
    app.stdout.setEncoding('utf8').on('data', (data: string) => {
      output += data
      const url = output.match(/running at (http:\/\/127\.0\.0\.1:\d+)/)?.[1]
      if (url) resolve(url)
    })
    app.stderr.setEncoding('utf8').on('data', (data: string) => { output += data })
    app.once('error', reject)
    app.once('exit', code => reject(new Error('Game server exited ' + code + '. ' + output)))
  })
  async function call(path: string, method: string, body?: unknown, headers: Record<string, string> = {}) {
    const response = await fetch(endpoint + '/api/ai/' + path, {
      method, headers: { 'Content-Type': 'application/json', ...headers }, body: body === undefined ? undefined : JSON.stringify(body),
    })
    return { status: response.status, body: await response.json() }
  }
  // A browser connecting to a LAN hostname receives only the shared provider status, even over loopback.
  async function throughLan(method: string) {
    return await new Promise<{ status?: number; body: unknown }>((resolve, reject) => {
      const req = request(endpoint + '/api/ai/settings', { method, headers: { Host: 'classroom.test', 'Content-Type': 'application/json' } }, res => {
        let body = ''
        res.on('data', bytes => { body += bytes })
        res.on('end', () => resolve({ status: res.statusCode, body: JSON.parse(body) }))
      })
      req.once('error', reject)
      req.end(method === 'PUT' ? '{}' : undefined)
    })
  }
  assert.deepEqual((await call('status', 'GET')).body, { available: false })
  const settings = { baseUrl: api, model: 'lab', apiKey: key }
  assert.equal((await call('settings', 'PUT', settings, { Origin: 'https://other.example' })).status, 403)
  assert.deepEqual(await throughLan('PUT'), { status: 403, body: { error: 'host-only' } })
  assert.deepEqual(await call('settings/test', 'POST', settings), { status: 200, body: { ok: true } })
  assert.equal(await readFile(file, 'utf8'), original)
  assert.deepEqual((await call('status', 'GET')).body, { available: false })
  assert.deepEqual(await call('settings', 'PUT', settings), {
    status: 200, body: { canManage: true, available: true, hasKey: true, baseUrl: api, model: 'lab' },
  })
  assert.deepEqual(await throughLan('GET'), { status: 200, body: { available: true, canManage: false } })
  assert.equal((await call('settings', 'PUT', { baseUrl: api, model: 'class-2', apiKey: '' })).status, 200)
  assert.equal((await call('settings/test', 'POST', { baseUrl: api + '/elsewhere', model: 'lab' })).status, 400)
  assert.equal((await call('settings', 'PUT', { ...settings, baseUrl: 'http://outside.example' })).status, 400)
  assert.equal((await call('settings', 'PUT', { ...settings, model: 'lab\nEXTRA=value' })).status, 400)
  assert.equal(calls.length, 1)
  const saved = await readFile(file, 'utf8')
  assert.ok(saved.startsWith(original.slice(0, original.lastIndexOf('AI_API_MODEL=old'))))
  const env = parseEnv(saved)
  assert.equal(env.AI_API_KEY, key)
  assert.equal(env.AI_API_MODEL, 'class-2')
  assert.equal(env.AI_API_BASE_URL, api)

  const drafts: Level[] = []
  for (const name of examples) {
    const level: Level = JSON.parse(await readFile(join(project, 'levels', name + '.json'), 'utf8'))
    drafts.push(level)
    const copy = { ...level, id: 'work-' + drafts.length }
    assert.deepEqual(await call('levels/validate', 'POST', { level: copy }), {
      status: 200, body: { level: copy, duplicateMap: { id: level.id, title: level.title } },
    })
  }
  const warehouse = drafts[0]
  assert.ok(warehouse.kind === 'grid')
  const opened = { ...warehouse, id: 'work-open-wall', tiles: ['#.###', ...warehouse.tiles.slice(1)] }
  const near = await call('levels/validate', 'POST', { level: opened })
  assert.equal(near.status, 200)
  assert.equal(near.body.duplicateMap, undefined)
  assert.equal(near.body.similarMap.id, warehouse.id)
  assert.equal(near.body.similarMap.kind, 'wall')
  assert.equal(near.body.similarMap.changed.length, 1)
  const alcove = JSON.parse(await readFile(join(project, 'levels/2173-sokoban-service-alcove.json'), 'utf8'))
  const greyRequest = { kind: 'warehouse', difficulty: 'starter', prompt: '让一只灰箱挡住通道，推开才能交货。', base: warehouse }
  result = { level: alcove }
  const generated = await call('levels/generate', 'POST', greyRequest)
  assert.equal(generated.status, 200)
  assert.deepEqual(generated.body.level.warehouse, alcove.warehouse)
  assert.equal(generated.body.duplicateMap.id, alcove.id)
  assert.match(calls.at(-1)!.messages[0].content, /"type":"blocker"/)
  // A model can return a valid layout with a route that stops after moving only the blocker.
  result = { level: { ...alcove, solutionCards: alcove.solutionCards.slice(0, 2) } }
  assert.equal((await call('levels/generate', 'POST', greyRequest)).status, 422)
  const runner = drafts.at(-1)!
  assert.ok(runner.kind === 'runner')
  const changed = { ...runner, title: { zh: '回声赛道', en: 'Echo relay' } }
  result = { level: { ...changed, id: 'changed-by-model' } }
  const spec = { kind: 'runner', difficulty: runner.difficulty, prompt: 'Name the track Echo relay', base: runner }
  assert.deepEqual(await call('levels/generate', 'POST', spec), {
    status: 200, body: { level: changed, duplicateMap: { id: runner.id, title: runner.title } },
  })
  assert.equal(calls.at(-1)?.auth, 'Bearer ' + key)
  assert.equal(calls.at(-1)?.model, 'class-2')
  assert.deepEqual(JSON.parse(calls.at(-1)!.messages[1].content), { request: spec.prompt, base: runner })
  const invalid = { ...runner, solutionCode: 'def decide(state):\n    return "run"' }
  result = { level: invalid }
  const failed = await call('levels/generate', 'POST', { ...spec, base: changed })
  assert.equal(failed.status, 422)
  assert.equal(failed.body.error, 'invalid-level')
  for (const track of runner.tracks) {
    const issue = (failed.body.issues as Issue[]).find(issue => issue.path === '/solutionCode' && issue.message.includes(track.id))
    assert.ok(issue)
    assert.match(configMessage('zh', issue), /第 \d+ 拍/)
    assert.match(configMessage('en', issue), /tick \d+/)
  }
  result = { level: drafts[0] }
  assert.equal((await call('levels/generate', 'POST', spec)).status, 422)
})
