// node scripts/test-firefly-glen-vfx.mjs [--baseline] [watch rainbow low pond spells]
// Watch starts from the title. The rainbow save stops just before the two miracles.
import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { chromium } from '@playwright/test'
import 'tsx/esm'

const { pack, preferences, unpack } = await import('../games/firefly-glen/archiveFormat.ts')
const { observeStory, startStory } = await import('../games/firefly-glen/story.ts')
const { events } = await import('../games/firefly-glen/stamps.ts')
const { act, DAY, step, createGlen, FEATURES } = await import('../src/web/minigames/firefly-glen/glen.ts')
const { CHAPTERS } = await import('../src/web/minigames/firefly-glen/chapters.ts')
const file = new URL('../release/firefly-glen/index.html', import.meta.url)
const dir = fileURLToPath(new URL('../test-results-glen-eteru/', import.meta.url))
const args = process.argv.slice(2), out = args.includes('--baseline') ? join(dir, 'baseline') : dir
const selected = args.filter(a => a !== '--baseline')
const scenes = ['watch', 'rainbow', 'low', 'pond', 'spells']
const runs = selected.length ? selected : args.includes('--baseline') ? ['rainbow'] : scenes
for (const name of runs) assert.ok(scenes.includes(name), 'Unknown scene ' + name)
await mkdir(out, { recursive: true })
const html = await readFile(file, 'utf8')
assert.doesNotMatch(html, /<script[^>]+src=|<link[^>]+rel="stylesheet"/i)
if (!args.includes('--baseline')) assert.match(html, /Author: SunneV/)
const windows = process.platform === 'win32'
const browser = await chromium.launch({
  channel: process.env.PLAYWRIGHT_CHANNEL || (windows ? 'msedge' : undefined),
  args: ['--enable-gpu', ...(windows ? ['--use-angle=d3d11'] : [])],
})

const button = (p, name) => p.getByRole('button', { name, exact: true }).first()
const ready = p => p.locator('.firefly-glen[data-ready=true][data-phase=play]').waitFor()
const report = []

function beforeRainbow() {
  const g = startStory(1)
  g.corners = {}
  for (let i = 0; i < DAY * 3; i++) {
    step(g)
    const w = g.wishes.find(q => q.open)
    // Grant the first kite wish and let the residents play until the third morning.
    if (w?.def === 'kite' && !g.tally.grant) {
      assert.ok(act(g, { type: 'cast', kind: w.needs[0], x: w.x, z: w.z, who: w.who }))
    }
    if (g.events.length) {
      observeStory(g, g.events)
      events(g, g.events.splice(0))
    }
    if (w?.def === 'rainbow') return g
  }
  throw Error('The rainbow wish did not open')
}

async function openSlot(p, g) {
  const data = pack({ mode: g.chapter ? 'story' : 'endless', name: g.chapter ? '雨后的云' : '夏夜', g, album: [], views: [], kept: preferences({ finish: 'high' }) })
  unpack(data)
  await button(p, '读取存档').click()
  await p.locator('input[type=file]').setInputFiles({ name: 'valley.json', mimeType: 'application/json', buffer: Buffer.from(data) })
  await button(p, '确认导入新档').click()
  await button(p, '读取').click()
  await ready(p)
}

async function graphics(p) {
  const device = await p.locator('.fg-canvas').evaluate(c => {
    const gl = c.getContext('webgl2')
    if (!gl || gl.isContextLost()) throw Error('WebGL 2 unavailable')
    const ext = gl.getExtension('WEBGL_debug_renderer_info')
    return {
      renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
      size: [c.width, c.height], error: gl.getError(), online: navigator.onLine,
    }
  })
  assert.equal(device.error, 0, 'WebGL error ' + device.error)
  assert.equal(device.online, false, 'Browser must stay offline')
  return device
}

// Mark the input once Playwright has located the button and scrolled it into view.
// All photos share that origin even if the first JPEG takes several frames to encode.
async function trigger(p, action, record) {
  await p.evaluate(() => {
    window.addEventListener('click', () => performance.mark('vfx-input'), { capture: true, once: true })
  })
  await action.click()
  const rainbow = record.scene === 'rainbow'
  if (rainbow) {
    // The rainbow wish is over the square. Return to the valley to see the western river bend.
    await p.getByTestId('firefly-glen').focus()
    await p.keyboard.press('h')
  } else {
    const hidden = p.locator('.wind-watch[data-clear=true]')
    if (!(await hidden.count())) await button(p, '隐藏界面').click()
    await hidden.waitFor({ state: 'attached' })
  }
  const times = record.scene === 'pond' ? [1250, 2600, 5400, 8200, 12400] : [3540, 6120, 7400, 8350, 11200]
  if (rainbow) times.unshift(900, 1600, 2300)
  for (const delay of times) {
    await p.waitForFunction(t => performance.now() - performance.getEntriesByName('vfx-input')[0].startTime >= t, delay)
    const started = await p.evaluate(() => Math.round(performance.now() - performance.getEntriesByName('vfx-input')[0].startTime))
    const filename = record.scene + '-' + delay + '.jpg'
    const data = await p.screenshot({ type: 'jpeg', quality: 95, path: join(out, filename) })
    assert.ok(data.length > 15000, 'Unexpectedly small screenshot ' + filename)
    record.frames.push({ filename, requestedMs: delay, startedMs: started })
    console.log(filename, started + 'ms')
  }
}

async function castSpells(p, record) {
  const game = p.getByTestId('firefly-glen')
  await game.focus()
  await p.keyboard.press('h')
  await p.waitForTimeout(850)
  for (let i = 0; i < 9; i++) await p.keyboard.press('=')
  await p.waitForTimeout(900)
  for (const kind of ['lamp', 'breeze', 'bloom']) {
    await p.locator('.fg-miracles button[data-kind=' + kind + ']').click()
    await p.locator('.firefly-glen[data-aim=' + kind + ']').waitFor()
    if (kind === 'breeze') {
      await p.mouse.move(385, 505)
      await p.mouse.down()
      await p.mouse.move(965, 446, {steps: 14})
      await p.mouse.up()
    } else await p.mouse.click(683, 520)
    await p.locator('.firefly-glen[data-aim]').waitFor({state:'detached'})
    await p.waitForTimeout(880)
    const filename = 'spells-' + kind + '.jpg'
    await p.screenshot({type:'jpeg', quality:95, path:join(out, filename)})
    record.frames.push({filename})
    console.log(filename)
    await p.waitForTimeout(2400)
  }
}

async function run(scene) {
  const low = scene === 'low', finish = low ? 'low' : 'high'
  const record = { scene, finish, reducedMotion: low, frames: [], errors: [] }
  report.push(record)
  const p = await browser.newPage({
    offline: true, locale: 'zh-CN', viewport: { width: 1366, height: 850 },
    reducedMotion: low ? 'reduce' : 'no-preference',
  })
  p.setDefaultTimeout(120000)
  p.on('request', req => { if (/^(https?|wss?):/i.test(req.url())) record.errors.push(req.url()) })
  p.on('websocket', socket => record.errors.push(socket.url()))
  p.on('pageerror', e => record.errors.push(e.message))
  p.on('console', msg => {
    if (msg.type() === 'error' || /shader error|webgl.*(invalid|error|failed)|GL_INVALID/i.test(msg.text())) record.errors.push(msg.text())
  })
  try {
    console.log('Running', scene, finish)
    await p.goto(file.href)
    await p.locator('.wind-valley[data-ready=true]').waitFor()
    await button(p, '设置').click()
    await p.locator('.wind-settings select').filter({ hasText: '精致' }).selectOption(finish)
    await p.getByLabel('减少动态效果').setChecked(low)
    await button(p, '好了').click()
    await p.locator('.wind-valley[data-ready=true]').waitFor()
    const g = scene === 'rainbow' ? beforeRainbow() : ['pond','spells'].includes(scene) ? createGlen({
      ...CHAPTERS[scene === 'pond' ? 49 : 22].setup, chapter: 0, season: scene === 'pond' ? 1 : 0,
      day: 2, hour: scene === 'pond' ? 20.8 : 15,
      goals: [], extra: [], allow: undefined, plan: [], can: FEATURES,
    }) : null
    if (!g) {
      await button(p, '从第一阵风开始').click()
      await ready(p)
    } else await openSlot(p, g)
    record.before = await graphics(p)
    console.log(record.before)
    if (scene === 'spells') await castSpells(p, record)
    else if (scene !== 'rainbow') {
      const game = p.getByTestId('firefly-glen')
      await game.focus()
      await p.keyboard.press('v')
      await p.locator('.firefly-glen[data-watch=true]').waitFor()
      const heart = button(p, scene === 'pond' ? '夏日荷塘' : '潮汐之心')
      await heart.waitFor()
      await p.waitForTimeout(1200)
      await trigger(p, heart, record)
      if (await p.locator('.wind-watch[data-clear=true]').count()) await p.keyboard.press('Escape')
      await button(p, '隐藏界面').waitFor()
      await heart.click()
      await p.waitForTimeout(950)
      assert.equal(await game.getAttribute('data-watch'), 'true')
      record.repeat = true
    } else {
      const skip = p.locator('.wind-skip')
      if (await skip.isVisible()) await skip.click()
      const wish = g.wishes.find(w => w.open && w.def === 'rainbow')
      const bubble = p.locator('.fg-wish[data-id="' + wish.id + '"]')
      await bubble.click()
      const card = p.locator('.fg-card[data-kind=wish]')
      await card.getByText('听说雨碰上太阳，就会有彩虹。').waitFor()
      const rain = card.locator('.fg-send[data-kind=rain]')
      const sun = card.locator('.fg-send[data-kind=sun]')
      await p.waitForTimeout(1600)
      await rain.click()
      await card.locator('.fg-send[data-kind=rain]:disabled').waitFor()
      await p.waitForTimeout(850)
      await trigger(p, sun, record)
      await bubble.waitFor({ state: 'hidden' })
    }
    record.after = await graphics(p)
    assert.deepEqual(record.errors, [])
  } catch (error) {
    console.error(record.errors, (await p.locator('body').innerText().catch(() => '')).slice(-540))
    await p.screenshot({ path: join(out, scene + '-error.jpg'), quality: 90 }).catch(() => {})
    throw error
  } finally {
    await p.close()
  }
}

try {
  for (const scene of runs) await run(scene)
} finally {
  await browser.close()
  await writeFile(join(out, 'report.json'), JSON.stringify(report, null, 2))
}
