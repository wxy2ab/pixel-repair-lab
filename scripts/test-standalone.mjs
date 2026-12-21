import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium } from '@playwright/test'
import { preview } from 'vite'
import { defaultRequest } from '../src/labs/contracts.ts'

// Serve only the APK's static assets. No game server, developer .env or lab interpreter.
const server = await preview({ configFile: false, build: { outDir: 'dist-standalone' },
  preview: { host: '127.0.0.1', port: 0 }, logLevel: 'error' })
let browser
try {
  const url = server.resolvedUrls.local[0]
  const external = []
  browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
    args: ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'] })
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true })
  await context.route('**/*', route => {
    const requested = new URL(route.request().url())
    if (requested.origin === new URL(url).origin && !requested.pathname.startsWith('/api/')) return route.continue()
    external.push(requested.href)
    return route.abort()
  })
  const page = await context.newPage()
  page.on('console', msg => { if (msg.type() === 'error') console.error(msg.text()) })
  await page.addInitScript(() => localStorage.setItem('pixel-repair-lab:board-view', '2d'))
  await page.goto(url + '#minigames')
  await page.getByRole('link', { name: '雾河战记', exact: true }).tap()
  const mistvale = page.frameLocator('.mistvale-game')
  await mistvale.locator('#mission').getByText('晨雾渡口').waitFor()
  // The first crossing has a single layer, so there is nothing to switch. The last chapter also goes underground.
  assert.equal(await mistvale.locator('#layers').isHidden(), true)
  await page.locator('.mini-stage-picker summary').tap()
  await page.getByRole('link', { name: '黑日之心', exact: true }).tap()
  await mistvale.locator('#mission').getByText('黑日之心').waitFor()
  await mistvale.locator('[data-do="layer:1"]').tap()
  await mistvale.locator('[data-do="layer:1"][aria-pressed="true"]').waitFor()
  await page.getByRole('link', { name: '自由模式', exact: true }).tap()
  await mistvale.locator('[data-do="author"]').tap()
  await mistvale.locator('[data-write="map"]').tap()
  await mistvale.locator('[data-write="play"]').waitFor()
  await page.goto(url + '#challenge-zone')
  await page.locator('[data-challenge-route="warehouse"]').tap()
  await page.locator('[data-route-step="challenge-sokoban-first-nut-crate"] .challenge-route-step-open').tap()
  await page.locator('[data-push-direction="right"]').tap()
  await page.getByTestId('warehouse-receipt').waitFor()
  await page.reload()
  assert.match(await page.evaluate(() => localStorage.getItem('pixel-repair-lab:completed')), /challenge-sokoban-first-nut-crate/)
  const warehouse = JSON.parse(await readFile(new URL('../levels/2161-sokoban-first-nut-crate.json', import.meta.url), 'utf8'))
  const validateWarehouse = level => page.evaluate(async draft => {
    const response = await fetch('/api/ai/levels/validate', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ level: draft })
    })
    if (!response.ok) throw new Error('Offline map validation failed: ' + response.status)
    return response.json()
  }, level)
  const copy = { ...warehouse, id: 'work-offline-map-copy' }
  assert.deepEqual((await validateWarehouse(copy)).duplicateMap, { id: warehouse.id, title: warehouse.title })
  const { similarMap } = await validateWarehouse({ ...copy, tiles: ['#.###', ...copy.tiles.slice(1)] })
  assert.equal(similarMap.id, warehouse.id)
  assert.equal(similarMap.changed.length, 1)
  await page.goto(url)
  await page.getByRole('button', { name: '关卡预览', exact: true }).tap()
  await page.getByRole('button', { name: '创作关卡', exact: true }).tap()
  await page.getByRole('button', { name: '手绘地图', exact: true }).tap()
  await page.getByTestId('warehouse-verify').tap()
  await page.locator('[data-testid="warehouse-editor-status"][data-result="solved"]').waitFor()
  assert.equal(await page.getByRole('button', { name: '导出 JSON', exact: true }).isEnabled(), true)
  await page.getByRole('button', { name: /^(保存作品|保留并保存)$/ }).tap()
  await page.getByRole('button', { name: '已保存', exact: true }).waitFor()
  const track = JSON.parse(await readFile(new URL('../levels/7901-runner-rooftop-delivery.json', import.meta.url), 'utf8'))
  await page.goto(url + '#challenge-zone')
  await page.locator('[data-challenge-route="runner"]').tap()
  await page.locator(`[data-route-step="${track.id}"] .challenge-route-step-open`).tap()
  await page.getByTestId('runner-python').tap()
  await page.getByTestId('runner-code').fill(track.solutionCode)
  await page.getByTestId('runner-start').tap()
  await page.getByTestId('runner-result').waitFor({ timeout: 60_000 })
  assert.equal(await page.getByTestId('runner-game').getAttribute('data-hits'), '0')
  async function run(path, body) {
    return page.evaluate(async ({ path, body }) => {
      const response = await fetch('/api/labs/' + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      const data = await response.json()
      if (!response.ok) throw new Error(path + ' ' + response.status + ' ' + JSON.stringify(data))
      return data.result
    }, { path, body })
  }
  for (const recipe of ['numpy', 'pandas', 'analysis', 'sql', 'opencv', 'yolox']) {
    const result = await run('run', defaultRequest(recipe))
    assert.equal(result.recipe, recipe)
    if (recipe === 'sql') {
      assert.equal(result.comparisonMatches, true)
      assert.ok(result.rows.length)
      assert.deepEqual(result.rows, result.duckRows)
    }
    if (recipe === 'sql') {
      assert.match(result.engine, /SQLite.*DuckDB/)
      assert.deepEqual(result.duckRows, result.rows)
      assert.equal(result.comparisonMatches, true)
      const empty = await run('run', { recipe, parameters: { minimum: 10, zone: 'hangar' } })
      assert.deepEqual(empty.duckRows, [])
      assert.equal(empty.comparisonMatches, true)
    }
    if (recipe === 'yolox') assert.ok(result.detections.some(item => item.label === 'dog'))
    console.log(recipe, result.engine)
  }
  const data = await run('data', { steps: [{ operation: 'summary', input: 'clean', params: { statistic: 'mean', zone: 'all' } }] })
  assert.ok(Number.isFinite(data.steps[0].output.rows[0][1]))
  const vision = await run('vision', { mode: 'project', image: 'pair', action: 'run',
    params: { maxSide: 480, tone: 'original', confidence: 50 } })
  assert.deepEqual(vision.frames.map(frame => frame.detections[0].label), ['dog', 'person'])
  assert.deepEqual(external, [])
  console.log('Offline app passed: touch victory, saved progress, Python Runner victory, six labs and the two-photo vision project.')
} finally {
  await browser?.close()
  await server.close()
}
