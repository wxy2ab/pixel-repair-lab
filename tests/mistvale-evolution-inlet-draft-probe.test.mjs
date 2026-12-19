import test from 'node:test'
import assert from 'node:assert/strict'
import {features,label,fit,methods,predict,choose} from '../scripts/mistvale-evolution-inlet-draft-probe-model.mjs'
import {load,validate,folds,summarize,select} from '../scripts/mistvale-evolution-inlet-draft-probe.mjs'

function panel(index,players=2){
  const publicFields=overrides=>new Proxy(overrides,{get:(o,k)=>o[k]??0})
  return Array.from({length:players},(_,seat)=>{
    const y=winner=>({win:winner===seat,winner,hash:'h'+winner,timeout:winner===null})
    const x=round=>publicFields({round,players,actions:1,team:round+2,rich:2})
    return {index,i:index,terrain:'map'+index,seat,race:seat,rule:'leaders',invest:x(1),
      enlist:{x:x(5),stats:publicFields({})},results:{base:y(0),guild:y(1),line:y(null)}}
  })
}
test('the loader rejects any request outside the authorized interval before reading',()=>{
  let touched=false
  const read=()=>{touched=true}
  for(const [lo,hi] of [[183,200],[184,205],[205,210],[200,184],[184,200.5]])
    assert.throws(()=>load(lo,hi,read))
  assert.equal(touched,false)
  assert.throws(()=>fit(panel(201),'rules'))
  assert.throws(()=>validate(panel(205)))
})
test('folds retain all seats together and forward fits never see a later map',()=>{
  const rows=Array.from({length:17},(_,i)=>panel(184+i,2+i%3)).flat()
  const tests=folds(rows,false)
  assert.equal(tests.length,5)
  assert.deepEqual(tests.flatMap(t=>t.held),rows)
  for(const f of [...tests,...folds(rows,true)]){
    const ids=new Set(f.held.map(t=>t.terrain))
    assert.ok(f.train.every(t=>!ids.has(t.terrain)))
  }
  for(const f of folds(rows,true))assert.ok(f.train.every(t=>t.index<f.lo))
  assert.throws(()=>folds([...rows,...panel(201)],true))
  assert.throws(()=>validate(rows.slice(1)))
  const bad=panel(185)
  bad[1].index=189
  assert.throws(()=>validate(bad))
  assert.throws(()=>validate([...panel(184),...panel(185).map(t=>({...t,terrain:'map184'}))]))
})
test('the model sees only public fields, with no replay prefix, candidate label or map identity',()=>{
  const rows=panel(184),r=rows[0]
  const forbidden=()=>assert.fail('read a hidden field')
  const clean={invest:r.invest,enlist:{x:r.enlist.x,stats:r.enlist.stats,get prefix(){return forbidden()}},
    rule:r.rule,race:r.race,get results(){return forbidden()},get i(){return forbidden()},get grid(){return forbidden()}}
  for(const k of methods){
    const m=fit(rows,k)
    assert.deepEqual(predict(m,clean),predict(m,r))
    assert.ok(features(r,k).every(Number.isFinite))
  }
  const old=features(r,'growth'),plain=features(r,'opening')
  r.enlist.x.team++
  assert.notDeepEqual(features(r,'growth'),old)
  assert.deepEqual(features(r,'opening'),plain)
})
test('paired labels distinguish timeout from a loss and the optional veto can abstain',()=>{
  const rows=panel(184)
  assert.deepEqual(label(rows[0].results),[-1,0,-1,1])
  assert.deepEqual(label(rows[1].results),[1,0,0,1])
  assert.equal(choose([.025,0,0,0]),'base')
  assert.equal(choose([.20,.02,.16,0]),'guild')
  assert.equal(choose([.20,.02,.16,0],true),'line')
  assert.equal(choose([.20,.02,.16,.02],true),'base')
})
test('paired rates weight terrain equally and count rescues and dropped wins separately',()=>{
  const rows=[...panel(184),...panel(185,4)]
  const items=rows.map(t=>({t,y:label(t.results),scores:Object.fromEntries(
    methods.map(k=>[k,t.index===184?[0,0,1,0]:[1,0,0,0]]))}))
  const r=summarize(items),v=r.models.growth.policy
  assert.deepEqual([r.maps,r.seats,v.wins,v.rescued,v.lost,v.timeouts],[2,6,1,1,2,2])
  assert.deepEqual([v.mapWinDelta,v.mapTimeoutDelta],[-.25,.5])
  assert.equal(select(r,r).positive,false)
})
