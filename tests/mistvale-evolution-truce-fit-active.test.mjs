import test from 'node:test'
import assert from 'node:assert/strict'
import {split,exact} from '../scripts/mistvale-evolution-truce-fit-source.mjs'
import {cells,estimate,rank,requests,shortlist} from '../scripts/mistvale-evolution-truce-fit-active.mjs'
import {decision,outcome} from '../scripts/mistvale-evolution-truce-fit-forward.mjs'

const props=[{id:'a'},{id:'b'},{id:'c'}]
function build(){
  return Array.from({length:30},(_,i)=>{
    const sides=2+i%3,win=i<12
    const yes={trigger:{round:5},known:null}
    return {id:'map'+i,seed:100+i,sides,base:{win,timeout:false,score:win?1:-1},
      candidates:{a:{...yes},b:sides===4&&win?{}:{...yes},c:sides===2?{...yes}:{}}}
  })
}
function label(r,samples){
  const base=samples.find(t=>t.id===r.id).base
  return {...r,base,outcome:base}
}
test('Precommitted local positions separate all sides, stages and opponents',()=>{
  const jobs=Array.from({length:36},(_,i)=>({i,rival:'champion',config:{sides:i%3+2}}))
  jobs[0].rival='previous'
  const a=split(jobs.toReversed(),'fit'),b=split(jobs,'holdout')
  assert.equal(a.length,15);assert.equal(b.length,12)
  assert.equal(new Set([...a,...b]).size,27)
  assert.ok(a.every(x=>x.i>0))
  assert.throws(()=>split(jobs.slice(0,20),'holdout'))
})
test('Old labels match only the same natural first edit, exact menu and unedited prefix',()=>{
  const trigger={offset:7,prefix:'h',round:8,from:'guard',to:'battery',choice:1}
  const options=[{name:'guard',x:{foo:0}},{name:'battery',x:{foo:1}}]
  const t={...trigger,kind:'strategy',naturalIndex:0,parent:-1,b:options[0],a:options[1],after:{win:true}}
  const check=(...trials)=>exact({trials},{options},trigger)
  assert.equal(check({...t,parent:0},{...t,offset:8},{...t,prefix:'other'},{...t,choice:2}),null)
  assert.deepEqual(check(t),t.after)
  assert.throws(()=>check({...t,a:{...t.a,x:{}}}))
  assert.throws(()=>check(t,{...t,after:{win:false}}))
})
test('Stratification ignores branch labels and prior observed status; no repeated requests',()=>{
  const xs=build(),s=shortlist(xs,props)
  assert.deepEqual(s.ids,['a','b'])
  const before=requests(s,xs,1)
  assert.equal(before.length,11)
  const after=requests(s,xs,2)
  assert.equal(new Set([...before,...after].map(t=>t.id+t.candidate)).size,22)
  for(const t of xs)t.candidates.a.known={win:!t.base.win}
  assert.deepEqual(shortlist(xs.toReversed(),props),s)
  assert.deepEqual(requests(s,xs,1).map(t=>t.id),before.map(t=>t.id))
  assert.deepEqual(cells(xs,'b').find(t=>t.sides===4&&t.win),{sides:4,win:true,root:4,active:0,ids:[]})
})
test('Restore population weights, leave inactive controls in denominator, reject missing and duplicated samples',()=>{
  const xs=build(),s=shortlist(xs,props)
  const labels=requests(s,xs,1).map(t=>label(t,xs))
  const g=cells(xs,'a'),a=labels.filter(t=>t.candidate==='a')
  a[0].outcome={win:false,timeout:false,score:-1}
  a[1].outcome={win:true,timeout:false,score:1}
  const t=estimate(g,a)
  assert.equal(t.projected.gain,6)
  assert.equal(t.projected.loss,4)
  assert.equal(t.projected.delta,.066667)
  assert.equal(t.projected.roots,30)
  assert.throws(()=>estimate(g,a.slice(1)))
  assert.throws(()=>estimate(g,[...a,a[0]]))
  assert.equal(rank(s,labels)[0].id,'a')
})
test('Untriggered assignment must remain a complete original outcome',()=>{
  const base={hash:'same',win:false}
  const t={row:{root:base,terrain:'hash'},job:{seat:1}}
  const z=outcome(t,null,null)
  assert.equal(z.candidate,base)
  assert.throws(()=>outcome(t,{round:5},null))
})
test('Screen only; a faster win does not excuse regressions',()=>{
  const row={net:2,changed:8,extraTimeouts:0,slow:false,gate:{scoreDelta:.1}}
  assert.equal(decision(row,12),'independent-training-replication')
  assert.equal(decision({...row,extraTimeouts:1},12),'retire-and-refill')
  assert.equal(decision({...row,slow:true},12),'retire-and-refill')
  assert.equal(decision(row,3),'expand-independent-training-coverage')
  assert.equal(decision({...row,net:0},12),'obtain-more-training-labels')
})
