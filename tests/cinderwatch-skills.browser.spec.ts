import { expect, test } from '@playwright/test'

test.use({ launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } })
test.setTimeout(60_000)

test.beforeEach(async ({ page }) => {
  const game = new URL('../public/minigames/cinderwatch/index.html?level=1&seed=4&lang=en', import.meta.url)
  await page.goto(game.href)
  await page.waitForFunction('window.stationGame?.phase() === "ready"')
})

test('lightning damages visible ground and flying enemies on game time and pays a single bounty', async ({ page }) => {
  const result = await page.evaluate(`(() => {
    const S = WatchSkills, p = pathAt(G.B, G.B.L * .46, {})
    const cast = () => S.cast('lightning', p.x, p.z)
    const ready = cast()
    stationGame.start()
    const invalid = [S.cast('lightning', NaN, 0), S.cast('reinforce', BH + 1, 0)]
    const gold = G.gold
    // Keep targets stationary to measure a full storm, including the edge of
    // its radius and the wraith's resistance to magic while it is fading.
    const foe = (kind, offset, hpMul = 1) => Object.assign(spawnMonster(kind, { hpMul }), {
      x: p.x + offset, z: p.z, vis: true,
    })
    const ground = foe('golem', 3.1), outside = foe('golem', 3.3)
    const bat = foe('bat', 0), ghost = foe('wraith', 0, 2)
    ghost.eth = true
    const started = [cast(), cast()]
    stationGame.pause()
    S.update(5)
    const paused = [S.cast('reinforce', p.x, p.z), S.cooldown('lightning'), S.remaining('lightning'), bat.hp]
    stationGame.resume()
    for (let i = 0; i < 100; i++) S.update(.05)
    const after = [S.remaining('lightning'), Math.round(S.cooldown('lightning')), cast()]
    S.update(85)
    return { ready, invalid, started, paused, after, recharged: cast(),
      health: [ground.hp, outside.hp, ghost.hp], kills: [bat.dead, G.slain, G.waveKills, G.gold - gold] }
  })()`)
  expect(result).toEqual({
    ready: false, invalid: [false, false], started: [true, false], paused: [false, 90, 5, 20],
    after: [0, 85, false], recharged: true, health: [310, 470, 36], kills: [true, 1, 1, 6],
  })
})

test('reinforcements snap to the road, block and fight, then release their targets on expiry', async ({ page }) => {
  const result = await page.evaluate(`(() => {
    stationGame.start()
    const S = WatchSkills, s = G.B.L * .46, p = pathAt(G.B, s, {})
    const x = p.x - p.tz * 1.8, z = p.z + p.tx * 1.8
    const aim = S.target('reinforce', x, z)
    const monster = spawnMonster('golem', { s, lat: 0 })
    monster.vis = true
    const started = [S.cast('reinforce', x, z), S.cast('reinforce', x, z)]
    const squad = G.men.slice()
    const stats = squad.map(f => [f.hp, f.dmg, f.onRoad, Math.abs(f.s - aim.s) < .01])
    const torch = squad[0].flame
    for (let i = 0; i < 26; i++) step(.05)
    const fighting = [squad.includes(monster.foe), monster.men > 0, monster.hp < monster.maxHp]
    S.update(S.remaining('reinforce'))
    const expired = [G.men.length, monster.foe, monster.men, FX.flames.includes(torch),
      S.remaining('reinforce'), Math.round(S.cooldown('reinforce'))]
    S.update(30)
    return { snapped: Math.hypot(aim.x - p.x, aim.z - p.z) < .1, started, stats, fighting, expired,
      readyAgain: S.cast('reinforce', x, z), towers: G.towers.length }
  })()`)
  expect(result).toEqual({
    snapped: true, started: [true, false], stats: Array(3).fill([90, 10, true, true]),
    fighting: [true, true, true], expired: [0, null, 0, false, 0, 30], readyAgain: true, towers: 0,
  })
})

test('max-rank orders work under AI command, resolve a boss kill and clear at a map boundary', async ({ page }) => {
  const result = await page.evaluate(`(() => {
    WatchUpgrades.advance(70)
    for (let i = 0; i < 5; i++) { WatchUpgrades.buy('lightning'); WatchUpgrades.buy('reinforce') }
    document.querySelector('#secondary').click()
    const S = WatchSkills, s = G.B.L * .5, p = pathAt(G.B, s, {})
    const boss = spawnMonster(bossType(), { s, lat: 0 })
    boss.hp = 30
    boss.vis = true
    const gold = G.gold
    S.cast('lightning', p.x + 4, p.z)
    S.update(.05)
    const dying = boss.dying > 0 && !G.bossDown
    for (let i = 0; i < 45; i++) updateUnits(.05)
    S.cast('reinforce', p.x, p.z)
    const stats = [G.men.length, G.men[0].hp, G.men[0].dmg, S.remaining('reinforce')]
    setPhase('clear')
    return { dying, boss: [G.bossDown, boss.dead, G.gold - gold], stats,
      clear: [G.men.length, S.remaining('lightning'), S.remaining('reinforce'),
        S.cooldown('lightning'), S.cooldown('reinforce'), S.cast('lightning', p.x, p.z)] }
  })()`)
  expect(result).toEqual({
    dying: true, boss: [true, true, 200], stats: [3, 190, 20, 40], clear: [0, 0, 0, 0, 0, false],
  })
})
