import assert from 'node:assert/strict'
import test from 'node:test'
import {pathToFileURL} from 'node:url'
import {join} from 'node:path'
import {offline,click} from './mistvale-browser.mjs'
import {file,exportTrial} from '../scripts/mistvale-evolution-harbor-port.mjs'

test('The independent offline page applies the chosen duel plan in real mobile turns',async t=>{
  const {folder}=exportTrial(true)
  const page=await offline(t,true)
  if(!page)return
  page.setDefaultTimeout(60000)
  await page.goto(pathToFileURL(join(folder,file)).href)
  await page.waitForFunction(()=>globalThis.MV?.board?.s&&MV.board.scale>0)
  const config={sides:2,race:0,size:3,mode:'war',length:1,seed:131163,difficulty:2,victory:'leaders'}
  await page.evaluate(config=>{
    const s=MV.createExpedition(config)
    localStorage.setItem('mistvale:expedition:v1',JSON.stringify({version:1,landRules:2,atlas:s.atlas??3,initial:s,state:s,log:[]}))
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
  const button=page.locator('[data-do="largeModel:1313"]')
  assert.equal((await button.innerText()).trim(),'双人突击实验')
  await button.tap()
  assert.equal(await button.getAttribute('aria-pressed'),'true')
  await page.evaluate(()=>{
    const turn=MV.v1313Turn
    globalThis.calls=[]
    MV.v1313Turn=async(...args)=>{
      if(args[1]!==MV.v1313Model)throw Error('Unexpected controller')
      const driver=await turn(...args)
      return {next(s){
        const action=driver.next(s)
        calls.push({round:s.round,action,event:driver.sentryVote})
        return action
      }}
    }
  })
  for(const round of [1,2]){
    if(round>1)await click(page,'autoplay')
    await click(page,'auto:once')
    await page.waitForFunction(round=>MV.board.s.round===round+1&&!MV.board.s.side,round)
    assert.equal(await page.evaluate(()=>MV.valid(MV.board.s)),true)
  }
  const calls=await page.evaluate(()=>JSON.parse(JSON.stringify(globalThis.calls)))
  assert.ok(calls.some(t=>t.round===1&&t.action))
  assert.equal(calls.filter(t=>t.round===1&&t.event).length,0)
  const moves=calls.filter(t=>t.event?.stage==='harbor')
  assert.ok(moves.length)
  for(const t of moves){
    assert.equal(t.round,2)
    assert.equal(t.event.reason,'stage')
    assert.deepEqual(t.action,t.event.action)
  }
})
