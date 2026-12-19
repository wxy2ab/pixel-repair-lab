import assert from 'node:assert/strict'
import test from 'node:test'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {offline,click} from './mistvale-browser.mjs'
import {get} from '../scripts/mistvale-evolution-cairn-arena.mjs'
import {pack,series,menu,home} from '../scripts/mistvale-evolution-inlet-team-web.mjs'

test('Offline team menu switches all six plans and runs two different commanders on mobile',async t=>{
  const page=await offline(t,true)
  if(!page)return
  const {folder,receipt}=await pack(true)
  assert.equal(receipt.promotion,false)
  const {races,...config}=get(join(home,'../inlet/uncovered-team',series,'6661'),'plan').map.config
  page.setDefaultTimeout(90000)
  await page.goto(pathToFileURL(join(folder,receipt.file)).href)
  await page.waitForFunction(()=>globalThis.MV?.board?.s&&MV.board.scale>0)
  await page.evaluate(config=>{
    // The regular expedition assigns its own opposing races.
    const state=MV.createExpedition({...config,difficulty:2,length:1})
    localStorage.setItem('mistvale:expedition:v1',JSON.stringify({version:1,landRules:2,atlas:state.atlas??3,initial:state,state,log:[]}))
    localStorage.setItem('mistvale:mode','expedition')
    localStorage.setItem('mistvale:prefs',JSON.stringify({lang:'zh',superPilot:true,quiet:true,heroMode:'assist'}))
  },config)
  await page.reload()
  await page.waitForFunction(seed=>globalThis.MV?.board?.s?.config?.seed===seed,config.seed)
  assert.equal(await page.evaluate(()=>navigator.onLine),false)
  await click(page,'autoplay')
  const toggle=page.locator('[data-do="largeMap"]')
  assert.equal(await toggle.getAttribute('aria-checked'),'false')
  await toggle.tap()
  const button=id=>page.locator('[data-do="largeModel:'+id+'"]')
  for(const [id,[arm,zh]] of Object.entries(menu)){
    assert.equal((await button(id).innerText()).trim(),zh)
    await button(id).tap()
    assert.equal(await button(id).getAttribute('aria-pressed'),'true')
    assert.equal(await page.locator('#large-models [aria-pressed="true"]').count(),1)
    assert.equal(await page.evaluate(()=>MV.v1313Model.weights.campaign.methods[MV.qTrial]),arm)
  }
  await button(1312).tap()
  assert.equal(await page.evaluate(()=>MV.qTrial),1312)
  await page.evaluate(()=>{
    globalThis.calls=[]
    for(const code of [1313,1314]){
      const slot='v'+code+'Turn',start=MV[slot]
      MV[slot]=async(...args)=>{
        if(args[1]!==MV.v1313Model)throw Error('Unexpected model')
        const driver=await start(...args)
        return {next(s){
          const action=driver.next(s)
          calls.push({code,round:s.round,kind:action?.kind})
          return action
        }}
      }
    }
  })
  for(const [round,id] of [[1,1313],[2,1314]]){
    if(round>1)await click(page,'autoplay')
    await button(id).tap()
    await click(page,'auto:once')
    await page.waitForFunction(r=>MV.board.s.round===r+1&&!MV.board.s.side,round)
    assert.equal(await page.evaluate(()=>MV.valid(MV.board.s)),true)
    const calls=await page.evaluate(r=>globalThis.calls.filter(t=>t.round===r),round)
    assert.ok(calls.length&&calls.every(t=>t.code===id&&t.kind))
    assert.equal(calls.at(-1).kind,'end')
    t.diagnostic('Controller '+id+' made '+calls.length+' decisions in round '+round)
  }
  assert.equal(await page.evaluate(()=>/qTrial|v131[3-8]Model|largeModel/.test(JSON.stringify(localStorage))),false)
})
