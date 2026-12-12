// Run all battles, or pass stage numbers to replay a subset (e.g. 1 8 50).
// --ai always uses the in-game commander. --deck=quake,rocket,eagle,spire also selects a loadout.
// This uses the shipping classic scripts directly, without a server or a test API.
import { readFile, readdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { chromium } from '@playwright/test'

const stages = new URL('../levels/minigames/cinderwatch/', import.meta.url)
const args = process.argv.slice(2)
const deck = args.find(arg => arg.startsWith('--deck='))?.slice(7).split(',')
const aiOnly = !!deck || args.includes('--ai')
const selected = new Set(args.filter(arg => arg !== '--ai' && !arg.startsWith('--deck=')).map(Number))
const files = (await readdir(stages)).filter(name => name.endsWith('.json')).sort()
const archers = new Set([28, 37, 47, 50])
const mixed = new Set([8, 9, 11, 12, 13, 14, 16, 18, 29, 40, 42, 45, 46, 48, 49])

// Play legal build and upgrade actions. The remaining maps use the built-in commander.
function play(plan) {
  document.querySelector(plan ? '#primary' : '#secondary').click()
  const pads = [...G.B.pads].sort((a, b) => padCoverage(b, 7.4) - padCoverage(a, 7.4))
  const orders = []
  for (let group = 0; group < pads.length; group += 3) {
    for (let tier = 0; tier < 3; tier++) {
      for (let i = group; i < Math.min(pads.length, group + 3); i++) {
        const kind = plan === 'mixed' && (i === 2 || i === 10) ? 'spire'
          : plan === 'mixed' && i === 6 ? 'bombard' : 'archer'
        orders.push({ pad: pads[i], kind, tier })
      }
    }
    // Once a cluster covers the road, develop one tower through both
    // evolutions. Mix reach on bends and power on the other sites.
    for (let tier = 3; tier <= 7; tier++) {
      orders.push({ pad: pads[group], kind: 'archer', tier, branch: tier === 4 ? (group === 3 ? 'range' : 'power') : undefined })
    }
  }
  // Keep combat, gold, regeneration and construction timing intact. Only skip GPU presentation.
  for (let tick = 0; tick < 12500 && G.phase === 'play'; tick++) {
    if (plan && tick % 8 === 0) {
      const marked = G.towers.find(t => Siege.service(t)?.kind === 'ward')
      if (marked) Siege.repair(marked, true)
      else if (orders.length) {
        const { pad, kind, tier, branch } = orders[0]
        if (!pad.tower) buildTower(pad, kind, true)
        else if (pad.tower.lvl < tier) upgradeTower(pad.tower, true, pad.tower.lvl === 3 ? branch || 'power' : undefined)
        if (pad.tower?.lvl >= tier) orders.shift()
      }
    }
    step(.05)
  }
  watchStation.finish()
  return { phase: stationGame.phase(), wave: G.k, boss: G.bossDown, lives: G.lives }
}

const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage({ viewport: { width: 500, height: 370 } })
  if (deck) await page.addInitScript(kinds => {
    localStorage.setItem('pixel-repair-lab:cinderwatch:loadout', JSON.stringify(kinds))
  }, deck)
  for (const file of files) {
    const { scenario, seed } = JSON.parse(await readFile(new URL(file, stages), 'utf8'))
    if (selected.size && !selected.has(scenario)) continue
    const url = new URL('../public/minigames/cinderwatch/index.html', import.meta.url)
    url.search = new URLSearchParams({ lang: 'zh', level: String(scenario), seed: String(seed) })
    await page.goto(url.href)
    if (deck) assert.deepEqual(await page.evaluate('TOWER_KINDS'), deck, 'Invalid deck')
    const plan = aiOnly ? null : archers.has(scenario) ? 'archers' : mixed.has(scenario) ? 'mixed' : null
    const result = await page.evaluate(play, plan)
    console.log(file, plan || 'AI', result)
    assert.ok(result.wave === 5 && result.boss && result.lives > 0 && result.phase === 'won', file)
  }
  for (const number of selected) assert.ok(files.includes(String(number).padStart(2, '0') + '.json'), 'Unknown stage ' + number)
} finally {
  await browser.close()
}
