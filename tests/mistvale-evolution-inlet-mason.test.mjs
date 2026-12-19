import assert from 'node:assert/strict'
import test from 'node:test'
import {pick} from '../scripts/mistvale-evolution-inlet-mason-pick.mjs'
import {mason} from '../scripts/mistvale-evolution-inlet-mason-policy.mjs'
import {audit,summarize} from '../scripts/mistvale-evolution-inlet-mason-run.mjs'

const w={built:6,round:7,ready:true}
test('sample is determined by eligible map and seat order without consulting winner labels',()=>{
  const row=(index,i,seat)=>({index,i,seat,w,get old(){throw new Error('labels not allowed')}})
  const list=[row(185,4,1),row(184,3,0),row(184,2,1),row(184,2,0),row(183,1,1),{index:184,i:1,seat:0,w:null}]
  const {seats,pool}=pick(list)
  assert.deepEqual(seats.map(t=>[t.i,t.seat]),[[2,0],[4,1]])
  assert.equal(pool.length,4)
  assert.ok(seats.every(t=>!('old' in t)))
})

const buy={kind:'economy',op:'buy',type:'gem',amount:1}
const build={kind:'economy',op:'build',type:'hall'}
const capital={kind:'economy',op:'capital',type:'citadel'}
const hall={kind:'economy',op:'upgrade',type:'hall',branch:1,index:14}
const quarry={kind:'economy',op:'build',type:'quarry'}
const bond={kind:'bond',type:'archer',branch:0,id:5}
function sample(arm,{deny,second=buy,first=capital,round=6}={}){
  const M={townLimits:()=>({actions:1}),v4Visible:s=>s,income:()=>2,ecoStock:()=>({wood:4}),
    economy:{plotIndex:()=>14,quote:(s,a)=>a.type===deny?null:{cost:{wood:3}},production:()=>({stone:2})},
    v11Orders:{funds:()=>20}}
  const orders=[[]],observations=[],trace=[],log=e=>({...e,offset:trace.length})
  const ctx={notify:e=>orders[0].push(log({...e,stage:'command/'+e.stage}))}
  const base=s=>({next:()=>s.queue.shift()})
  const start=mason(M,ctx,base,value=>observations.push(log({value})),arm)
  for(const [j,queue] of [[build],[first],[bond,second]].entries()){
    const s={round:round+j,units:[],queue,gold:[12]}
    const turn=start(s)
    while(s.queue.length)trace.push([0,s.round,turn.next(s)])
  }
  const old={data:{trace:[[0,round,build],[0,round+1,first],[0,round+2,bond],[0,round+2,second]]}}
  const one={orders,observations,data:{trace}}
  return {trace,old,one,report:audit(one,old,0,{built:round},arm)}
}
test('both sequences use actual completion time and can replace a material purchase',()=>{
  for(const r of [5,6]){
    const a=sample('hallFirst',{round:r}),b=sample('quarryFirst',{round:r})
    assert.deepEqual(a.trace.map(t=>t[2]),[build,hall,bond,quarry])
    assert.deepEqual(b.trace.map(t=>t[2]),[build,quarry,bond,hall])
    assert.equal(a.report.steps[1].from,'buy')
    assert.ok(a.report.complete&&b.report.complete)
  }
})
test('no opportunistic upgrade after a failed quote and no credit for an unissued command',()=>{
  const a=sample('hallFirst',{deny:'hall'}),b=sample('quarryFirst',{second:bond})
  assert.deepEqual(a.trace,a.old.data.trace)
  assert.equal(a.report.steps[0].status,'unavailable')
  assert.equal(b.report.steps[1].status,'no-slot')
  assert.ok(!a.report.complete&&!b.report.complete)
})
test('an order the baseline already issued is logged separately',()=>{
  const a=sample('quarryFirst',{second:hall})
  assert.deepEqual(a.report.steps.map(t=>t.status),['swapped','natural'])
  assert.equal(a.one.orders[0].length,1)
  assert.equal(a.report.complete,true)
})
test('an unexecuted order fails verification even if the model requested it',()=>{
  const a=sample('hallFirst')
  a.one.data.trace[3][2]=buy
  assert.throws(()=>audit(a.one,a.old,0,w,'hallFirst'))
})
test('count unique action traces separately from outcomes and attempted routes',()=>{
  const x=(hash,win)=>({result:{hash,win},steps:[{},{}],same:['line']})
  const s=summarize([{i:8,seat:1,old:{base:{win:false}},caravan:x('x',false),hallFirst:x('y',true),quarryFirst:x('y',true)}])
  assert.deepEqual(s.rescued,[[8,1]])
  assert.equal(s.unique,2)
  assert.equal(s.totals.hallFirst.first,0)
})
