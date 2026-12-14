import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { click, offline, saved } from './mistvale-browser.mjs'

const sample=JSON.parse(readFileSync(new URL('../games/mistvale/examples/frontier.json',import.meta.url)))
const key='mistvale:expedition:v1'

test('a mobile scout reveals the map by touch, with undo and persistent exploration offline',async t=>{
  const page=await offline(t,true)
  if(!page)return
  await click(page,'random')
  assert.equal(await page.locator('[name=fog]').inputValue(),'1')
  await page.locator('#blueprint').setInputFiles({
    name:'test-map.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({...sample,fog:'all'})),
  })
  await page.waitForFunction(()=>document.querySelector('[name=fog]').value==='2')
  await click(page,'embark')
  await click(page,'close')
  const status=()=>page.evaluate(()=>MV.fogStatus(MV.board.s))
  const start=await status()
  const before=(await saved(page,key)).state.fog
  assert.equal(await page.locator('#survey').innerText(),start.percent+'%')
  await click(page,'survey')
  assert.ok((await page.locator('.survey-list').innerText()).includes(start.known+' / '+start.total))
  assert.ok(await page.locator('dialog').evaluate(el=>el.scrollWidth<=el.clientWidth))
  await click(page,'close')
  await click(page,'report')
  assert.equal(await page.locator('dialog [data-do="track:1"]').count(),0)
  assert.ok((await page.locator('.army-report').last().innerText()).includes('未探明'))
  await click(page,'close')
  await click(page,'chart')
  assert.equal(await page.locator('dialog [data-do^="shard:"]').count(),1)
  await click(page,'close')
  async function scout(){
    const archer=await page.evaluate(()=>{
      const b=MV.board,r=b.el.getBoundingClientRect(),u=b.s.units.find(u=>u.id===3),c=MV.center(u.x,u.y)
      return b.selected?.id===u.id?null:[r.left+b.x+c.x*b.scale,r.top+b.y+c.y*b.scale]
    })
    if(archer)await page.touchscreen.tap(...archer)
    await page.waitForFunction(()=>MV.board.selected?.id===3)
    const tapDestination=async()=>page.touchscreen.tap(...await page.evaluate(()=>{
      const b=MV.board,r=b.el.getBoundingClientRect(),p=MV.center(20,7)
      return [r.left+b.x+p.x*b.scale,r.top+b.y+p.y*b.scale]
    }))
    await click(page,'overview')
    await tapDestination()
    await page.waitForFunction(()=>!MV.board.overviewing)
    await tapDestination()
    await page.waitForFunction(n=>MV.fogStatus(MV.board.s).known>n,start.known)
    await page.locator('[data-do="undo"]:visible:enabled').first().waitFor()
  }
  await scout()
  await click(page,'undo')
  await page.waitForFunction(n=>MV.fogStatus(MV.board.s).known===n,start.known)
  assert.deepEqual((await saved(page,key)).state.fog,before)
  await scout()
  const after=await status()
  assert.ok(after.percent>start.percent)
  await page.reload()
  await page.waitForFunction(()=>window.MV?.board?.s?.fog)
  assert.deepEqual(await status(),after)
  assert.equal(await page.locator('#survey').innerText(),after.percent+'%')
})

test('the local writer can apply fog to one chapter, with directional hints before discovery',async t=>{
  const page=await offline(t)
  if(!page)return
  await click(page,'author')
  const writer=action=>page.locator('[data-write="'+action+'"]').click()
  await writer('campaign')
  const fog=page.locator('#chapter-fog')
  await fog.selectOption('all')
  await writer('chapter:1')
  assert.equal(await fog.inputValue(),'off')
  await fog.selectOption('partial')
  await page.locator('#chapter-difficulty').selectOption('2')
  await writer('allDifficulty')
  await writer('chapter:0')
  assert.equal(await fog.inputValue(),'all')
  await writer('play')
  const info=await page.evaluate(()=>{
    const s=MV.board.s
    return {
      modes:s.config.stages.map(v=>v.fog??'off'),
      sites:MV.mapOf(s).sites.filter(p=>!MV.explored(s,p)).length,
      valid:MV.valid(s)
    }
  })
  assert.ok(info.valid&&info.sites)
  assert.deepEqual(info.modes,['all','partial','off'])
  assert.equal(await page.locator('dialog .posts [data-do^="layer:"]').count(),info.sites)
  assert.equal(await page.locator('dialog .posts [data-do^="post:"]').count(),2-info.sites)
})
