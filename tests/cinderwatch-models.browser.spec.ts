import { expect, test } from '@playwright/test'

test.use({ launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } })

test('Sculta enemies, guards and reserves animate offline without changing air routes', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', e => errors.push(e.message))
  await page.goto(new URL('../public/minigames/cinderwatch/index.html?lang=zh&level=2&seed=4', import.meta.url).href)
  await page.waitForFunction('window.stationGame?.phase() === "ready"')
  const result = await page.evaluate(`(() => {
    // Compare both height fields on the same map, with and without trim.
    const decorated = G.B, sculpt = addSculpt
    let same = true
    try {
      addSculpt = () => {}
      const bare = buildBoard(G.boardSeed - 1, G.boardIndex - 1)
      for (let x = -BH; x < BH; x += .5) for (let z = -BH; z < BH; z += .5) {
        if (bare.topAt(x, z) !== decorated.topAt(x, z)) same = false
      }
      disposeBoard(bare)
    } finally { addSculpt = sculpt }
    const wave = Array.from({ length: 12 }, () => buildWave(4, G.level)).flat().map(e => e.type)
    stationGame.start()
    const spot = pathAt(G.B, G.B.L * .48, {})
    WatchSkills.cast('reinforce', spot.x, spot.z)
    beginParts()
    for (const kind of ['emberkin', 'giant', 'queen', 'frostmoth']) rigMonster(spawnMonster(kind))
    for (const f of G.men) if (f.vanguard) rigFootman(f)
    endParts()
    const batches = [KIT.emberkin.head, KIT.emberGiant.torso, KIT.queen.leg, KIT.frostmoth.left,
      KIT.frostmoth.wing, KIT.vanguard.head, KIT.vanguard.uLeg]
    return { same, moth: wave.includes('frostmoth'), leader: wave.includes('emberkin'),
      counts: batches.map(b => b.mesh.count),
      finite: batches.every(b => b.mesh.instanceMatrix.array.every(Number.isFinite) &&
        b.mesh.geometry.attributes.position.array.every(Number.isFinite)),
      distinct: KIT.vanguard.head !== KIT.foot.head && KIT.queen.body !== KIT.spider.body }
  })()`)
  expect(result).toEqual({ same: true, moth: true, leader: true, counts: [1, 1, 8, 1, 1, 3, 6], finite: true, distinct: true })
  expect(errors).toEqual([])
})
