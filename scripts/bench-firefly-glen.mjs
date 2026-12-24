// Run with node --import tsx scripts/bench-firefly-glen.mjs [seed assistedYears unattendedYears]
// The ordinary endless setup, with no injected resources, residents, unlocks, photos, or festival flags.
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { freeSetup } from '../src/web/minigames/firefly-glen/chapters.ts'
import { createGlen, step, YEAR, DAY, homesIn, prosperity, warmth } from '../src/web/minigames/firefly-glen/glen.ts'
import { help } from '../src/web/minigames/firefly-glen/helper.ts'
import { adoptStory, observeStory } from '../games/firefly-glen/story.ts'
import { events, notebook } from '../games/firefly-glen/stamps.ts'
import { pack, preferences, unpack } from '../games/firefly-glen/archiveFormat.ts'

function play(seed, assistedYears, unattendedYears) {
  const started = performance.now(), lastWish = new Map()
  let g = adoptStory(createGlen(freeSetup(seed)))
  g.corners = {}
  notebook(g)
  const advance = assist => {
    step(g)
    if (assist && g.t % 30 === 0) help(g)
    if (!g.events.length) return
    const batch = g.events.splice(0), before = g.rng
    observeStory(g, batch)
    events(g, batch)
    assert.equal(g.rng, before, 'remembering used simulation RNG')
    return batch
  }
  function writeAndResume() {
    const before = JSON.stringify(g)
    const payload = pack({ g, mode: 'endless', album: [], views: [], name: '', kept: preferences() })
    g = unpack(payload).g
    assert.deepEqual(g, JSON.parse(before), 'transfer changed a living town')
    return { characters: before.length, exportBytes: Buffer.byteLength(payload) }
  }
  for (let year = 1; year <= assistedYears + unattendedYears; year++) {
    const assist = year <= assistedYears
    const kinds = new Set()
    let wishes = 0, repeats = 0, samples = 0, low = g.food
    for (let i = 0; i < YEAR; i++) {
      const batch = advance(assist)
      for (const event of batch ?? []) {
        if (event.type !== 'wish') continue
        const key = g.wishes.find(w => w.id === event.id)?.def
        if (!key) continue // Count everyday requests, not the steps of a resident's dream or promise.
        wishes++
        kinds.add(key)
        if (g.t - (lastWish.get(key) ?? -Infinity) < 3 * DAY) repeats++
        lastWish.set(key, g.t)
      }
      if (g.t % 60) continue
      low = Math.min(g.food, low)
      for (const f of g.folk) if (f.way.length) {
        samples++
        assert.ok(!(f.way.length % 3) && f.way.every(Number.isFinite) && Number.isFinite(f.x + f.z), 'invalid path')
      }
    }
    const stamps = Object.keys(notebook(g).stamps).length
    const sizes = writeAndResume()
    console.log(JSON.stringify({
      seed, year, assist, stage: g.stage, residents: g.folk.length, homes: homesIn(g).length, built: g.built.length,
      food: Math.round(g.food), hourlyLow: Math.round(low), warmth: Math.round(warmth(g)), prosperity: prosperity(g),
      hourlyPathSamples: samples, wishes, distinct: kinds.size, repeatedWithinThreeDays: repeats, stamps, ...sizes,
      heapMiB: Math.round(process.memoryUsage().heapUsed / 1048576), elapsedMs: Math.round(performance.now() - started),
    }))
  }
  if (process.argv.includes('--snapshot')) {
    const directory = new URL('../test-results-glen-offline/',import.meta.url)
    mkdirSync(directory, {recursive:true})
    writeFileSync(new URL('grown-'+seed+'.json',directory),pack({g,mode:'endless',name:'',album:[],views:[],kept:preferences()}))
  }
  const end = g.t
  for (let i = 0; i < DAY; i++) advance(true)
  assert.equal(g.t, end + DAY)
  console.log(JSON.stringify({ seed, resumedDays: 1, residents: g.folk.length, food: Math.round(g.food), warmth: Math.round(warmth(g)), prosperity: prosperity(g), ...writeAndResume() }))
}
if (process.argv[2]) play(+process.argv[2], +(process.argv[3] ?? 7), +(process.argv[4] ?? 0))
else {
  play(8142, 12, 3)
  play(281, 7, 0)
}
