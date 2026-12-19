// No matches and no policy outcomes. These tests use only the geometry seal,
// policy source, and invented traces for integrity checks.
import assert from 'node:assert/strict'
import test from 'node:test'
import {join} from 'node:path'
import {digest,read} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {home,manifest,validate} from '../scripts/mistvale-evolution-detach-eval-maps.mjs'
import {jobs,paired,repeatNeeded,evaluate,sources,waitForSeal} from '../scripts/mistvale-evolution-detach-eval-trial.mjs'

test('development batches are fresh, balanced and all leader seats are predeclared',()=>{
  const {key,data}=manifest(),old=new Set(read(join(home,'excluded.json')))
  assert.equal(key,'71f089327f2be2822a0158bd824c9995c05eb64972cdd5fd654bb563ee6a3547')
  assert.equal(old.size,11796)
  const tasks=jobs(data.maps)
  assert.equal(tasks.length,108)
  for(const m of data.maps){
    assert.ok(m.seed>=0x80000000&&m.seed<0xc0000000&&!old.has(m.terrain))
    assert.deepEqual(tasks.filter(t=>t.i===m.i).map(t=>t.seat),
      m.victory==='leaders'?Array.from({length:m.players},(_,i)=>i):[])
  }
  const duplicate=structuredClone(data.maps)
  duplicate[1].terrain=duplicate[0].terrain
  assert.throws(()=>validate(duplicate,old))
  assert.throws(()=>validate(data.maps,old.add(data.maps[0].terrain)))
  assert.throws(()=>jobs([...data.maps,...data.maps]))
})

test('driver binding includes indirect source dependencies',()=>{
  const files=sources('mistvale-evolution-relief-public.mjs')
  const keys=new Map(files)
  assert.ok(keys.has('mistvale-evolution-relief-axis.mjs'))
  assert.ok(keys.has('mistvale-evolution-relief-mask.mjs'))
  assert.ok(keys.has('mistvale-evolution-outrider-column.mjs'))
  assert.equal(keys.size,files.length)
  assert.throws(()=>sources('../not-a-driver.mjs'))
  const active=new Map(sources())
  for(const n of ['detach-policy','detach-lanes','maneuver-stage','relief-mask','contact-field'])
    assert.ok(active.has('mistvale-evolution-'+n+'.mjs'),n)
})

test('the candidate join waits for the independent control seal',async()=>{
  let waiting=0
  await waitForSeal(()=>waiting>=3,async()=>{waiting++})
  assert.equal(waiting,3)
  await waitForSeal(()=>true,assert.fail)
})

test('reject opponent-first divergence, truncation and changed random stream',()=>{
  const map={terrain:'a'},result={winner:0,reason:'eliminate'}
  const base={combat:123,terrain:'a',trace:[[0,1,{kind:'end'}],[1,1,{kind:'attack'}]],result,hash:'x',repairs:[]}
  const alt={...base,trace:[base.trace[0],[1,1,{kind:'move'}]],hash:'y'}
  assert.equal(paired(map,base,base,1),null)
  assert.equal(paired(map,base,alt,1).offset,1)
  assert.throws(()=>paired(map,base,alt,0))
  assert.throws(()=>paired(map,base,{...base,trace:base.trace.slice(1)},1))
  assert.throws(()=>paired(map,base,{...base,combat:999},1))
  assert.throws(()=>paired(map,base,{...base,result:{...result,winner:1}},1))
  assert.equal(repeatNeeded(false,base,alt),false)
  assert.ok(repeatNeeded(true,base,alt))
  assert.ok(repeatNeeded(false,base,{...alt,result:{...result,winner:1}}))
  assert.ok(repeatNeeded(false,base,{...alt,result:{...result,reason:'timeout'}}))
  assert.ok(repeatNeeded(false,{...base,repairs:[{}]},alt))
})

test('inactive elimination seats cannot introduce gains or extra trials',()=>{
  const rows=Array.from({length:72},(_,i)=>{
    const players=2+i%3,active=i%2===0
    return Array.from({length:players},(_,seat)=>{
      const staged={win:seat===0,timeout:false,hash:'base-'+i}
      return {i,index:49+Math.floor(i/36),players,seat,terrain:digest(i),
        victory:active?'leaders':'eliminate',trial:active?'link':null,
        results:{staged,detach:active&&seat===1?{...staged,hash:'detach-'+i,win:true}:staged}}
    })
  }).flat()
  const result=evaluate(rows,'test')
  assert.equal(result.leaders.all.games,108)
  assert.equal(result.leaders.all.maps,36)
  assert.equal(result.all.all.games,216)
  assert.equal(result.leaders.all.pairs.detachVsStaged.net,36)
  assert.equal(result.all.all.pairs.detachVsStaged.net,36)
  assert.throws(()=>evaluate(rows.slice(1),'test'))
  rows.find(t=>!t.trial).trial='extra'
  assert.throws(()=>evaluate(rows,'test'))
})
