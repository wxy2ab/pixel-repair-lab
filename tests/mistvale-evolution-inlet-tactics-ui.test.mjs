import assert from 'node:assert/strict'
import test from 'node:test'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {offline,click} from './mistvale-browser.mjs'
import {get} from '../scripts/mistvale-evolution-cairn-arena.mjs'
import {file,home} from '../scripts/mistvale-evolution-inlet-tactics.mjs'

// UI smoke check only, in a fresh mobile Chromium profile. The training
// archive supplies the seed and rules. Expedition assigns opponent factions
// itself and rejects the additional FFA-only races field.
test('Inlet Tactics can be switched on through offline autoplay and controls an expedition turn',async t=>{
  const page=await offline(t,true)
  if(!page)return
  const folder=join(home,'6b3c8dccad4822b0141380eb74be9b5d1d69503458bb8dc1bd7d124b39613fd4')
  const source=join(home,'../tideline/compare/99ee0e68314867d54c97b7e897d4a8904848f604508d4b401a193b817615c948')
  const {races,...config}=get(source,'plan').maps.find(m=>m.index===139&&m.players===4).config
  page.setDefaultTimeout(90000)
  await page.goto(pathToFileURL(join(folder,file)).href)
  await page.waitForFunction(()=>globalThis.MV?.board?.s&&MV.board.scale>0)
  await page.evaluate(config=>{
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
  const button=page.locator('[data-do="largeModel:1313"]')
  assert.equal((await button.innerText()).trim(),'四方突袭与击破调度实验')
  await button.tap()
  assert.equal(await button.getAttribute('aria-pressed'),'true')
  await page.evaluate(()=>{
    const turn=MV.v1313Turn
    globalThis.calls=[]
    MV.v1313Turn=async(...args)=>{
      if(args[1]!==MV.v1313Model)throw Error('Unexpected model')
      const driver=await turn(...args)
      return {next(s){
        const action=driver.next(s)
        calls.push({round:s.round,route:driver.route,kind:action?.kind})
        return action
      }}
    }
  })
  await click(page,'auto:once')
  await page.waitForFunction(()=>MV.board.s.round===2&&!MV.board.s.side)
  assert.equal(await page.evaluate(()=>MV.valid(MV.board.s)),true)
  const calls=await page.evaluate(()=>globalThis.calls)
  assert.ok(calls.length&&calls.every(t=>t.round===1&&t.route==='raid'&&t.kind))
  assert.equal(calls.at(-1).kind,'end')
  t.diagnostic('Autoplay verified '+calls.length+' decisions in the first expedition round.')
})
