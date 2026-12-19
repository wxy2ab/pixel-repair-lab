import assert from 'node:assert/strict'
import test from 'node:test'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {offline} from './mistvale-browser.mjs'
import {buildChapters} from '../scripts/mistvale-evolution-inlet-tactics-chapters.mjs'

test('the optional offline chapter variant consults both current public rule guards',async t=>{
  const {folder,receipt}=buildChapters(true),page=await offline(t)
  if(!page)return
  page.setDefaultTimeout(60000)
  await page.goto(pathToFileURL(join(folder,receipt.file)).href)
  await page.waitForFunction(()=>globalThis.MV?.board?.s&&MV.board.scale>0)
  const results=await page.evaluate(()=>{
    const base={sides:4,race:3,size:3,mode:'war',length:2,seed:1495414724,difficulty:2,victory:'eliminate',fog:'off',richness:2}
    const test=(main,chapter)=>{
      const config={...base,...main}
      if(chapter)config.stages=[null,chapter]
      const s=MV.createExpedition(config,1)
      // Synthetic fifth-round boundary, only to test routing, never a score.
      s.round=5
      const turn=MV.v1313Turn(s)
      const action=turn.next(s)
      return {route:turn.route,issued:!!action,sweep:turn.sentryChange.some(t=>t.stage==='sweep')}
    }
    return {offline:!navigator.onLine,plain:test({}),added:test({sides:3,victory:'leaders'},{sides:4,victory:'eliminate'}),
      smaller:test({},{sides:3}),leaders:test({},{victory:'leaders'}),limited:test({},{townLimits:{actions:1}})}
  })
  assert.ok(results.offline)
  assert.deepEqual(results.plain,{route:'raid',issued:true,sweep:true})
  assert.deepEqual(results.added,results.plain)
  for(const k of ['smaller','leaders','limited'])assert.deepEqual(results[k],{route:null,issued:true,sweep:false})
})
