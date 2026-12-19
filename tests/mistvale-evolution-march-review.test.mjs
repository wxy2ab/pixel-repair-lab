import test from 'node:test'
import assert from 'node:assert/strict'
import {checkMaps,mergeSeat,grade,compare} from '../scripts/mistvale-evolution-march-review.mjs'
import {totals} from '../scripts/mistvale-evolution-march-alerts.mjs'

function batch(index){
  return Array.from({length:36},(_,k)=>{
    const players=2+k%3,i=index*36+k
    return Array.from({length:players},(_,seat)=>({i,players,seat,terrain:i.toString(16).padStart(64,'0')}))
  }).flat()
}
test('a batch keeps all seats and excludes fitted and prior terrains even with new map numbers',()=>{
  const a=batch(17),b=batch(18),used=new Set()
  checkMaps(17,a,used)
  checkMaps(18,b,used)
  assert.equal(used.size,72)
  assert.throws(()=>checkMaps(17,a,new Set([a[0].terrain])),/Repeated terrain/)
  for(const edit of [
    xs=>xs.pop(),
    xs=>xs[0].seat=1,
    xs=>xs[1].terrain=xs[2].terrain,
    xs=>xs[0].terrain=xs[1].terrain=xs[2].terrain
  ]){
    const bad=structuredClone(a)
    edit(bad)
    assert.throws(()=>checkMaps(17,bad,new Set()))
  }
})

function result(hash,winner,seat){
  return {hash,win:winner===seat,winner,timeout:false,rounds:20,losses:5,actions:100}
}
test('same map id does not permit a seat swap, anchor change or divergent terminal for identical commands',()=>{
  const seat=0,r={id:'dev-17-612',...batch(17)[0]},control=result('s',0,seat)
  const {winner,...shared}=control
  const book={...r,group:'dev-17',shared,link:'book'}
  const a={...r,j:0,link:'first',results:{control,trial:result('a',1,seat)}}
  const b={...r,j:0,link:'march',results:{control,trial:result('b',0,seat)}}
  assert.equal(mergeSeat(book,0,a,b).results.march.win,true)
  assert.throws(()=>mergeSeat(book,0,a,{...b,seat:1}))
  assert.throws(()=>mergeSeat(book,1,a,b))
  assert.throws(()=>mergeSeat({...book,shared:{...shared,losses:6}},0,a,b))
  assert.throws(()=>mergeSeat(book,0,a,{...b,results:{...b.results,trial:{...control,rounds:19}}}))
})

test('opening alert is scored on the correct side, both endpoints and the observer clock',()=>{
  const info={id:'616/2',i:616,seat:2,players:3,terrain:'t'}
  const from={x:11,y:10},to={x:9,y:10}
  const event={offset:30,round:13,actor:0,defender:2,from,to,kind:'attack'}
  const hit={side:1,own:to,foe:from,step:4}
  const call={offset:10,round:10,base:{chance:.6,zones:[{...hit,side:2},{...hit,foe:{x:0,y:1}},hit]},
    march:{chance:.6,zones:[hit]}}
  const r=grade(info,call,event)
  assert.deepEqual([r.base,r.march,r.actual.step],[3,1,3])
  const miss=grade(info,call,{...event,round:16})
  assert.deepEqual([miss.actual,miss.base,miss.march],[null,0,0])
  const early=grade(info,call,{...event,round:12})
  const t=totals([r,miss,early,grade(info,null,event)])
  assert.deepEqual([t.seats,t.called,t.withinFive,t.inWindow,t.gained,t.march.top,t.allFive.march.top],[4,3,2,1,1,1,2])
  assert.throws(()=>grade(info,{...call,march:{...call.march,chance:.9}},event))
})

test('all seats count once in live play and twice in both offline cost budgets',()=>{
  const rows=[0,1].map(seat=>({i:612,players:2,seat,results:{
    shared:result('s',0,seat),first:result('f',1,seat),march:result('m',0,seat)
  }}))
  const {live,offline}=compare(rows)
  assert.equal(live.all.games,2)
  assert.equal(live.all.arms.first.wins,1)
  assert.equal(live.all.pairs.marchVsFirst.gained,1)
  assert.equal(live.all.pairs.marchVsFirst.lost,1)
  for(const arm of ['first','march']){
    assert.equal(offline.costs[arm].games,4)
    assert.equal(offline.costs[arm].actions,400)
  }
  assert.equal(offline.stats.all.arms.first.wins,2)
  assert.equal(offline.stats.all.arms.march.wins,1)
  assert.throws(()=>compare(rows.slice(1)),/Incomplete seat/)
})
