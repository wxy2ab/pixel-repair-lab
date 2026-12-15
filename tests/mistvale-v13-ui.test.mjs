import test from 'node:test'
import assert from 'node:assert/strict'
import {offline,click,saved} from './mistvale-browser.mjs'
import {M} from '../scripts/mistvale-v13-runtime.mjs'

const key='mistvale:expedition:v1'
for(const sides of [2,3,4])test('offline V13 phone controls and complete first turn for '+sides+' players',async t=>{
  const page=await offline(t,true)
  if(!page)return
  page.setDefaultTimeout(60000)
  await page.setViewportSize({width:320,height:568})
  const config={sides,size:sides===3?4:3,mode:sides===2?'war':'city',length:1,seed:99017+sides,
    race:sides===4?4:1,difficulty:2,fog:'all',victory:sides===2?'leaders':'eliminate',
    ...(sides===2?{}:{townLimits:{actions:1,trade:1}})}
  await page.evaluate(({config,key})=>{
    const state=MV.createExpedition(config)
    localStorage.setItem(key,JSON.stringify({version:1,landRules:2,atlas:state.atlas??3,state,initial:state,log:[]}))
    localStorage.setItem('mistvale:mode','expedition')
    localStorage.setItem('mistvale:prefs',JSON.stringify({lang:config.sides===3?'en':'zh',superPilot:true,quiet:true,heroMode:'assist'}))
  },{config,key})
  await page.reload()
  await page.waitForFunction(seed=>window.MV?.board?.s?.config?.seed===seed,config.seed)
  assert.equal(await page.evaluate(()=>!!MV.qTrial),false)
  await click(page,'autoplay')
  await page.locator('[data-do="largeMap"]').tap()
  const button=version=>page.locator('[data-do="largeModel:'+version+'"]')
  assert.equal(await button(11).getAttribute('aria-pressed'),'true')
  await button(13).tap()
  assert.equal(await button(13).getAttribute('aria-pressed'),'true')
  for(const ver of [11,12,13]){
    assert.ok(await button(ver).evaluate(b=>b.scrollWidth<=b.clientWidth+1&&b.scrollHeight<=b.clientHeight+1))
  }
  assert.ok(await page.locator('dialog[open]').evaluate(b=>b.scrollWidth<=b.clientWidth+1))
  const {state}=await saved(page,key)
  const turn=M.v13Turn(state),want=[]
  assert.equal(turn.plan.name,M.v13Names[turn.index])
  while(!state.side&&state.round===1&&state.phase==='playing'){
    const a=turn.next(state)
    assert.ok(M.act(state,a))
    want.push(a)
    assert.ok(want.length<200)
  }
  await page.evaluate(()=>{
    window.actions=[]
    const decide=MV.v13Turn
    MV.v13Turn=async(...args)=>{
      const turn=await decide(...args)
      return {next(s){const a=turn.next(s);window.actions.push(a);return a}}
    }
  })
  await click(page,'auto:once')
  await page.waitForFunction(()=>MV.board.s.round===2&&!MV.board.s.side||MV.board.s.phase!=='playing')
  assert.deepEqual(await page.evaluate(()=>JSON.parse(JSON.stringify(actions))),JSON.parse(JSON.stringify(want)))
  assert.ok(await page.evaluate(()=>MV.valid(MV.board.s)&&!/v13Model|qTrial|v13Tactical/.test(JSON.stringify(localStorage))))
  await page.reload()
  await page.waitForFunction(seed=>window.MV?.board?.s?.config?.seed===seed,config.seed)
  assert.equal(await page.evaluate(()=>!!MV.qTrial),false)
})
