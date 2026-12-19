import test from 'node:test'
import assert from 'node:assert/strict'
import {features,eligible,chance,alert} from '../scripts/mistvale-evolution-inlet-lance-osprey-burst.mjs'
import {score} from '../scripts/mistvale-evolution-inlet-lance-osprey-burst-school.mjs'
import {driver} from '../scripts/mistvale-evolution-inlet-lance-osprey-burst-live.mjs'
import {check,choose,learn} from '../scripts/mistvale-evolution-inlet-lance-osprey-burst-trial.mjs'
const eq=assert.deepEqual
const row=(r,k=0)=>({r,k,free:1,j:21,x:[1,...Array(26).fill(0)],y:[1,1,1]})
function constant(n,b){
  return {n,mean:Array(n).fill(0),scale:Array(n).fill(1),
    w:[0,b,0].map(a=>[a,...Array(n-1).fill(0)])}
}
const net=constant(features(row(7)).length,-2)
test('Burst uses only a public R2+ pre-contact view, physical seat and leader availability',()=>{
  const a=row(6),x=features(a)
  for(const k of ['j','id','i','tick','y','seed'])Object.defineProperty(a,k,{get(){throw Error(k)}})
  eq(features(a),x)
  assert.notDeepEqual(features(row(6,1)),x)
  assert.notDeepEqual(features(row(10)),x)
  assert.notDeepEqual(features({...row(6),free:0}),x)
  eq(eligible(row(1)),false)
  eq(alert(net,row(1)),null)
  const b=row(2)
  b.x[1]=1
  eq(chance(net,b),null)
  assert.throws(()=>features(b))
  assert.throws(()=>features(row(2,2)))
  assert.ok(alert(net,a)>.1)
  eq(alert(constant(x.length,-4),a),null)
})
test('Repeat warnings do not inflate one-shot coverage or cross seats and maps',()=>{
  const rows=[{...row(5),y:[0,0,1]},row(6),row(6,1),{...row(5),j:22}]
  const s=score({net,base:constant(1,-4)},rows)
  eq([s.flags,s.flagLost,s.first,s.firstLabels],[4,3,3,[2,2,3]])
})
const actions=[{kind:'economy',op:'craft',type:'veilmist'},{kind:'use',id:4,item:'veilmist'}]
const offer={i:1,r:6,type:'veilmist',price:12,probability:.17,actions}
const end={kind:'end'},move={kind:'move',id:4,x:2,y:7}
test('One payment, ordered notifications, immediate opening, deferred end, retry after an unaffordable round',()=>{
  let tries=0
  const events=[],records=[]
  const build=(_M,ctx,_base,log)=>v=>{
    if(v.round===1)log({stage:'routing'})
    const q=[move,end]
    return {next(){
      const action=q.shift()
      assert.ok(action)
      ctx.notify({stage:'base',action})
      return action
    }}
  }
  const make=driver(build,{net,mode:'mist'},()=>++tries===2?offer:null)
  const start=make({},{notify:e=>events.push(e)},null,t=>records.push(t))
  for(const round of [1,5,6,7]){
    const turn=start({round})
    if(round===1)eq(records,[{stage:'routing'}])
    const want=round===6?[move,...actions,end]:[move,end]
    for(const a of want){
      const n=events.length
      eq(turn.next(),a)
      eq(events.length,n+1)
      eq(events.at(-1).action,a)
    }
  }
  eq(tries,2)
  const extra=events.filter(e=>e.stage==='osprey-supply')
  eq(extra.map(e=>e.index),[0,1])
  const trace=q=>q.map(a=>[0,6,a])
  const ref={data:{trace:trace([move,end])}}
  const one={orders:[extra.map((e,i)=>({...e,stage:'command/'+e.stage,offset:i+1}))],
    data:{hash:'h',trace:trace([move,...actions,end])}}
  const proof=()=>check(one,ref,0,'mist',{off:1,y:{hash:'h'}},offer)
  proof()
  one.data.trace[1][2]=end
  assert.throws(proof)
  assert.throws(()=>driver(build,{net,mode:'bogus'}))
})
test('The next opening changes only for paid and complete counterfactuals',()=>{
  const table={},c='2/leaders'
  const row=(k,complete)=>({b:{win:true,timeout:false},ys:{[k]:{win:false,timeout:false}},paid:{paid:[{k,complete}]}})
  eq(choose(table,c),'mist')
  learn(table,c,[row('mist',false)])
  eq(table,{})
  learn(table,c,[row('mist',true)])
  eq(choose(table,c),'vigor')
  learn(table,c,[row('vigor',true)])
  eq(choose(table,c),'keep')
})
