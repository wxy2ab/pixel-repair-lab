import test from 'node:test'
import assert from 'node:assert/strict'
import {prefix} from '../scripts/mistvale-evolution-inlet-sixth-data.mjs'
import {fit,select,choose,summary} from '../scripts/mistvale-evolution-inlet-sixth-model.mjs'
import {split,train,report} from '../scripts/mistvale-evolution-inlet-sixth-fit.mjs'

const map=(index,i=index)=>[0,1].map(seat=>{
  const y=win=>({win,timeout:false,hash:String(win)})
  return {index,i,seat,players:2,frames:{5:{x:{round:5,players:2}},6:{x:{round:6,players:2}}},
    events:{late:{action:'buy/crystal'},relief:{action:'train/flurry'}},
    results:{base:y(false),late:y(true),relief:y(false),raid:y(false),needle:y(false)}}
})

test('only alternatives sharing the same past, terrain and combat stream qualify',()=>{
  const early=[0,5,{kind:'end'}],before=[1,6,{kind:'move'}]
  const base={trace:[early,before],terrain:'a',combat:1,repairs:[]}
  const action={kind:'economy',op:'train',type:'flurry'}
  const alt={...base,trace:[early,[1,6,action]]}
  assert.deepEqual(prefix(base,alt,1,1),{diff:1,action:'train/flurry'})
  for(const change of [{terrain:'b'},{combat:3},{trace:[before,[1,6,action]]},{trace:[early,[0,6,action]]},
    {trace:[early,[1,5,action]]},{repairs:[1]}])assert.throws(()=>prefix(base,{...alt,...change},1,1))
})

test('a terrain stays in one split and includes every seat',()=>{
  assert.throws(()=>split([...map(200,1),...map(201,1)]))
  assert.throws(()=>split(map(200).slice(0,1)))
  assert.throws(()=>fit(map(201),6,'group'))
  assert.throws(()=>select([fit(map(200),6,'group')],map(205)))
})
test('changing held-out outcomes does not alter either frozen model',()=>{
  const parts=split([...map(200),...map(201),...map(205)])
  const fitted=train(parts)
  const r=report(parts.hold,fitted)
  assert.equal(r.results.sixth.all.rescued,2)
  for(const t of parts.hold)t.results.late={win:false,timeout:true,hash:'timeout'}
  assert.deepEqual(train(parts),fitted)
  assert.equal(report(parts.hold,fitted).results.sixth.all.timeout,2)
  assert.equal(choose(fitted.models[6],null),'base')
  assert.throws(()=>choose(fitted.models[6],parts.hold[0].frames[5].x))
})
test('the live selector is sensitive to current signals without a map or label',()=>{
  const rows=Array.from({length:20},(_,j)=>map(184,j)).flat()
  for(const t of rows){
    t.frames[6].x.city=t.seat
    if(t.seat)[t.results.late,t.results.base]=[t.results.base,t.results.late]
  }
  const m=fit(rows,6,'local')
  assert.equal(choose(m,{players:2,round:6,city:0}),'late')
  assert.equal(choose(m,{players:2,round:6,city:1}),'base')
})
test('timeout losses, rescues and routes are kept separate',()=>{
  const rows=map(205)
  rows[1].results.base=rows[1].results.late
  rows[1].results.late={hash:'timeout',timeout:true,win:false}
  const r=summary(rows,()=> 'late')
  assert.deepEqual([r.all.maps,r.all.seats,r.all.rescued,r.all.dropped,r.all.loss,r.all.timeout],[1,2,1,1,0,1])
  assert.deepEqual(r.routes.late,r.events['buy/crystal'])
})
