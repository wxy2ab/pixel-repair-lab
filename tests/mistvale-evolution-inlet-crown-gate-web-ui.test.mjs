import assert from 'node:assert/strict'
import test from 'node:test'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {offline,click} from './mistvale-browser.mjs'
import {pack} from '../scripts/mistvale-evolution-inlet-crown-gate-web.mjs'
import {fixtures} from '../scripts/mistvale-evolution-inlet-crown-gate-web-check.mjs'

// This is a menu check in a local random campaign. The game assigns
// opposing factions itself. No outcome from this turn is used for training.
test('Crown gate is selectable but not the default, and runs a local turn offline',async t=>{
  const page=await offline(t,true)
  if(!page)return
  const {folder,receipt:{file}}=await pack(true)
  const {races,...config}=fixtures().games[1].map.config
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
  assert.equal((await button.innerText()).trim(),'集火时机研究版')
  await button.tap()
  assert.equal(await button.getAttribute('aria-pressed'),'true')
  assert.deepEqual(await page.evaluate(()=>[MV.qTrial,MV.board.s.config.victory,!!MV.board.s.config.stages]),[1313,'leaders',false])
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
  assert.ok(calls.length&&calls.every(t=>t.round===1&&t.route===null&&t.kind))
  assert.equal(calls.at(-1).kind,'end')
  t.diagnostic('Autoplay verified '+calls.length+' decisions in the first expedition round.')
})
