import { expect, test, type Page } from '@playwright/test'

test.use({ launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] },
  viewport: { width: 568, height: 280 }, hasTouch: true })
test.setTimeout(90_000)

async function open(page: Page) {
  await page.goto(new URL('../public/minigames/cinderwatch/index.html?lang=zh&level=36&seed=4', import.meta.url).href)
  await page.waitForFunction('window.stationGame?.phase() === "ready"')
}

test('tower menu handles a ward, either branch, speed and both evolutions on a short touch screen', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', e => errors.push(e.message))
  await open(page)
  await page.evaluate(`(() => {
    stationGame.start()
    stationGame.pause()
    UI.touch = true
    G.gold = 6000
    const t = buildTower(G.B.pads[3], 'archer', true)
    t.finish()
    for (let i = 0; i < 3; i++) { upgradeTower(t, true); t.finish() }
    t.siege = { threat: 'destroy', left: 5, source: { vis: true, hp: 100 } }
    UI.menu = { tower: t, pad: t.pad, t: 1, focus: 0 }
  })()`)
  const tap = async (id: string) => {
    await page.waitForFunction(`UI.btns.some(b => b.id === '${id}')`)
    const position = await page.evaluate<{ x: number; y: number }>(`(() => {
      const b = UI.btns.find(b => b.id === '${id}')
      if (b.x < 0 || b.y < 0 || b.x + b.w > R.dw || b.y + b.h > R.dh) throw Error('clipped button ' + b.id)
      return { x: (b.x + b.w/2) / R.dpr, y: (b.y + b.h/2) / R.dpr }
    })()`)
    await page.locator('#gl').tap({ position })
  }
  const reopen = async () => {
    await page.evaluate(`(() => {
      const t = G.towers[0]
      if (t.state !== 'active') t.finish()
      UI.menu = { tower:t, pad:t.pad, t:1, focus:0 }
      UI.draw()
    })()`)
  }
  await tap('service')
  expect(await page.evaluate('[G.towers[0].lvl, G.towers[0].siege, G.gold]')).toEqual([3, null, 5565])
  await reopen()
  await tap('range')
  expect(await page.evaluate('[G.towers[0].branch, G.towers[0].lvl, G.gold]')).toEqual(['range', 4, 5450])
  for (let i = 5; i <= 7; i++) {
    await reopen()
    await tap('up')
    expect(await page.evaluate('G.towers[0].lvl')).toBe(i)
  }
  await reopen()
  expect(await page.evaluate('[TowerPath.title(G.towers[0]), G.towers[0].archers.length, UI.btns.map(b => b.id)]'))
    .toEqual(['枪兵塔', 4, ['sell']])
  expect(errors).toEqual([])
})

test('execute respects boss immunity and a commander can fire a global salvo without changing tower ownership', async ({ page }) => {
  await open(page)
  const result = await page.evaluate(`(() => {
    TOWER_KINDS.splice(0, 4, 'rocket','spire','quake','eagle')
    stationGame.start()
    G.gold = 4000
    const max = (index, kind) => {
      const t = buildTower(G.B.pads[index], kind, true)
      t.finish()
      for (let i = 1; i <= 7; i++) {
        if (!upgradeTower(t, true, i === 4 ? 'power' : undefined)) throw Error('upgrade failed')
        t.finish()
      }
      return t
    }
    const rocket = max(0, 'rocket'), mage = max(3, 'spire')
    const victim = spawnMonster('golem', {s:mage.pad.s,lat:0})
    const boss = spawnMonster(bossType(), {s:mage.pad.s,lat:0})
    victim.vis = boss.vis = true
    const before = boss.hp
    TowerPath.spell(mage)
    const execute = [victim.dead, boss.hp === before, mage.skillCD, mage.kills]
    const remote = spawnMonster('bat')
    remote.x = rocket.x + 22; remote.z = rocket.z
    remote.vis = true
    UI.draw()
    const button = UI.hud.find(b => b.id === 'starfall')
    const covered = button.x >= 0 && button.x + button.w <= R.dw
    aiThink(.5)
    const held = !rocket.skillCD
    UI.setManual(false)
    aiThink(.5)
    return { execute, covered, held, salvo:[remote.dead, boss.hp < before, rocket.skillCD, TowerPath.salvo(rocket)] }
  })()`)
  expect(result).toEqual({ execute: [true,true,7,1], covered: true, held: true, salvo: [true,true,38,false] })
})
