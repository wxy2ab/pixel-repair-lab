import {test} from 'node:test'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {join} from 'node:path'
import {offline} from './mistvale-browser.mjs'
import {fortKernel,pack,localView} from '../scripts/mistvale-evolution-cairn-port-fort.mjs'
import {lineup} from '../scripts/mistvale-evolution-cairn-port-fort-games.mjs'

test('Fort wraps the entire confirmed/keep driver and no persisting engine hook',()=>{
  const source=fortKernel()
  assert.match(source,/function installDelta\(/)
  assert.match(source,/function observer\(/)
  assert.match(source,/protect\(M,startFort\(/)
  assert.match(source,/finally\{mask.close\(\)\}/)
  assert.match(source,/spec.attack==='confirmed'/)
  assert.doesNotMatch(source,/\b(import|export|require|process|checkpoint|replay|winner)\b|\.(?:rng|seed)\b/)
})

test('ordinary game view keeps own records without modifying hidden enemy records',()=>{
  const s={fog:true,units:[{id:1}],gold:[17,88],commands:[{points:1},{points:2}],
    villages:{home:0,away:1},opened:true,taken:[0],eco:{forts:{away:{}},capitals:['a','b'],
    stocks:[{wood:7},{wood:10}],sites:[{side:1}],owners:[1],caches:[{id:'away'}]}}
  const map={spawns:[{side:1,type:'leader',id:'away'}],treasure:{id:'away'},loot:[{id:'away'}],
    economy:{plots:[{id:'away'}],villages:[{id:'home'},{id:'away'}],sources:[{id:'away'}]}}
  const api={v4Visible:t=>({...t}),mapOf:()=>map,explored:(v,p)=>p.id==='home',villageKey:p=>p.id}
  const copy=structuredClone(s),v=localView(api,s)
  assert.deepEqual(s,copy)
  assert.deepEqual(v.gold,[17,0])
  assert.equal(v.commands[1].points,0)
  assert.deepEqual(v.eco.capitals,['a',null])
  assert.equal(v.eco.stocks[1].wood,0)
  assert.deepEqual(v.villages,{home:0})
  assert.deepEqual(v.eco.forts,{})
  assert.deepEqual(v.eco.sites,[null])
  assert.deepEqual(v.eco.owners,[-1])
  assert.equal(v.opened,false)
  assert.deepEqual(v.taken,[])
})

test('frozen Fort HTML can play the first turn of all three ordinary expeditions offline',async t=>{
  const bundle=pack(true),db=lineup()
  const tab=await offline(t)
  if(!tab)return
  tab.setDefaultTimeout(120000)
  await tab.goto(pathToFileURL(join(bundle.folder,bundle.receipt.file)).href)
  await tab.waitForFunction(()=>globalThis.MV?.board?.s&&MV.board.scale>0)
  for(const {map} of db.entries){
    const lengths=await tab.evaluate(async config=>{
      const M=globalThis.MV
      if(navigator.onLine)throw Error('Network available')
      const {races,...scenario}=config
      const s=M.createExpedition({...scenario,race:races[0],length:1,difficulty:2,neutral:'off',frontier:'off'})
      if(s.ffaId||!M.v7Supported(s))throw Error('Expected a normal large expedition')
      const keys=['mapOf','scenarioMap','moves','wildAt','wildUnits']
      const originals=keys.map(k=>M[k])
      const turn=await M.v1313Turn(s,M.v1313Model,true,()=>true)
      for(let i=1;i<=512;i++){
        const a=turn.next(s)
        if(keys.some((k,j)=>M[k]!==originals[j]))throw Error('Stale board overlay')
        if(!a||!M.act(s,a))throw Error('Illegal order '+JSON.stringify(a))
        if(a.kind==='end')return [i,s.gold.length]
      }
      throw Error('Unbounded turn')
    },map.config)
    assert.ok(lengths[0]>1)
    assert.equal(lengths[1],map.config.sides)
    t.diagnostic('Map '+map.i+' ordinary first turn commands '+lengths[0])
  }
})
