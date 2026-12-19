import test from 'node:test'
import assert from 'node:assert/strict'
import {target,rules,project,retain} from '../scripts/mistvale-evolution-inlet-chance-retain-fit.mjs'
import {select} from '../scripts/mistvale-evolution-inlet-splice-timing-learn.mjs'
import {width} from '../scripts/mistvale-evolution-inlet-splice-timing-policy.mjs'

const eq=assert.deepEqual
const at=(offset,k='trade')=>({offset,k})
const label=(p,delta,target=delta)=>({...p,delta,target})
const dot=(w,v)=>w.reduce((s,x,i)=>s+x*v[i],0)
test('the old confirmed improvement wins a conflict with an earlier newly discovered rescue',()=>{
  const old=at(10),fresh=at(5)
  const labels=[label(fresh,1),label(old,1)]
  eq(target(labels,false,old,fresh),{kind:'old',p:old})
  eq(target(labels,false,null,old),{kind:'legacy',p:old})
  eq(target(labels,false,null,null),{kind:'rescue',p:fresh})
})
test('only strict improvements of the matching parent type qualify for retention',()=>{
  const p=at(5),other=at(4)
  for(const items of [[],[label(p,0)],[label(p,0,-.12)],[label(p,-1)],[label(p,1)]]){
    eq(target(items,true,p,other),null)
  }
  eq(target([label(p,0,.12)],true,p,null),{kind:'old',p})
  eq(target([label(p,0,.12)],false,p,null),null)
  eq(target([label(other,0,.12)],true,p,null),{kind:'polish',p:other})
})
test('defer earlier choices, defeat same-offset rivals, leave later unknowns alone',()=>{
  const p=at(2,'protect')
  const opts=[{...at(1),v:[1,0,0]},{...at(2),v:[0,1,0]},{...p,v:[0,0,1]},{...at(3),v:[0,0,1]}]
  const rows=rules(opts,p,.1,true)
  eq(rows.map(t=>t.kind),['defer','prefer','keep'])
  const initial=[.7,.8,0],{weights}=project(initial,rows)
  assert.ok(weights[0]<.1&&weights[2]>.1&&weights[2]>weights[1])
  assert.ok(rows.every(t=>dot(weights,t.v)>t.min))
  eq(initial,[.7,.8,0])
})
test('do not preserve unknown or unhelpful actions and keep known losses below threshold',()=>{
  const a={...at(0),v:[1,1]},b={...at(1),v:[1,0],lost:true,worse:true},c={...at(2),v:[1,2],worse:true}
  eq(rules([a,b,c],null,.16,false).map(t=>t.kind),['avoid'])
  eq(rules([a,b,c],null,.16,true).map(t=>t.kind),['avoid','avoid'])
  assert.throws(()=>rules([a,b],b,.16,true))
})
test('contradictory margins and identical competing feature vectors are rejected',()=>{
  eq(project([0],[{v:[1],min:.1},{v:[-1],min:-.1}]),null)
  const pair=rules([{...at(1),v:[1]},{...at(1,'protect'),v:[1]}],at(1),.16,true)
  eq(project([0],pair),null)
})
const c={sides:2,mode:'city',victory:'leaders',fog:'off'}
function event(){
  const firing={ownLord:0,hp:20,kill:0,loss:0,pressure:0,threat:0,dealt:5,taken:0,hero:0,lord:0,
    healer:0,ranged:0,first:0,revive:0,enemyRevive:0,trade:5,protect:5,commander:0}
  return {picks:{trade:1,protect:2},round:8,hp:30,role:'bow',offset:4,index:0,
    options:[{...firing,target:1},{...firing,target:2,kill:.6},{...firing,target:3,kill:.4}]}
}
const student={weights:Array(49).fill(0),margin:.16}
test('the retained policy really picks the recorded alternative rather than its same-event competitor',()=>{
  const r={b:{win:false},events:[event()]},p=at(4,'protect')
  const row={r,c,samples:[label(p,1)]}
  const {model,log}=retain([row],student,student)
  eq(log[0].counts.prefer,1)
  eq(select(model,c,r.events),p)
  eq(Object.keys(model).sort(),['margin','weights'])
  eq(model.weights.length,width)
})
test('indistinguishable positive and negative examples trigger backoff, keeping an exact old approval',()=>{
  const p=at(4),initial={weights:[.3,...student.weights.slice(1)],margin:.16}
  const r={events:[event()]}
  const rows=[{r:{...r,b:{win:false}},c,samples:[label(p,1)]},
    {r:{...r,b:{win:true}},c,samples:[label(p,-1)]}]
  const result=retain(rows,initial,student)
  eq(result.fallback,true)
  eq(result.model.weights.slice(0,49),initial.weights)
  eq(select(result.model,c,r.events),p)
})
