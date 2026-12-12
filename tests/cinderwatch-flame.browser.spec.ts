import { expect, test } from '@playwright/test'

test.use({ launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] },
  viewport: { width: 640, height: 360 }, hasTouch: true, deviceScaleFactor: 2 })

test('every 11 flame clicks or taps add 99,999 gold without taking over AI command', async ({ page }) => {
  test.setTimeout(90_000)
  await page.goto(new URL('../public/minigames/cinderwatch/index.html?lang=zh&seed=4', import.meta.url).href)
  await page.waitForFunction('window.stationGame?.phase() === "ready"')
  // Pause endless mode before the AI spends any starting gold.
  let gold = await page.evaluate<number>('stationGame.start(); stationGame.pause(); G.gold')
  await page.waitForFunction("UI.hud.some(b => b.id === 'flame')")

  const { x, y } = await page.evaluate<{ x: number; y: number }>(`(() => {
    const b = UI.hud.find(b => b.id === 'flame')
    return { x: (b.x + b.w / 2) / R.dpr, y: (b.y + b.h / 2) / R.dpr }
  })()`)
  // Dragging away and back must not count as a click.
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + 60, y)
  await page.mouse.move(x, y)
  await page.mouse.up()
  for (const input of ['mouse', 'touch']) {
    const hit = () => input === 'mouse' ? page.mouse.click(x, y) : page.touchscreen.tap(x, y)
    for (let i = 0; i < 10; i++) await hit()
    expect(await page.evaluate('G.gold')).toBe(gold)
    await hit()
    gold += 99_999
    expect(await page.evaluate('[G.gold, UI.goldShown, UI.manual, G.paused]')).toEqual([gold, gold, false, true])
  }
  await page.mouse.click(x, y)
  expect(await page.evaluate(`(() => {
    stationGame.resume()
    setPhase('clear')
    for (let i = 0; i < 450 && G.phase !== 'play'; i++) step(.05)
    stationGame.pause()
    return [G.level, G.gold, UI.goldShown, UI.flameTaps]
  })()`)).toEqual([1, 380, 380, 0])
})
