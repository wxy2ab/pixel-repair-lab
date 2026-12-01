import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'

const exe = resolve(process.argv[2])
const base = resolve(tmpdir())
const data = await mkdtemp(join(base, 'PixelRepairLab-smoke-'))
if (dirname(data) !== base) throw new Error('Unexpected smoke test directory')

// Exercise the compiled launcher and its own Node process. Smoke mode suppresses the
// external browser, isolates all writes, and uses stdin so the test can close the window.
async function withLauncher(test) {
  const child = spawn(exe, ['--smoke-test'], {
    env: { ...process.env, PIXEL_REPAIR_SMOKE_DIR: data }, stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true,
  })
  let log = ''
  let exited = false
  let url
  child.stdout.on('data', chunk => {
    log += chunk
    url = /^(http:\/\/127\.0\.0\.1:\d+)\r?$/m.exec(log)?.[1]
  })
  child.stderr.on('data', chunk => { log += chunk })
  child.stdin.on('error', () => {})
  const done = new Promise((accept, reject) => {
    child.once('close', (code, signal) => { exited = true; accept({ code, signal }) })
    child.once('error', reject)
  })
  const startup = Date.now() + 35000
  try {
    while (!url && !exited && Date.now() < startup) await delay(75)
    if (!url) throw new Error('Launcher did not report a ready game: ' + log)
    await test(url)
  } finally {
    child.stdin.end('\n')
    const timeout = setTimeout(() => child.kill(), 5000)
    try {
      const { code, signal } = await done
      if (code !== 0) throw new Error(`Launcher exited with ${signal ?? code}: ${log}`)
    } finally { clearTimeout(timeout) }
  }
  await assert.rejects(fetch(url, { signal: AbortSignal.timeout(1500) }), 'Closing the launcher should stop the local server')
}

async function json(url, path, body, headers = {}) {
  const response = await fetch(url + path, { method: body ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json', ...headers }, body: body && JSON.stringify(body), signal: AbortSignal.timeout(60000) })
  assert.ok(response.ok, `${path} ${body?.recipe ?? ''} returned ${response.status}`)
  return { data: await response.json(), cookie: response.headers.getSetCookie()[0]?.split(';')[0] }
}

try {
  let cookie
  await withLauncher(async url => {
    assert.match(await (await fetch(url)).text(), /id="root"/)
    const { data: catalog } = await json(url, '/api/levels/home', { details: [], index: false })
    assert.ok(catalog.levels.length && catalog.challengeCount > 0)
    assert.deepEqual(catalog.issues, [])
    const { data: ai } = await json(url, '/api/ai/status')
    assert.equal(ai.available, false)
    const { data: status } = await json(url, '/api/labs/status')
    const recipes = {
      numpy: { minimumCharge: 60 }, pandas: { groupBy: 'zone' }, analysis: { days: 3 },
      sql: { minimum: 4, zone: 'all' }, opencv: { threshold: 115 }, yolox: { confidence: 50 },
    }
    for (const [recipe, parameters] of Object.entries(recipes)) {
      assert.equal(status.recipes[recipe], true, recipe)
      const { data: { result } } = await json(url, '/api/labs/run', { recipe, parameters })
      assert.equal(result.recipe, recipe)
      if (recipe === 'yolox') assert.ok(result.detections.some(detection => detection.label === 'dog'))
    }
    const registered = await json(url, '/api/account/register', { username: 'AppSmoke', password: 'offline-check' })
    cookie = registered.cookie
    assert.ok(cookie)
    console.log(`Launcher OK: ${catalog.challengeCount} challenges, six offline lab runs and YOLOX detection.`)
  })
  await withLauncher(async url => {
    const { data: session } = await json(url, '/api/account/session', undefined, { cookie })
    assert.equal(session.user, 'AppSmoke')
    console.log('Local account survived a complete app restart.')
  })
} finally {
  await rm(data, { force: true, recursive: true, maxRetries: 3 })
}
