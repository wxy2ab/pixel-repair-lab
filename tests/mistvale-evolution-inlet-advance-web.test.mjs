import test from 'node:test'
import assert from 'node:assert/strict'
import {pack} from '../scripts/mistvale-evolution-inlet-advance-web-bundle.mjs'
import {check,offline} from '../scripts/mistvale-evolution-inlet-advance-web-check.mjs'

test('offline, injectable controllers delegate unsupported turns to the host',async()=>{
  const {js,bytes}=await pack(true)
  assert.ok(bytes<40000)
  const api=offline(js)
  assert.deepEqual(Object.keys(api).sort(),['launch','player'])
  assert.ok(Object.isFrozen(api))
  const never=()=>assert.fail('Unexpected model or host call')
  const heads=new Proxy({},{get:never})
  const base=v=>({next:w=>({round:v.round,seat:w.seat})})
  for(const start of [api.launch(heads),api.player(heads,never)]){
    const run=start({}, {notify:never},base,never)
    for(const v of [{round:5,seat:2,config:{sides:3}},
      {round:15,seat:0,config:{sides:2,victory:'leaders',townLimits:{actions:1}}}]){
      assert.deepEqual(run(v).next(v),{round:v.round,seat:v.seat})
    }
  }
})

test('real protected SEARCH frames yield the archived native actions in the offline VM',async()=>{
  const {commands,rows}=await check(true)
  assert.equal(rows.length,36)
  assert.equal(commands,137)
  const pair=new Map()
  for(const {i,kind,arm,actions} of rows){
    if(arm==='base')assert.deepEqual(actions,[])
    if(actions.length)pair.set(kind+'/'+arm,true)
    if(arm==='sprint'||arm==='together'){
      const twin=rows.find(t=>t.i===i&&t.kind!==kind&&t.arm===arm)
      assert.deepEqual(actions,twin.actions)
    }
  }
  for(const label of ['player/together','player/sprint','launch/sortie','launch/escort','launch/together','launch/sprint'])
    assert.ok(pair.has(label))
  assert.deepEqual([...new Set(rows.flatMap(t=>t.actions.map(a=>a.kind)))].sort(),
    ['attack','economy','move','order','use'])
})
