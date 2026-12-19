import test from 'node:test'
import assert from 'node:assert/strict'
import {play,train,arms,examples,pair,families} from '../scripts/mistvale-evolution-inlet-bourse-model.mjs'
import {select} from '../scripts/mistvale-evolution-inlet-grid-player.mjs'

const result=(k,win)=>({hash:k,win,timeout:false,rounds:21,losses:5})
function sample(index,actions=1,winner='caravan',city=1){
  const x={actions,city,rich:2,fog:0,free:2}
  return {index,i:index*2+city,group:families[index%families.length],continuation:'base',
    windows:{invest:{x},enlist:{x}},results:Object.fromEntries(arms.map(k=>[k,result(k,k===winner)])),
    film:Object.fromEntries(arms.map(k=>[k,{fallen:0}]))}
}
test('one map or a single batch cannot switch the opening',()=>{
  const one=sample(4)
  const m=train(Array(80).fill(one),5)
  assert.equal(play(m,one.group,one.windows).active,'base')
  assert.throws(()=>train([one],4))
})
test('shared slot effect crosses victory rules but respects budget and local reversals',()=>{
  const days=Array.from({length:10},(_,i)=>i)
  const history=days.flatMap(i=>[sample(i),sample(i,1,'base',0)])
  const model=train(history,11)
  for(const g of families){
    assert.equal(play(model,g,sample(11).windows).active,'caravan')
    assert.equal(play(model,g,sample(11,2).windows).active,'base')
    assert.equal(play(model,g,sample(11,1,'base',0).windows).active,'base')
  }
})
test('round one cannot inspect turn five, and a winning continuation keeps its credit',()=>{
  const rows=[0,1,2,3,4].map(i=>sample(i))
  const m=train(rows,5)
  const windows={invest:rows[0].windows.invest,get enlist(){throw Error('future')}}
  assert.equal(play(m,families[0],windows).active,'caravan')
  for(const t of rows){t.continuation='guild';t.results.guild.win=true}
  const next=train(rows,5)
  assert.equal(select(next.player,families[0],'invest',windows.invest.x),'base')
  assert.equal(play(next,families[0],rows[0].windows).active,'guild')
})
test('search reads only the paid games and one first trial',()=>{
  const ts=[0,1,2,3].map(i=>sample(i)),history=examples(ts,4)
  assert.throws(()=>examples(ts,3))
  for(const active of arms){
    const ctx={index:4,active,group:families[0],x:ts[0].windows.invest.x}
    const reads=[]
    const {tried}=pair(history,ctx,k=>{reads.push(k);return ts[0].results[k]})
    assert.deepEqual(reads,[...new Set([active,'base']),tried[0]])
    assert.equal(new Set([active,...tried]).size,3)
    assert.ok(!tried.includes('base'))
    assert.throws(()=>pair(history,{...ctx,index:2},()=>assert.fail('future')))
  }
})
