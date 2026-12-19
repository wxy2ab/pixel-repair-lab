import assert from 'node:assert/strict'
import test from 'node:test'
import {mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {runInNewContext} from 'node:vm'
import {M,empty} from '../scripts/mistvale-v13-auto-search.mjs'
import {shared} from '../scripts/mistvale-evolution-reactive-format.mjs'
import {adaptiveDriver} from '../scripts/mistvale-evolution-adaptive-driver.mjs'
import {selectPolicy} from '../scripts/mistvale-evolution-campaign-gate.mjs'
import {installKnownForts} from '../scripts/mistvale-evolution-known-forts.mjs'
import {build} from '../scripts/mistvale-evolution-campaign-export.mjs'
import {frozenGate} from '../scripts/mistvale-evolution-campaign-freeze.mjs'
import {target,portable} from '../scripts/mistvale-evolution-campaign-portable.mjs'
import {offline} from './mistvale-browser.mjs'

const config={seed:135,sides:2,race:0,size:3,difficulty:2,mode:'war',length:1,
  victory:'leaders',townLimits:{actions:1},fog:'all'}
const key=JSON.stringify,keep=key({name:'keep'}),axis=key({name:'concentrate',span:3})
const trees={
  'edit-axis/2':{[keep]:{[axis]:['ready',0,0,1]}},
  'edit-bond':{[key({name:'keep',kind:'bond',type:'archer',branch:0})]:{
    [key({name:'bond',kind:'bond',type:'mage',branch:0})]:['previous','edit-axis/2/'+axis,1,0]
  }},
  'edit-army':{[key({name:'keep',kind:'recruit',type:'archer'})]:{
    [key({name:'saving',kind:'recruit',type:'infantry'})]:1
  }}
}
const model={shared:{classifier:{version:1,trees},split:{'edit-axis':['sides']}},
  gate:['family','axis',true,['family','</script><script>bad()</script>',false,false]]}
const page=build(model,selectPolicy)

function reference(initial,policy,until=3){
  const restore=installKnownForts(M)
  try{
    const changes=[],orders=[],memory={},choose=selectPolicy(policy,shared(policy.shared))
    let s=structuredClone(initial)
    while(s.phase==='playing'&&s.round<=until){
      const {side,round}=s
      const driver=side?null:adaptiveDriver(M,M.v1313Turn,s,{memory,weights:empty()},(kind,plans,natural)=>{
        const pick=choose(kind,plans,natural)
        if(pick)changes.push(kind)
        return pick
      })
      for(let k=0;;k++){
        assert.ok(k<512)
        const a=side?M.ai(s):driver.next(s)
        orders.push([side,round,a])
        const next=structuredClone(s)
        assert.ok(a&&M.act(next,a))
        s=next
        if(s.phase!=='playing'||s.side!==side||s.round!==round||a.kind==='end')break
      }
    }
    return {changes,run:JSON.parse(JSON.stringify({orders,rng:s.rng,round:s.round}))}
  }finally{restore()}
}

// The browser replaces the board after each command. Request the same
// turn driver again on purpose to exercise continuity through a refresh.
async function replay(input,api=globalThis.MV){
  const {initial,until}=input.initial?input:{initial:input,until:3}
  const orders=[]
  let s=structuredClone(initial)
  while(s.phase==='playing'&&s.round<=until){
    if(orders.length>=512*until)throw Error('Unbounded browser replay')
    const {side,round}=s
    const driver=side?null:await api.v1313Turn(s,api.v1313Model,true,()=>true)
    const a=side?api.ai(s):driver.next(s)
    orders.push([side,round,a])
    const next=structuredClone(s)
    if(!a||!api.act(next,a))throw Error('Invalid offline command')
    api.v1313Carry(s,next)
    s=next
  }
  return JSON.parse(JSON.stringify({orders,rng:s.rng,round:s.round}))
}

test('The model slot embeds data safely and leaves the stock release and controller alone',()=>{
  const original=readFileSync(new URL('../release/Mistvale.html',import.meta.url),'utf8')
  assert.ok(original.includes('<!-- mistvale-v13-auto-model -->'))
  assert.ok(!page.includes('<!-- mistvale-v13-auto-model -->'))
  assert.ok(page.includes("T('战役实验','Campaign trial')"))
  assert.ok(!page.includes('<script>bad()</script>'))
  assert.throws(()=>build({...model,gate:Infinity},selectPolicy),/portable JSON/)
  assert.throws(()=>build({shared:model.shared},selectPolicy),/shared policy/)
  assert.throws(()=>build(model,()=>'</script>'),/Unsafe portable script/)
})

test('The embedded code reproduces a shared decision, gate and multi-turn axis with no browser dependencies',async()=>{
  const begin=page.indexOf('<script>;(function(M){\n\'use strict\'\nconst assert=')
  assert.ok(begin>0)
  const code=page.slice(begin+8,page.indexOf('</script>',begin))
  assert.doesNotMatch(code,/node:|function synthesize|function fitGate|function withAdaptive/)
  const api=Object.create(M),turn=M.v1313Turn,initial=M.createExpedition(config)
  runInNewContext(code,{MV:api,structuredClone})
  assert.equal(M.v1313Turn,turn)
  assert.deepEqual(JSON.parse(key(api.v1313Model.weights.campaign)),model)
  assert.equal(await api.v1313Turn(initial,api.v1313Model,true,()=>false),null)
  const expected=reference(initial,model)
  assert.ok(expected.changes.includes('edit-axis')&&expected.changes.includes('edit-bond')&&
    expected.changes.includes('edit-army'))
  assert.equal(expected.run.round,4)
  assert.deepEqual(await replay(initial,api),expected.run)
  const fallback={...model,gate:false}
  api.v1313Model.weights.campaign=fallback
  const plain=reference(initial,fallback)
  assert.deepEqual(plain.changes,[])
  assert.notDeepEqual(plain.run,expected.run)
  assert.deepEqual(await replay(initial,api),plain.run)
  const state=structuredClone(initial)
  const driver=api.v1313Turn(state)
  api.v1313Carry(state,null)
  assert.equal(driver.next(state),null)
})

test('The actual HTML opens offline and issues the same commands as Node', {timeout:240000},async t=>{
  const dir=mkdtempSync(join(tmpdir(),'mistvale-campaign-player-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const path=join(dir,'test.html')
  writeFileSync(path,page,'utf8')
  const browser=await offline(t)
  if(!browser)return
  browser.setDefaultTimeout(120000)
  browser.setDefaultNavigationTimeout(120000)
  await browser.goto(pathToFileURL(path).href)
  await browser.waitForFunction(()=>globalThis.MV?.board?.s&&MV.board.scale>0)
  assert.equal(await browser.evaluate(()=>navigator.onLine),false)
  assert.deepEqual(await browser.evaluate(()=>MV.v1313Model.weights.campaign),model)
  const initial=await browser.evaluate(c=>MV.createExpedition(c),config)
  assert.deepEqual(await browser.evaluate(replay,initial),reference(initial,model).run)
})

test('The frozen offline experiment uses the actual learned model and matches live commands', {timeout:240000},async t=>{
  const frozen=frozenGate()
  assert.equal(portable({verify:true}).key,frozen.key)
  const browser=await offline(t)
  if(!browser)return
  browser.setDefaultTimeout(120000)
  await browser.goto(pathToFileURL(target).href)
  await browser.waitForFunction(()=>globalThis.MV?.board?.s&&MV.board.scale>0)
  assert.equal(await browser.evaluate(()=>navigator.onLine),false)
  assert.deepEqual(await browser.evaluate(()=>MV.v1313Model.weights.campaign),frozen.model)
  const initial=await browser.evaluate(c=>MV.createExpedition(c),{...config,seed:139,race:3})
  const expected=reference(initial,frozen.model,10)
  assert.ok(expected.changes.length,'Test must exercise a learned intervention')
  assert.deepEqual(await browser.evaluate(replay,{initial,until:10}),expected.run)
})

test('The shared offline player applies a real promotion and matches Node command by command', {timeout:240000},async t=>{
  const artifact=await import('../scripts/mistvale-evolution-campaign-shared.mjs')
  const frozen=frozenGate(),policy={shared:frozen.model.shared,gate:true}
  assert.equal(artifact.portable({verify:true}).key,frozen.key)
  const browser=await offline(t)
  if(!browser)return
  browser.setDefaultTimeout(120000)
  browser.setDefaultNavigationTimeout(120000)
  await browser.goto(pathToFileURL(artifact.target).href)
  await browser.waitForFunction(()=>globalThis.MV?.board?.s&&MV.board.scale>0)
  assert.equal(await browser.evaluate(()=>navigator.onLine),false)
  assert.deepEqual(await browser.evaluate(()=>MV.v1313Model.weights.campaign),policy)
  const initial=await browser.evaluate(c=>MV.createExpedition(c),{...config,seed:148,race:4})
  const expected=reference(initial,policy,8)
  assert.ok(expected.changes.includes('edit-promote'),'Expected a promotion intervention')
  assert.notDeepEqual(expected.run.orders,reference(initial,{...policy,gate:false},8).run.orders)
  assert.deepEqual(await browser.evaluate(replay,{initial,until:8}),expected.run)
})
