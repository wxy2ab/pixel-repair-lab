import test from 'node:test'
import assert from 'node:assert/strict'
import {create,train,candidates,exportPlayer,features,calibration,credit,select,names,advantage} from '../scripts/mistvale-evolution-inlet-lance-pair-policy.mjs'
import {simulate,cautious} from '../scripts/mistvale-evolution-inlet-lance-pair-budget.mjs'
import {allocate,advance,compact,lockDecisions} from '../scripts/mistvale-evolution-inlet-lance-pair-allocate.mjs'
import {state as allocation} from '../scripts/mistvale-evolution-inlet-lance-pool.mjs'
import {ready} from '../scripts/mistvale-evolution-inlet-lance-pair-replay.mjs'
import {create as curve,fit,chance} from '../scripts/mistvale-evolution-inlet-lance-curve.mjs'
import {freeze,pages} from '../scripts/mistvale-evolution-inlet-lance-routing-study.mjs'
import {paired} from '../scripts/mistvale-evolution-inlet-lance-pair-study.mjs'
import {digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
const eq=assert.deepEqual
const frozen=freeze(),{rows,views}=pages(frozen,9).next().value,i=rows.findIndex(t=>t.c.slots)
const v={incumbent:'base',c:rows[i].c,x:views[i].x}
const loss={win:false,timeout:false,rounds:17,losses:10,actions:100,hash:'a'}
const win={win:true,timeout:false,rounds:15,losses:8,actions:110,hash:'b'}

test('Public pairing cannot read private fields or the terminal labels',()=>{
  const forbidden=()=>{throw Error('Private field')}
  const view=structuredClone(v)
  for(const o of [view,view.x,view.c])for(const key of ['seed','rng','map','results','i','hash','orders'])
    Object.defineProperty(o,key,{get:forbidden})
  eq(features(view),features(v))
  const w=exportPlayer(create(v))
  eq(candidates(w,view),candidates(w,v))
  assert.throws(()=>features({...view,x:{}}))
})
test('One non-parent pair gives one directed contrast, without imputing missing losses',()=>{
  const m=create(v)
  eq(advantage(win,loss),-advantage(loss,win))
  const old=exportPlayer(m)
  for(let k=0;k<45;k++)train(m,v,{guild:win,line:loss})
  for(const t of Object.values(m))eq(t.filter(z=>z.count).map(z=>z.count),[45])
  const r=candidates(exportPlayer(m),v)
  eq(r.choices.mean,'guild')
  eq(r.choices.guard,'guild')
  assert.ok(Math.abs(Object.values(r.mean).reduce((s,z)=>s+z,0))<1e-10)
  eq(candidates(old,v).choices.guard,'base')
})
test('Calibration learns from observed alternatives only and cannot revise a locked decision',()=>{
  const cal=calibration(),choices=Object.fromEntries(names.map(k=>[k,k==='quota'?'line':'guild']))
  const initial=select(cal,v,choices)
  credit(cal,v,choices,{base:loss,line:win})
  eq(initial.arm,'base')
  eq(select(cal,v,choices),{arm:'line',leader:'quota'})
  eq(cal.cells.all.rules.n,0)
  eq(cal.cells.all.quota.gain,1)
})
test('A censored game cannot disclose victory or exceed the remaining budget',()=>{
  const q=simulate('base',loss,()=> 'line',()=>({actions:201,get win(){throw Error('Future outcome')}}))
  eq([q.spent,q.cap,q.hit,q.win,q.route[0].complete],[200,200,0,false,false])
  const r=simulate('base',loss,seen=>seen.line?'guild':'line',a=>a==='line'?win:{...win,actions:90,losses:7})
  eq([r.spent,r.hit,r.second],[200,1,true])
})
test('Timeout veto and cost curve use public inputs and paid outcomes only',()=>{
  const o={vector:{line:[.1],guild:[.02]}}
  eq(cautious(v,o,{auto:'line',old:'guild'}),'guild')
  const m=curve()
  fit(m,v,{base:loss,line:win})
  const h=m.rescue.line
  assert.ok(h.W.slice(0,4).every(w=>w.every(z=>z===0)))
  assert.ok(h.W[4].some(z=>z!==0))
  eq(Object.keys(m.rescue),['line'])
  const odds=[0,.3,.6,.9,1.2,1.5,2].map(t=>chance({W:[[.5],[.4],[.45],[.6],[.5],[.8],[.7],[.8]]},[1],t))
  eq(odds,[...odds].sort((x,y)=>x-y))
})
test('All allocators pay their own costs, reuse complete games and update only after the whole map',()=>{
  const vs=Array.from({length:v.c.n},()=>v),m=ready(frozen.model,v)
  m.allocation=allocation()
  const locked=lockDecisions(m,frozen.model,vs),before=digest(m)
  const parents=vs.map((_,seat)=>({b:loss,seat})),calls=new Set()
  const data=allocate(m,vs,locked,parents,(seat,arm)=>{
    const key=seat+'/'+arm
    assert.ok(!calls.has(key));calls.add(key)
    return {seat,arm,y:arm==='guild'?win:loss}
  })
  eq(digest(m),before)
  eq(data.summary.fullTrials,calls.size)
  for(const t of Object.values(data.runs)){
    eq(t.cap,vs.length*200)
    assert.ok(t.spent<=t.cap)
  }
  const w=compact(m),saved=digest(w)
  advance(m,vs,locked,data)
  eq(m.market.played,calls.size)
  eq(m.allocation.maps,1)
  eq(digest(w),saved)
  assert.notEqual(digest(m),before)
})
test('Resampling keeps the whole map together when a gain cancels a loss',()=>{
  const cells=[0,1].map(i=>({terrain:'same',search:{a:{hit:i},b:{hit:1-i}}}))
  eq(paired(cells,'a','b',true),{maps:1,seats:2,gain:1,loss:1,net:0,intervalSeats:[0,0]})
})
