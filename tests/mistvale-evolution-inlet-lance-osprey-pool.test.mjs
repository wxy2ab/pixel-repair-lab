import assert from 'node:assert/strict'
import test from 'node:test'
import {fresh,step,select} from '../scripts/mistvale-evolution-inlet-lance-osprey-pool.mjs'
import {detail,keys,preparation,value} from '../scripts/mistvale-evolution-inlet-lance-osprey-match.mjs'
const eq=assert.deepEqual
const result=(hash,win,actions=10)=>({hash,win,actions,timeout:false,rounds:9,losses:3})
const f=preparation(2,'leaders',5,{probability:.28,type:'veilmist',price:12})
const p={k:'mist',i:8,f}
function row(seat=0,y=result('b',true,31)){
  const b=result('a',false)
  return {seat,b,ys:{keep:b,mist:y},offers:[p]}
}
test('A losing prefix pays for work but cannot train either selector on a cut victory',()=>{
  const state=fresh(),other=fresh()
  const a=step(state,[row()],'seat')
  const b=step(other,[row(0,result('c',false,64))],'seat')
  eq(a,b);eq(state,other)
  eq(a.receipts,[{seat:0,k:'mist',cost:20,complete:false,good:false,better:false}])
  eq(state.table,{})
  eq(state.balance,0)
  assert.ok(Object.values(state.bid).every(v=>!v.hits&&v.cost===2))
})
test('Spare credit rescues a long branch without future credit and both seats are chosen before learning',()=>{
  const state=fresh(),xs=[row(),row(1,result('c',true,9))]
  const a=step(state,xs,'ranked')
  eq(a.choices,['keep','keep'])
  eq(a.receipts.map(p=>p.complete),[true,true])
  eq([state.total,state.spent,state.balance],[40,40,0])
  assert.ok(a.best.every(v=>v.win))
  eq(select(state.table,[p]),'mist')
  const second=step(state,[row()],'ranked')
  eq(second.choices,['mist'])
  eq(second.receipts[0].complete,false)
  eq([state.total,state.spent,state.balance],[60,60,0])
})
test('Unused credit can cross maps only in a pool, lean modes keep integer budgets',()=>{
  for(const scheme of ['pooled','ranked','seat']){
    const state=fresh()
    const blank={...row(),offers:[]}
    step(state,[blank],scheme)
    const t=step(state,[row()],scheme)
    eq(t.best[0].win,scheme!=='seat')
    eq(state.spent,scheme==='seat'?20:31)
    const q=step(fresh(),[row()],scheme,.25)
    eq(q.credit,2)
  }
  assert.throws(()=>step(fresh(),[row()],'ranked',Infinity))
})
test('The earliest accepted family wins without comparing to an unseen later opportunity',()=>{
  const ctx={n:2,goal:'leaders',phase:'skill',keep:1,round:5,risk:.31}
  const shot={k:'once',i:9,f:detail(ctx,{kind:'focus'})}
  const table={}
  for(const k of keys(shot.f))table[k]={n:5,flips:4,delta:4}
  eq(select(table,[p,shot]),'once')
  for(const k of keys(p.f))table[k]={n:5,flips:1,delta:1}
  assert.ok(value(table,shot.f)>value(table,p.f))
  eq(select(table,[shot,p]),'mist')
  eq(select(table,[shot,{...p,i:9}]),'once')
  eq(value(table,detail(ctx,{kind:'evade'})),0)
})
