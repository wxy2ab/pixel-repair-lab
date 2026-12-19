import assert from 'node:assert/strict'
import {existsSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import test from 'node:test'
import {pathToFileURL} from 'node:url'
import {digest} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {open} from '../scripts/mistvale-v138-ffa.mjs'
import {runtime} from '../scripts/mistvale-evolution-runtime.mjs'
import {installKnownForts} from '../scripts/mistvale-evolution-known-forts.mjs'
import {horizonTurn,proposal} from '../scripts/mistvale-evolution-horizon-policy.mjs'
import {render,portable} from '../scripts/mistvale-evolution-horizon-portable.mjs'
import {offline} from './mistvale-browser.mjs'

// The campaign adapter's legacy classifier is inactive for this controller.
// Keep the integration fixture independent of the large training archives.
const shared={classifier:{version:1,trees:{}},split:{}}
const model=tree=>({shared,gate:{version:4,tree}})
const leaf={arm:'line'}
const split={feature:'budget/wood',threshold:8,low:leaf,high:{arm:'escort'}}

test('validate both children, public split fields and the eight-level route limit',()=>{
  assert.throws(()=>render({shared,gate:{version:3,tree:leaf}}),/Invalid horizon gate/)
  for(const bad of [null,{arm:'unknown'},{...split,threshold:NaN},{...split,feature:'seed'},
    {...split,feature:'constructor'},{...split,high:{arm:'oracle'}},{...split,low:null}])
    assert.throws(()=>render(model(bad)),/horizon/)
  let deep=leaf
  for(let i=0;i<9;i++)deep={...split,high:deep}
  assert.throws(()=>render(model(deep)),/depth/)
  const html=render(model({...split,high:{...split,feature:'space/ownCover',low:{arm:'reserve'}}}))
  assert.ok(html.includes("T('多回合策略实验','Horizon trial')"))
  assert.ok(!html.includes('<!-- mistvale-v13-auto-model -->'))
  assert.ok(!html.includes('training/mistvale/'))
})

function fixture(gate){
  const M=runtime(),restore=installKnownForts(M)
  const game=open({seed:135,size:3,sides:2,races:[0,4],race:0,fog:'off',mode:'city',richness:3,
    victory:'leaders',townLimits:{actions:1,trade:1},limit:10})
  const model={memory:{},weights:{schema:1,stage:0,heads:{}}}
  const view=()=>{const v=game.view();v.config.seed=0;return v}
  const views=[],orders=[],events=[]
  let expired=false
  try{
    const layout=M.mapOf(view())
    for(let round=1;round<=6;round++){
      assert.equal(game.s.round,round)
      assert.equal(game.side,0)
      const driver=horizonTurn(M,M.v1313Turn,view(),model,gate,event=>events.push(event))
      for(let step=0;step<512;step++){
        const v=view(),action=driver.next(v)
        if(round===6&&action.kind==='recruit'&&proposal(M,v,action,'line',2))expired=true
        views.push(v)
        orders.push(action)
        assert.ok(game.act(action))
        if(action.kind==='end')break
      }
      assert.equal(game.side,1)
      // Idle opponent, so this small fixture measures turn memory only.
      game.act({kind:'end'})
    }
    assert.deepEqual(events.map(e=>[e.kind,e.arm,e.round]),
      [['plan','line',1],['edit','line',1],['edit','line',4]])
    assert.deepEqual(events.slice(1).map(e=>[e.original.type,e.action.type]),
      [['archer','mage'],['archer','infantry']])
    assert.ok(expired,'A further replacement was possible after the five-turn window')
    return {layout,views,orders}
  }finally{game.dispose();restore()}
}

async function browserOrders({layout,views}){
  const original=MV.scenarioMap
  MV.scenarioMap=s=>s.ffaId?layout:original(s)
  const orders=[]
  let before,last
  try{
    for(const v of views){
      if(before)MV.v1313Carry(before,v)
      if(await MV.v1313Turn(v,MV.v1313Model,true,()=>false))throw Error('Cancelled request returned a driver')
      const driver=await MV.v1313Turn(v,MV.v1313Model,true,()=>true)
      if(last&&before.round!==v.round&&last.next(before)!==null)throw Error('Expired driver still active')
      orders.push(driver.next(v))
      last=driver
      before=v
    }
    MV.v1313Carry(before,null)
    if(last.next(before)!==null)throw Error('Closed game retained a driver')
    return JSON.parse(JSON.stringify(orders))
  }finally{MV.scenarioMap=original}
}

test('offline Chromium matches six Node turns across a gap, two substitutions and expiry',
  {timeout:300000},async t=>{
    const dir=mkdtempSync(join(tmpdir(),'mistvale-horizon-'))
    t.after(()=>rmSync(dir,{recursive:true,force:true}))
    const spec=model(leaf),output=join(dir,'Mistvale-Horizon.html'),receipt=join(dir,'portable.json')
    writeFileSync(join(dir,'model.json'),JSON.stringify(spec))
    assert.throws(()=>portable(dir,true),/ENOENT/)
    assert.ok(!existsSync(output)&&!existsSync(receipt))
    const record=portable(dir)
    assert.equal(record.model,digest(spec))
    assert.deepEqual(portable(dir,true),record)
    const {layout,views,orders}=fixture(spec.gate)
    const page=await offline(t)
    if(!page)return
    page.setDefaultTimeout(120000)
    await page.goto(pathToFileURL(output).href)
    await page.waitForFunction(()=>globalThis.MV?.board?.s&&MV.board.scale>0)
    assert.equal(await page.evaluate(()=>navigator.onLine),false)
    assert.deepEqual(await page.evaluate(()=>MV.v1313Model.weights.campaign),spec)
    const actual=await page.evaluate(browserOrders,{layout,views})
    assert.deepEqual(actual,orders)
    t.diagnostic(orders.length+' commands matched, including both edits and a post-window recruitment')
    writeFileSync(receipt,'{}')
    assert.throws(()=>portable(dir),/Changed/)
    assert.equal(readFileSync(receipt,'utf8'),'{}')
  })
