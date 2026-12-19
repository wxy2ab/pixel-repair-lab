import assert from 'node:assert/strict'
import test from 'node:test'
import {summarize} from '../scripts/mistvale-evolution-reactive-stats.mjs'

const row=(stage,i,players,stream,baseline,recipe,learned,changed)=>({
  stage,i,players,stream,baseline:!!baseline,recipe:!!recipe,learned:!!learned,changed:!!changed
})

test('All three differences use paired observations and remain stable in any input order',()=>{
  const rows=[
    row(4,0,2,7,0,1,1,0),row(4,0,2,8,0,0,1,1),
    row(5,0,3,7,1,1,0,1),row(5,0,3,8,1,0,0,0),
    row(6,0,4,7,0,0,1,1),row(6,0,4,8,1,1,1,1),
    row(6,1,4,7,0,1,1,0),row(6,1,4,8,0,0,0,0)
  ].map(r=>Object.freeze(r))
  const x=summarize(Object.freeze(rows))
  assert.deepEqual(summarize(rows.toReversed()),x)
  assert.deepEqual([x.maps,x.games,x.streams,x.firstStream,x.lastStream],[4,8,2,7,8])
  assert.deepEqual([x.changed,x.changeRate],[4,.5])
  assert.deepEqual(x.wins,{baseline:3,recipe:4,learned:5})
  assert.deepEqual(x.rates,{baseline:3/8,recipe:.5,learned:5/8})
  const counts=({net,gained,lost,deltaPP})=>[net,gained,lost,deltaPP]
  assert.deepEqual(counts(x.learnedVsRecipe),[1,2,1,12.5])
  assert.deepEqual(counts(x.recipeVsBaseline),[1,2,1,12.5])
  assert.deepEqual(counts(x.learnedVsBaseline),[2,4,2,25])
  const {2:duel,3:three,4:four}=x.byPlayers
  assert.equal(duel.maps,1)
  assert.equal(duel.learnedVsRecipe.ci95PP,null)
  assert.deepEqual(counts(three.learnedVsBaseline),[-2,0,2,-100])
  assert.equal(four.maps,2)
  assert.deepEqual(four.learnedVsRecipe.ci95PP,[0,50])
  assert.equal(four.games,4)
  assert.equal(four.changeRate,.5)
})

test('Repeating identical streams never narrows the interval for a fixed set of maps',()=>{
  const one=Array.from({length:12},(_,i)=>row(6,i,3,1,i%2,i%2,!(i%2),true))
  const many=one.flatMap(r=>Array.from({length:30},(_,k)=>({...r,stream:k+1})))
  const a=summarize(one),b=summarize(many)
  assert.deepEqual(a.learnedVsRecipe,{gained:6,lost:6,net:0,deltaPP:0,ci95PP:[-50,50]})
  assert.equal(b.learnedVsRecipe.gained,180)
  assert.equal(b.learnedVsRecipe.lost,180)
  assert.deepEqual(b.learnedVsRecipe.ci95PP,a.learnedVsRecipe.ci95PP)
  assert.deepEqual(b.learnedVsBaseline.ci95PP,a.learnedVsRecipe.ci95PP)
  assert.deepEqual(b.recipeVsBaseline.ci95PP,[0,0])
  assert.deepEqual(b.byPlayers[3].learnedVsRecipe,b.learnedVsRecipe)
})

test('Each map stays paired across all streams, even when individual results disagree',()=>{
  const rows=Array.from({length:12},(_,i)=>[
    row(6,i,2,1,0,1,0,1),row(6,i,2,2,0,0,1,1)
  ]).flat()
  const x=summarize(rows)
  assert.deepEqual(x.learnedVsRecipe,{gained:12,lost:12,net:0,deltaPP:0,ci95PP:[0,0]})
  assert.deepEqual(x.recipeVsBaseline.ci95PP,[50,50])
  assert.deepEqual(x.learnedVsBaseline.ci95PP,[50,50])
})

test('Reject repeated, missing, malformed or inconsistent paired records',()=>{
  const a=row(4,0,2,1,0,1,0,1),b={...a,stream:2}
  for(const rows of [null,[],Array(1),[null]])assert.throws(()=>summarize(rows),assert.AssertionError)
  assert.throws(()=>summarize([a,{...a,learned:true}]),/Repeated stream/)
  assert.throws(()=>summarize([a,{...b,players:4}]),/Inconsistent player count/)
  assert.throws(()=>summarize([a,{...b,stream:3}]),/Incomplete streams/)
  assert.throws(()=>summarize([a,b,{...a,i:1}]),/Incomplete streams/)
  assert.throws(()=>summarize([a,b,{...b,i:1},{...a,i:1,stream:3}]),/Incomplete streams/)
  assert.throws(()=>summarize([{...a,changed:false}]),/Unchanged play/)
  for(const patch of [{stage:0},{stage:1.5},{i:-1},{i:'0'},{players:1},{players:5},{players:'3'},
    {stream:0},{stream:NaN},{stream:1.2},{stream:2**32},{baseline:1},{recipe:undefined},
    {learned:null},{changed:'false'}]){
    assert.throws(()=>summarize([{...a,...patch}]),assert.AssertionError)
  }
})
