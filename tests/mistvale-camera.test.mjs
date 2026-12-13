import assert from 'node:assert/strict'
import test from 'node:test'
import { chromium } from '@playwright/test'

const entry = new URL('../games/mistvale/index.html', import.meta.url)
async function localBrowser(t) {
  const channels = process.env.PLAYWRIGHT_CHANNEL ? [process.env.PLAYWRIGHT_CHANNEL] : [undefined, 'chrome', 'msedge']
  for (const channel of channels) {
    try {
      const browser = await chromium.launch({ channel })
      t.after(() => browser.close())
      return browser
    } catch (error) {
      if (!/executable doesn't exist|distribution .* is not found/i.test(error.message)) throw error
    }
  }
  t.skip('No local Chromium, Chrome or Edge installation')
}

// Use the real terrain, unit selection, input events and HUD. Substitute only
// the chapter and the tap handler, so clicks cannot modify saved progress.
function battlefield() {
  const b=MV.board
  b.onLayer=b.onHover=()=>{}
  b.onTap=p=>window.taps.push(p)
  window.taps=[]
  const pt=(x,y,z)=>({x,y,z})
  const w=40,h=28
  const spawns=[
    {type:'leader',side:0,...pt(1,25,2)},
    {type:'leader',side:1,...pt(38,2,2)},
    {type:'archer',side:0,...pt(2,24,2)},
    {type:'infantry',side:1,...pt(38,1,2)},
  ]
  const landmarks=[pt(12,10,1),pt(6,23,2),pt(20,14,2),pt(32,7,2)]
  const portals=[
    {a:pt(2,25,2),b:pt(39,0,1),kind:'wind'},
    {a:pt(4,6,2),b:pt(21,10,0),kind:'rift'},
    {a:pt(38,25,2),b:pt(1,22,0),kind:'cave'},
  ]
  const layers=[0,1,2].map(z=>{
    const rows=Array.from({length:h},(_,y)=>Array.from({length:w},(_,x)=>
      (x+y)%9===0?'f':x===13&&y!==11?'w':'.'))
    const local=spawns.filter(p=>p.z===z)
    for(const p of local)rows[p.y][p.x]=p.type==='leader'?'k':'.'
    for(const p of landmarks.filter(p=>p.z===z))rows[p.y][p.x]='v'
    return {z,w,h,spawns:local,tiles:rows.map(r=>r.join(''))}
  })
  const waves=[
    {round:2,requires:1,spawns:[{type:'archer',side:0,...pt(7,15,2)}]},
    {round:2,spawns:[{type:'archer',side:1,...pt(32,19,2)}]},
  ]
  const map={...layers[0],layers,spawns,landmarks,portals,waves,beacons:[pt(20,14,2)],mission:'commander',
    loot:[],recruits:['infantry'],gold:[20,20],limit:30,treasure:pt(20,4,2)}
  const s=MV.newGame(MV.chapters.push(map)-1,2026)
  b.load(s)
  b.select(s,s.units[0])
  b.draw(0)
  return [b.z,b.scale,b.portals.length,b.keeps.length,b.landmarks.map(p=>p.number)]
}

test('large battlefield overview, gates, camera edges and touch hit-testing', async t => {
  const browser = await localBrowser(t)
  if (!browser) return
  const page = await browser.newPage({ viewport: { width: 1366, height: 880 }, hasTouch: true, offline: true })
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(entry.href)
  await page.waitForFunction(() => window.MV?.board?.s)
  const [z, zoom, portals, keeps, numbers] = await page.evaluate(battlefield)
  assert.equal(z, 2)
  assert.ok(zoom > .7)
  assert.deepEqual([portals, keeps, numbers], [3, 2, [2, 3, 4]])
  assert.deepEqual(await page.evaluate(() => MV.board.arrivals.map(a => a.friendly)), [true, false])

  const cell = (x, y) => page.evaluate(([x, y]) => {
    const b = MV.board, rect = b.el.getBoundingClientRect()
    const c = MV.center(x, y)
    const px = rect.left + b.x + c.x * b.scale, py = rect.top + b.y + c.y * b.scale
    return { x: px, y: py, visible: document.elementFromPoint(px, py) === b.el }
  }, [x, y])
  async function tap(x, y) {
    const point = await cell(x, y)
    assert.ok(point.visible, JSON.stringify({ x, y, point }))
    await page.touchscreen.tap(point.x, point.y)
  }
  const corners = [[0, 0], [39, 0], [39, 27], [0, 27]]
  async function overview() {
    await page.evaluate(() => MV.board.overviewMap())
    for (const [x, y] of corners) assert.ok((await cell(x, y)).visible)
    assert.equal(await page.evaluate(() => {
      const b = MV.board
      return b.overviewing && b.x >= 0 && b.y >= 0 &&
        b.x + b.bg.width * b.scale <= b.w && b.y + b.bg.height * b.scale <= b.h
    }), true)
  }

  assert.ok((await cell(1, 25)).visible)
  assert.ok(await page.evaluate(() => MV.board.moves.some(p => p.x === 2 && p.y === 25)))
  await tap(2, 25)
  await overview()
  await tap(30, 16)
  assert.deepEqual(await page.evaluate(() => window.taps), [{ x: 2, y: 25, z: 2 }])
  assert.equal(await page.evaluate(() => MV.board.overviewing), false)
  await tap(30, 16)
  assert.deepEqual(await page.evaluate(() => window.taps.at(-1)), { x: 30, y: 16, z: 2 })

  // Dragging the battlefield pans it without issuing a move.
  const middle = await cell(30, 16)
  await page.mouse.move(middle.x, middle.y)
  await page.mouse.down()
  await page.mouse.move(middle.x - 105, middle.y + 64, { steps: 5 })
  await page.mouse.up()
  assert.ok((await cell(30, 16)).x < middle.x - 95)
  assert.equal(await page.evaluate(() => window.taps.length), 2)

  // A flag extends into the adjacent hex. Its number must still hit the
  // correct village, even on a beacon, without leaking marker data into a move.
  const flag = await page.evaluate(() => {
    const b = MV.board, p = b.landmarks.find(landmark => landmark.beacon)
    b.reveal(p, true)
    const rect = b.el.getBoundingClientRect(), q = b.flagPosition(p, b.scale)
    return { x: rect.left + b.x + q.x, y: rect.top + b.y + q.y }
  })
  await page.touchscreen.tap(flag.x, flag.y)
  assert.deepEqual(await page.evaluate(() => window.taps.at(-1)), { x: 20, y: 14, z: 2 })

  // The minimap is also a direct return to tactical detail.
  await overview()
  const mini = await page.locator('#mini').boundingBox()
  await page.mouse.click(mini.x + mini.width * .12, mini.y + mini.height * .2)
  assert.ok(await page.evaluate(() => MV.board.scale >= .7))
  await tap(4, 6)
  await page.evaluate(() => MV.board.reveal(MV.board.chapter.portals[0].b, true))
  assert.deepEqual(await page.evaluate(() => [MV.board.z, MV.board.landmarks[0].number]), [1, 1])
  await tap(39, 0)
  assert.deepEqual(await page.evaluate(() => window.taps.at(-1)), { x: 39, y: 0, z: 1 })

  await page.evaluate(() => {
    document.querySelector('#minibox').hidden = true
    MV.board.setLayer(2)
    MV.board.overviewMap()
  })
  for (const { width, height } of [{ width: 390, height: 844 }, { width: 844, height: 390 }]) {
    await page.setViewportSize({ width, height })
    await page.waitForFunction(() => MV.board.w === MV.board.el.clientWidth && MV.board.h === MV.board.el.clientHeight)
    assert.ok(await page.evaluate(() => MV.board.overviewing))
    await overview()
    for (const [x, y] of corners) {
      await page.evaluate(([x, y]) => MV.board.reveal({ x, y, z: 2 }, true), [x, y])
      await tap(x, y)
      assert.deepEqual(await page.evaluate(() => window.taps.at(-1)), { x, y, z: 2 })
    }
    await overview()
  }
  assert.deepEqual(errors, [])
})
