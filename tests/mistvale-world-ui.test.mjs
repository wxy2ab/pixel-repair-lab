import assert from 'node:assert/strict'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { click, offline, saved } from './mistvale-browser.mjs'

const sample=fileURLToPath(new URL('../games/mistvale/examples/frontier.json',import.meta.url))
const at=(page,x,y)=>page.evaluate(([x,y])=>{
  const board=MV.board,r=board.el.getBoundingClientRect(),p=MV.center(x,y)
  return [r.left+board.x+p.x*board.scale,r.top+board.y+p.y*board.scale]
},[x,y])

test('the quake updates the live board and can be undone, repeated and reloaded offline',async t=>{
  const page=await offline(t,true)
  if(!page)return
  for(const action of ['menu','levels','trial:2','close'])await click(page,action)
  async function quake(){
    await click(page,'world')
    assert.equal(await page.locator('.seismic').count(),2)
    await click(page,'lookEvent:0:-1')
    await page.waitForFunction(()=>!document.querySelector('dialog[open]')&&MV.board.hover?.x===4)
    await page.touchscreen.tap(...await at(page,4,5))
    await page.waitForFunction(()=>MV.board.s.shifts.fired.length===1&&MV.board.map.tiles[6][6]==='h'&&
      document.querySelector('#notice').innerText.includes('北崖'))
  }
  await quake()
  await click(page,'undo')
  await page.waitForFunction(()=>!MV.board.s.shifts.fired.length&&MV.board.map.tiles[6][6]==='m')
  await quake()
  const slot='mistvale:skirmish:v1'
  assert.deepEqual((await saved(page,slot)).state.shifts.fired,[0])
  await page.reload()
  await page.waitForFunction(()=>window.MV?.board?.map?.tiles[6][6]==='h')
  assert.equal(await page.evaluate(()=>MV.board.chapter===MV.mapOf(MV.board.s)),true)
  await click(page,'world')
  assert.equal(await page.locator('.seismic.past').count(),1)
})

test('mobile import catches incompatible map edits and launches a playable custom map',async t=>{
  const page=await offline(t,true)
  if(!page)return
  await click(page,'random')
  assert.equal(await page.locator('[name=frontier]').inputValue(),'1')
  await page.locator('#blueprint').setInputFiles(sample)
  await page.locator('.preview-meta').filter({hasText:'铜钟山'}).waitFor()
  await page.locator('[name=size]').selectOption('0')
  await page.locator('#config-note').filter({hasText:'自定义地标'}).waitFor()
  assert.equal(await page.locator('[name=size]').inputValue(),'2')
  await click(page,'embark')
  await click(page,'close')
  await click(page,'world')
  assert.equal(await page.locator('.world-tabs button').count(),3)
  for(const tab of ['travel','events','land']){
    await click(page,'world:'+tab)
    assert.ok(await page.locator('dialog').evaluate(el=>el.scrollWidth<=el.clientWidth))
  }
  assert.ok((await saved(page,'mistvale:expedition:v1')).state.config.world.events.length===2)
})
