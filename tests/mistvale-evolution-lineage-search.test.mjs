import test from 'node:test'
import assert from 'node:assert/strict'
import {ancestor,program,better,select,review} from '../scripts/mistvale-evolution-lineage-search.mjs'
import {identity,driver} from '../scripts/mistvale-evolution-lineage-policy.mjs'
import {traceHash} from '../scripts/mistvale-evolution-rescue.mjs'

const economy={kind:'economy',op:'build',type:'market'}
const troop={kind:'recruit',type:'bow',x:1,y:1,z:0}
const hero={kind:'hireHero',hero:'hero'}
function prior(rank,survived,initial=false,win=false,events=1,losses=4){
  return {data:{events:Array(events).fill({})},initial,
    actual:{rank,survived,result:{win,rounds:survived,losses}}}
}
test('late descendant remains expandable after a losing or dominated parent',()=>{
  const initial=prior(2,38,true),fallen=prior(3,20),yetWorse=prior(4,13)
  assert.equal(ancestor([initial,fallen],1),fallen)
  assert.equal(ancestor([initial,fallen,yetWorse],2),yetWorse)
  assert.equal([initial,fallen,yetWorse].reduce(better,null),initial)
})
test('winner selection uses terminal win, then duration, casualties, order count and age',()=>{
  const fast=prior(1,32,false,true,3),slow=prior(1,39,false,true,1)
  const cheaper=prior(1,32,false,true,4,2),shorter=prior(1,32,false,true,2,2)
  assert.equal(better(prior(2,70),slow),slow)
  assert.equal(better(slow,fast),fast)
  assert.equal(better(fast,cheaper),cheaper)
  assert.equal(better(cheaper,shorter),shorter)
  assert.equal(better(shorter,structuredClone(shorter)),shorter)
})
test('prefer extending a true prior prefix and do not replay the discarded suffix',()=>{
  const e={action:economy,features:{yieldGold:4,yieldMaterials:0,bonus:0,capital:0,market:1,hall:0,price:2}}
  const a={action:hero,features:{hp:30,mp:6,reach:2,power:20,price:10,hero:1,fast:1,
    magic:0,heal:0,gaps:2,copies:0,shield:0}}
  const sites=[{round:3,offset:8,menu:[a]},{round:4,offset:10,menu:[e]}]
  const first=select(sites,0,1),last=select(sites,2,3)
  assert.equal(first.choice,e)
  assert.ok(last.extends)
  assert.equal(last.choice,e)
  assert.equal(select(sites.slice(0,1),2,3).extends,false)
  const old={events:[{round:1,offset:2,action:hero},{round:4,offset:10,action:troop}]}
  assert.deepEqual(program(old,10,4,economy),[{round:1,action:hero},{round:4,action:economy}])
  assert.equal(identity(troop),identity({type:'bow',kind:'recruit',x:1,y:1}))
  assert.notEqual(identity(troop),identity({...troop,y:2}))
})
function setup(){
  const s={side:0,round:1,gold:[18,0],phase:'playing',eco:{sites:[]},units:[{type:'leader',side:0,hp:30}]}
  const M={v4Visible:v=>v,ecoStock:()=>({}),capitalPaths:{},recruitTypes:()=>['bow'],
    economy:{prices:()=>({sell:1}),plotIndex:()=>-1},twilightUnit:(s,u)=>u,formation:()=> 'bow',
    stats:()=>({hp:30,mp:6,reach:3,attacks:[{strikes:3,damage:6}],cost:12}),
    recruitCells:()=>[{x:1,y:1},{x:1,y:2}]}
  return {M,s}
}
test('inherited nonfirst legal cell is preserved, follow-up sees the actual remaining balance',()=>{
  const {M,s}=setup(),events=[],funds=[]
  const delegated={notify:e=>events.push(e),fallback:t=>{funds.push(t.gold[0]);return {next:()=>({kind:'move'})}}}
  const action={...troop,y:2}
  const worker=driver(M,delegated,[{round:1,action}])(s)
  assert.deepEqual(worker.next(s),action)
  assert.equal(worker.next({...s,gold:[6,0]}).kind,'move')
  assert.deepEqual(funds,[6])
  assert.equal(events[0].reserve,6)
  assert.throws(()=>driver(M,delegated,[{round:1,action}])(s).next({...s,gold:[10,0]}),/Invalid inherited/)
  assert.throws(()=>driver(M,delegated,[{round:1,action:{...troop,y:8}}])(s).next(s),/Invalid inherited/)
})
test('prove the complete prefix including opponents and reject silent substitution or duplicated traces',()=>{
  const before={kind:'end'}
  const result={commands:[1,1],reason:'done',rounds:2,winner:0,outAt:[null,2],losses:[1,3]}
  const value=(action,events=[])=>{
    const trace=[[1,1,before],[0,2,action]]
    return {trace,hash:traceHash(trace),result,events,combat:10,terrain:'land'}
  }
  const job={base:value(before),proof:{row:{seat:0}}}
  const e={action:economy,round:2,offset:1,gold:10,bill:{gold:2},reserve:8,stock:{}}
  const data=value(economy,[e])
  const parent={data:value(troop),initial:true,link:'parent'}
  const edit={offset:1,round:2,phase:'growth',plan:[{round:2,action:economy}],choice:e,parent:'parent'}
  assert.ok(review(job,[parent],0,edit,data).result.win)
  assert.throws(()=>review(job,[parent],0,edit,{...data,events:[{...e,reserve:2}]}))
  assert.throws(()=>review(job,[parent,{initial:false,data}],0,edit,data))
  const changed=structuredClone(parent)
  changed.data.trace[0][2]={kind:'move'}
  assert.throws(()=>review(job,[changed],0,edit,data))
})
