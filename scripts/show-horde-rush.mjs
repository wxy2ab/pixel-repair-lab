// node scripts/show-horde-rush.mjs [--low] [--calm] [--mask] [--clip]
// node scripts/show-horde-rush.mjs --stress=60 [--base=<git-commit>] [--low]
// The same stationary targets, upgrade table, game projectiles, Three.js view, WebGL shaders
// and impact clock as a battle. No menus or storage. --base uses the previous weapon renderer.
import { execFileSync } from 'node:child_process'
import { mkdir, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { build } from 'esbuild'
import { chromium } from '@playwright/test'

const arg = name => process.argv.find(x => x.startsWith('--' + name + '='))?.split('=')[1]
const low = process.argv.includes('--low'), calm = process.argv.includes('--calm'), mask = process.argv.includes('--mask')
const base = arg('base'), seconds = Number(arg('stress') || 0), clip = process.argv.includes('--clip')
const dir = resolve('test-results-horde-rush')
const name = [seconds ? 'stress' : 'volley', base ? 'before' : 'now', low ? 'low' : 'normal', calm && 'calm', mask && 'masked'].filter(Boolean).join('-')
await mkdir(dir, { recursive: true })
const game = 'src/web/minigames/horde-rush'
const bundle = await build({
  stdin: {
    resolveDir: resolve(game), contents: [
      "import { Battle, DT } from './engine'", "import { levelDef } from './levels'",
      "import { fireTowers, moveShots } from './combat'", "import { TOWERS, towerStats, TOWER_PLANS } from './tech'",
      "import { UNITS } from './units'", "import { View } from './render'", "import shapes from './sculpts.generated.json'",
      "window.tools = { Battle, DT, levelDef, fireTowers, moveShots, TOWERS, towerStats, TOWER_PLANS, UNITS, View, shapes }",
    ].join('\n'),
  }, bundle: true, format: 'iife', write: false,
  plugins: base ? [{ name: 'baseline', setup(build) {
    build.onLoad({ filter: /[\\/]horde-rush[\\/](blasts|works|vfx|fx|combat|tech)\.ts$/ }, args => ({
      loader: 'ts', contents: execFileSync('git', ['show', base + ':' + game + '/' + args.path.split(/[\\/]/).at(-1)], { encoding: 'utf8' }),
    }))
  } }] : [],
})
const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL, args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage({ viewport: {width: 960, height: 540}, reducedMotion: calm ? 'reduce' : 'no-preference' })
  page.on('console', m => { if (m.type() === 'error') console.error(m.text()) })
  await page.addScriptTag({content:bundle.outputFiles[0].text})
  const data = await page.evaluate(async ({ low, seconds, mask, clip }) => {
    const { Battle, DT, levelDef, fireTowers, moveShots, TOWERS, towerStats, TOWER_PLANS, UNITS, View, shapes } = window.tools
    let seed = 97
    Math.random = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296)
    const b = new Battle({...levelDef(1), gold: 1e9, open: TOWERS, chief: () => null})
    const canvas = document.createElement('canvas')
    document.body.appendChild(canvas)
    const view = new View(canvas, b, shapes, {grade: low ? 4 : 0})
    view.settled = true
    const W = seconds ? 960 : 336, H = seconds ? 540 : 203
    view.resize(W,H)
    const tower = b.build('arrow', 19.5, 42.5)
    tower.raise = 0; tower.turn = Math.PI / 2
    const c = b.crowd
    const count = seconds ? 1200 : 22, rows = seconds ? 48 : 6
    if (seconds) for (let i = 0; i < 21; i++) {
      const t = b.build(TOWERS[(i + 1) % 6], 19.5 - 4 * Math.floor(i / 7), 29.5 + 4 * (i % 7))
      if (!t) continue
      t.raise = 0; t.turn = Math.PI / 2; t.cool = i * .063
      for (let level = 2; level <= 5; level++) b.upgrade(t.id, 1 + Math.floor(i / 6) % 2)
    }
    for (let i = 0; i < count; i++) c.add(UNITS.grunt, 24.8 + Math.floor(i / rows) * .84, 42.5 + (i % rows - (rows - 1) / 2) * .96, -Math.PI / 2, -1, 1e7)
    c.hash()
    b.fx.length = 0
    view.jump(23.5, seconds ? 41.3 : 40.35, seconds ? 45 : 20)
    view.warm()
    const frame = dt => view.frame(dt, 1, 0, DT)
    frame(.016)
    if (seconds) {
      const gl = canvas.getContext('webgl2'), ext = gl.getExtension('WEBGL_debug_renderer_info')
      const device = ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)
      const times = [], tick = () => new Promise(r => requestAnimationFrame(r))
      let maxParticles = 0, maxSeen = 0, maxCalls = 0
      const paint = () => {
        for (const o of b.buildings) o.fired += DT
        moveShots(b, DT); fireTowers(b, DT); frame(DT)
        const s = view.stats
        maxParticles = Math.max(maxParticles, s.sprites); maxSeen = Math.max(maxSeen, s.seen); maxCalls = Math.max(maxCalls, s.calls)
      }
      for (let i = 0; i < 30; i++) { paint(); await tick() }
      const start = performance.now()
      let then = start
      do {
        paint(); await tick()
        const now = performance.now()
        times.push(now - then); then = now
      } while (then - start < seconds * 1000)
      times.sort((a,b) => a-b)
      const at = q => times[Math.ceil(times.length * q) - 1]
      const result = { device, seconds: (then-start)/1000, frames: times.length, p50: at(.5), p95: at(.95), p99: at(.99),
        grade: view.stats.grade, resolution: [canvas.width, canvas.height], maxParticles, maxSeen, maxCalls, units: c.n, towers:b.buildings.length }
      canvas.remove(); view.dispose()
      return result
    }
    const sheet = document.createElement('canvas'), ctx = sheet.getContext('2d')
    sheet.width = (W + 6) * 6 + 18; sheet.height = (H + 35) * 6 + 74
    ctx.fillStyle = '#111e30'; ctx.fillRect(0,0,sheet.width,sheet.height)
    ctx.fillStyle = '#ffe5aa'; ctx.font = 'bold 29px Microsoft YaHei,sans-serif'
    ctx.fillText('军团塔防    /    ' + (mask ? '攻击辨识测试' : '防御塔的六种形态') + '    ·    ' + (low ? '低画质' : '正常画质'), 18, 40)
    const clips = [], strip = document.createElement('canvas')
    strip.width = W * 3; strip.height = H * 2
    const stripCtx = strip.getContext('2d')
    for (let row = 0; row < 6; row++) for (let col = 0; col < 6; col++) {
      const kind = TOWERS[row], level = Math.min(5, col + 1), spec = Math.max(0, col - 3), plan = TOWER_PLANS[kind]
      Object.assign(tower, { kind, level, spec, id: tower.id + 1, fired: 9, cool: 0, tower: towerStats(kind, level, spec, [], {}), breath: undefined })
      b.fx.length = b.shots.length = b.pools.length = 0
      view.vfx.clear(); view.fx.clear(); view.blasts.pending.length = 0
      view.tremor = 0; view.works.group.visible = !mask
      fireTowers(b, DT)
      if (!b.fx.length) throw new Error('Did not fire: ' + kind)
      const mode = tower.tower.style
      const time = b.shots[0] ? b.shots[0].dur * .71 : mode === 'grape' ? .06 : mode === 'cone' ? .22 : mode === 'pulse' || mode === 'aura' ? .24 : .09
      const x = 12 + col * (W + 6), y = 58 + row * (H + 35)
      for (let j = 0; j < 4; j++) {
        tower.fired += time / 4
        moveShots(b, time / 4); frame(time / 4)
      }
      ctx.drawImage(canvas,x,y,W,H)
      ctx.fillStyle = '#dae9ff'; ctx.font = 'bold 18px Microsoft YaHei,sans-serif'
      ctx.fillText(mask ? String.fromCharCode(65 + row) + (col + 1) : (spec ? plan.callings[spec-1].name.zh : plan.name.zh + '    ' + level + ' 级'), x + 7, y + H + 22)
    }
    // A short sequence of actual rendered frames can be stepped through without video codecs.
    if (clip) {
      for (const col of [0,3,4,5]) {
        const frames = Array.from({ length: 24 }, () => {
          const f = document.createElement('canvas'); f.width = strip.width; f.height = strip.height
          return f
        })
        for (let i = 0; i < 6; i++) {
          const kind = TOWERS[i], level = Math.min(5, col + 1), spec = Math.max(0, col - 3)
          Object.assign(tower, {kind, level, spec, id: tower.id + 1, fired: 9, cool: 0, tower: towerStats(kind, level, spec, [], {}), breath: undefined})
          view.vfx.clear(); view.fx.clear(); view.blasts.pending.length = 0
          b.fx.length = b.shots.length = b.pools.length = 0
          for (const f of frames) {
            tower.fired += 1/20; moveShots(b,1/20); fireTowers(b,1/20); frame(1/20)
            f.getContext('2d').drawImage(canvas, i%3 * W, Math.floor(i/3) * H, W,H)
          }
        }
        for (const f of frames) {
          stripCtx.drawImage(f,0,0)
          clips.push(strip.toDataURL('image/webp',.83))
        }
      }
    }
    canvas.remove(); view.dispose()
    return {sheet:sheet.toDataURL(), clips}
  }, { low, seconds, mask, clip })
  if (seconds) {
    console.log(name, data)
    await writeFile(resolve(dir,name + '.json'), JSON.stringify(data,null,2))
  } else {
    const path = resolve(dir,name + '.png')
    await writeFile(path,Buffer.from(data.sheet.split(',')[1],'base64'))
    if (clip) await writeFile(resolve(dir,name + '.html'), '<!doctype html><meta charset=utf-8><title>军团塔防 · 试射</title><style>body{background:#111e30;color:#ffe5aa;text-align:center;font:20px sans-serif}img{width:min(94vw,1008px)}</style><h3>军团塔防 · 六塔试射</h3><p></p><img><script>const f='+JSON.stringify(data.clips)+';let i=0;setInterval(()=>{document.querySelector("p").textContent=["1 级","4 级","5 级 · 专精一","5 级 · 专精二"][Math.floor(i/24)];document.querySelector("img").src=f[i];i=(i+1)%f.length},90)</script>')
    console.log(path)
  }
} finally { await browser.close() }
