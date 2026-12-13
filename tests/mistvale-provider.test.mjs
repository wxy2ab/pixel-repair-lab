import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises'
import { createServer, request } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createAuthorServer, loadAuthorEnv } from '../games/mistvale/author-server.mjs'

const M = globalThis.MV
const design = { system: 'Return one object.', prompt: '设计三章跨越河流的远征。' }
const answer = '{"title":"夜渡","length":3}'
const complete = content => JSON.stringify({ choices: [{ message: { role: 'assistant', content } }] })
const post = (origin, body = design, headers = {}) => fetch(origin + '/api/author', {
  method: 'POST', headers: { origin, 'content-type': 'application/json', ...headers }, body: JSON.stringify(body),
})
const fails = (promise, code) => assert.rejects(promise, error =>
  error.code === code && error.message === code && !!M.authorErrors[code].en && !!M.authorErrors[code].zh)

async function listen(t, server) {
  assert.equal(server.listening, false)
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => new Promise(resolve => {
    server.close(resolve)
    server.closeAllConnections()
  }))
  return 'http://127.0.0.1:' + server.address().port
}

async function mockModel(t, handler) {
  const server = createServer(async (req, res) => {
    let raw = ''
    req.setEncoding('utf8')
    for await (const part of req) raw += part
    handler(req, res, JSON.parse(raw))
  })
  return (await listen(t, server)) + '/v1'
}

function browserLocation(t, href) {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'location')
  Object.defineProperty(globalThis, 'location', { value: { href }, configurable: true })
  t.after(() => {
    if (descriptor) Object.defineProperty(globalThis, 'location', descriptor)
    else delete globalThis.location
  })
}

test('configuration validates local and HTTPS endpoints without contacting a model', async t => {
  const trap = t.mock.method(globalThis, 'fetch', () => { throw new Error('unexpected request') })
  const model = 'demo', apiKey = randomUUID()
  assert.ok(M.authorConfigured({ model, baseUrl: 'http://127.0.0.1:11434/v1/' }))
  assert.ok(M.authorConfigured({ model, baseUrl: 'http://[::1]:8080/v1' }))
  assert.ok(M.authorConfigured({ model, baseUrl: 'https://example.invalid/v1', apiKey }))
  assert.ok(!M.authorConfigured({ model, baseUrl: 'https://example.invalid/v1' }))
  for (const baseUrl of [
    'http://example.invalid/v1', 'file:///mistvale', 'http://localhost.example.invalid/',
    'http://me@localhost/', 'http://localhost/v1?key=x', 'https://a.invalid/v1#x',
  ]) await fails(M.authorRequest({ ...design, baseUrl, apiKey, model }), 'config')
  await fails(M.authorRequest({ ...design, prompt: '  ' }), 'input')
  await fails(M.authorRequest({ ...design, system: '甲'.repeat(24000) }), 'large')
  browserLocation(t, 'file:///Mistvale.html')
  assert.equal(await M.authorStatus(), null)
  await fails(M.authorRequest({ ...design, server: true }), 'unavailable')
  globalThis.location.href = 'https://example.invalid/'
  assert.equal(await M.authorStatus(), null)
  assert.equal(trap.mock.callCount(), 0)
})

test('direct requests support keyless loopback, bearer auth, Unicode and text blocks', async t => {
  const apiKey = randomUUID(), calls = []
  const baseUrl = await mockModel(t, (req, res, input) => {
    calls.push({
      endpoint: req.url, body: input,
      authenticated: req.headers.authorization === 'Bearer ' + apiKey,
      anonymous: !req.headers.authorization,
    })
    const content = calls.length === 1 ? answer : [
      { type: 'text', text: '{"title":"' }, { type: 'text', text: '夜渡","length":3}' },
    ]
    const response = Buffer.from(complete(content))
    const cut = response.indexOf('夜') + 1
    res.write(response.subarray(0, cut))
    res.end(response.subarray(cut))
  })
  for (const opts of [{ baseUrl: baseUrl + '//' }, { baseUrl: baseUrl + '/chat/completions/', apiKey }]) {
    assert.equal(await M.authorRequest({ ...design, model: 'writer', ...opts }), answer)
  }
  assert.equal(calls.length, 2)
  assert.ok(calls[0].anonymous && calls[1].authenticated)
  for (const { endpoint, body } of calls) {
    assert.equal(endpoint, '/v1/chat/completions')
    assert.ok(!JSON.stringify(body).includes(apiKey))
    assert.deepEqual(body, { model: 'writer', stream: false, messages: [
      { role: 'system', content: design.system }, { role: 'user', content: design.prompt },
    ] })
  }
})

test('fixed errors cover rejection, truncation, size, redirects, cancellation and timeouts', async t => {
  const apiKey = randomUUID()
  let requests = 0
  const baseUrl = await mockModel(t, (req, res, { model }) => {
    requests++
    if (model === 'hang') return res.write('{"choices":')
    if (model === 'large') return res.end(complete('a'.repeat(2100000)))
    if (model === 'truncated') return res.end('{"choices":[{"finish_reason":"length"}]}')
    if (model === 'empty') return res.end(complete(' '))
    if (model === 'bad') return res.end('malformed')
    if (model === 'redirect') return res.writeHead(307, { location: '/forbidden' }).end()
    res.writeHead(Number(model)).end(apiKey)
  })
  const generate = (model, opts) => M.authorRequest({ ...design, baseUrl, apiKey, model, ...opts })
  for (const [model, code] of [
    ['401', 'auth'], ['403', 'auth'], ['429', 'rate'], ['404', 'endpoint'], ['503', 'upstream'],
    ['413', 'large'], ['504', 'timeout'], ['empty', 'response'], ['bad', 'response'],
    ['truncated', 'truncated'], ['large', 'large'],
  ]) await fails(generate(model), code)
  const before = requests
  await fails(generate('redirect'), 'network')
  assert.equal(requests, before + 1)
  await fails(generate('hang', { timeoutMs: 75 }), 'timeout')
  await fails(generate('hang', { signal: AbortSignal.abort() }), 'aborted')
  const controller = new AbortController()
  const run = generate('hang', { signal: controller.signal })
  controller.abort()
  await fails(run, 'aborted')
})

test('the browser bridge sends prompts only and retrieves only public status fields', async t => {
  const origin = 'http://127.0.0.1:8787'
  browserLocation(t, origin + '/index.html')
  const calls = []
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    calls.push({ url, options })
    if (options.method === 'GET') return Response.json({ service: 'mistvale-author', available: true, model: 'writer' })
    return Response.json({ content: answer })
  })
  assert.deepEqual(await M.authorStatus(), { model: 'writer', available: true })
  const apiKey = randomUUID()
  assert.equal(await M.authorRequest({ ...design, apiKey, model: 'other', baseUrl: 'invalid', server: true }), answer)
  assert.equal(calls[0].url, origin + '/api/author/status')
  assert.equal(calls[1].url, origin + '/api/author')
  assert.ok(!JSON.stringify(calls).includes(apiKey))
  assert.deepEqual(JSON.parse(calls[1].options.body), design)
  assert.equal(calls[1].options.credentials, 'omit')
  assert.equal(calls[1].options.redirect, 'error')
})

test('server restricts the game asset list and checks host, origin and forwarded headers', async t => {
  const origin = await listen(t, createAuthorServer({ env: {} }))
  const status = await fetch(origin + '/api/author/status')
  assert.deepEqual(await status.json(), { service: 'mistvale-author', available: false, model: '' })
  const index = await fetch(origin + '/')
  assert.match(index.headers.get('content-type'), /text\/html/)
  const page = await index.text()
  for (const [, path] of page.matchAll(/\b(?:src|href)="([^"]+)"/g)) {
    const response = await fetch(origin + '/' + path, { method: 'HEAD' })
    assert.ok(response.ok, path)
  }
  for (const path of ['/.env', '/author-server.mjs', '/package.json', '/README.md', '/art/PROMPTS.md', '/%2e%2e%2f.env']) {
    assert.equal((await fetch(origin + path)).status, 404)
  }
  const forbidden = await new Promise((resolve, reject) => {
    request(origin + '/api/author/status', { headers: { host: 'untrusted.invalid' } }, response => {
      response.resume()
      resolve(response.statusCode)
    }).on('error', reject).end()
  })
  assert.equal(forbidden, 403)
  assert.equal((await fetch(origin + '/api/author', { method: 'POST' })).status, 403)
  for (const headers of [
    { origin: 'null' }, { origin: 'https://example.invalid' }, { 'x-forwarded-for': '127.0.0.1' },
    { 'sec-fetch-site': 'cross-site' },
  ]) {
    const result = await post(origin, design, headers)
    assert.equal(result.status, 403)
    assert.equal(result.headers.get('access-control-allow-origin'), null)
  }
  assert.equal((await post(origin)).status, 503)
})

test('bridge keeps credentials on the server and refuses overrides and upstream error text', async t => {
  const secret = randomUUID()
  let count = 0, authenticated = false
  const base = await mockModel(t, (req, res, input) => {
    authenticated = req.headers.authorization === 'Bearer ' + secret && input.model === 'trusted'
    count++
    if (count === 1) return res.end(complete(answer))
    if (count === 2) return res.writeHead(401).end(secret)
    res.end(complete(secret))
  })
  const env = { AI_API_MODEL: 'trusted', AI_API_BASE_URL: base, AI_API_KEY: secret }
  const origin = await listen(t, createAuthorServer({ env }))
  const status = await (await fetch(origin + '/api/author/status')).text()
  assert.ok(!status.includes(secret) && !status.includes(base))
  assert.deepEqual(JSON.parse(status), { service: 'mistvale-author', available: true, model: 'trusted' })
  for (const extra of [{ apiKey: 'x' }, { model: 'y' }, { baseUrl: origin }, { signal: {} }]) {
    assert.equal((await post(origin, { ...design, ...extra })).status, 400)
  }
  assert.equal((await post(origin, design, { 'content-type': 'text/plain' })).status, 415)
  assert.equal((await post(origin, { ...design, prompt: 'x'.repeat(270000) })).status, 413)
  assert.equal(count, 0)
  assert.deepEqual(await (await post(origin)).json(), { content: answer })
  assert.ok(authenticated)
  for (const code of ['auth', 'response']) {
    const reply = await (await post(origin)).text()
    assert.ok(!reply.includes(secret))
    assert.deepEqual(JSON.parse(reply), { error: code })
  }
})

test('disconnecting a client interrupts its model request and frees the bridge', { timeout: 8000 }, async t => {
  const started = Promise.withResolvers(), closed = Promise.withResolvers()
  let calls = 0
  const base = await mockModel(t, (req, res) => {
    if (++calls > 1) return res.end(complete(answer))
    res.once('close', closed.resolve)
    res.write('{"choices":')
    started.resolve()
  })
  const env = { AI_API_BASE_URL: base, AI_API_MODEL: 'local' }
  const origin = await listen(t, createAuthorServer({ env }))
  const controller = new AbortController()
  const run = fetch(origin + '/api/author', {
    method: 'POST', headers: { origin, 'content-type': 'application/json' },
    signal: controller.signal, body: JSON.stringify(design),
  })
  await started.promise
  assert.equal((await post(origin)).status, 409)
  controller.abort()
  await assert.rejects(run, { name: 'AbortError' })
  await closed.promise
  assert.deepEqual(await (await post(origin)).json(), { content: answer })
})

test('CLI reads only the three provider fields with process and cwd taking precedence', async t => {
  const cwd = await mkdtemp(join(tmpdir(), 'mistvale-author-'))
  t.after(() => rm(cwd, { recursive: true, force: true }))
  const game = join(cwd, 'game')
  await mkdir(game)
  await writeFile(join(game, '.env'), 'AI_API_BASE_URL=http://localhost:11434/v1\nAI_API_MODEL=game\n')
  assert.equal(loadAuthorEnv(cwd, {}, game).AI_API_MODEL, 'game')
  await writeFile(join(cwd, '.env'), 'AI_API_MODEL="local model"\nOTHER=not-for-server\n')
  assert.deepEqual(loadAuthorEnv(cwd, {}, game), {
    AI_API_BASE_URL: 'http://localhost:11434/v1', AI_API_MODEL: 'local model',
  })
  assert.equal(loadAuthorEnv(cwd, { AI_API_MODEL: 'process' }, game).AI_API_MODEL, 'process')
})
