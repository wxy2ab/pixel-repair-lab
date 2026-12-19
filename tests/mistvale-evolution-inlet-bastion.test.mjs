import test from 'node:test'
import assert from 'node:assert/strict'
import {execute,sample,compare} from '../scripts/mistvale-evolution-inlet-bastion-retry.mjs'
import {spend,moves,learn,opening} from '../scripts/mistvale-evolution-inlet-bastion-budget.mjs'
import {select,extend} from '../scripts/mistvale-evolution-inlet-bastion-extra.mjs'
import {gate} from '../scripts/mistvale-evolution-inlet-bastion-gate.mjs'
import {delay,window} from '../scripts/mistvale-evolution-inlet-bastion-post.mjs'
import {choose,decide} from '../scripts/mistvale-evolution-inlet-bastion-choices.mjs'
import {targets} from '../scripts/mistvale-evolution-inlet-bastion-contact.mjs'
import {measure} from '../scripts/mistvale-evolution-inlet-bastion-alert.mjs'
import {solve} from '../scripts/mistvale-evolution-inlet-bastion-stable.mjs'
const eq=assert.deepEqual
const label=(hash,win=false,actions=6)=>({hash,win,actions,timeout:false,losses:5,rounds:12})
const invest={round:1,players:2,actions:1,rich:1,city:1,foundry_can:1,caravan_can:1,gap:14}
const job={rule:'leaders',race:1,invest,base:label('base'),prior:moves.slice(0,2),i:1,seat:0}
test('Only completed retries may stop polishing or rescue',()=>{
  const plan=['a',()=>assert.fail('unexpected retry')]
  eq(execute(job.base,plan,k=>label(k,true)).hit,1)
  const base=label('b',true),seen=[]
  const outcome=execute(base,['a',(k,y)=>{eq([k,y.hash],['a','a']);return 'c'}],k=>{
    seen.push(k)
    return {...label(k,true),rounds:k==='c'?11:12}
  })
  eq([seen,outcome.hit,outcome.immediate],[['a','c'],1,0])
  assert.throws(()=>execute(base,['a','a'],k=>label(k,true)))
})
test('Adaptive and blind schedules always share the first branch',()=>{
  const read=k=>label(k,k===moves[1])
  const model=[sample(moves,[1],job.base,read)]
  const r=compare(model,moves,[1],job.base,k=>label(k),job.prior,job.prior)
  eq(r.adaptive.first,r.blind.first)
  eq(r.adaptive.immediate,r.blind.immediate)
})
test('Spend in full first-pass order and do not inspect an incomplete terminal',()=>{
  const calls=[]
  const {events,stats}=spend({},[job,{...job,seat:1}],(j,k)=>{
    calls.push([j,k])
    if(j===1)return {actions:9,get win(){assert.fail()},get hash(){assert.fail()}}
    return label(k)
  },{cap:11})
  eq(calls,[[0,'caravan'],[1,'caravan']])
  eq([stats.spent,stats.finished,stats.cut,stats.hits,events[1].cut],[11,1,5,0,true])
})
test('A seat can reach four distinct arms and stops at the first strict improvement',()=>{
  const calls=[]
  const {stats}=spend({},[job],(j,k)=>{calls.push(k);return label(k,calls.length===4)})
  eq([new Set(calls).size,stats.gains],[4,[0,0,0,1]])
  const prior=job.prior.map((k,j)=>({k,i:1,seat:0,hit:false,charge:6,second:!!j}))
  const extra=extend({},[job],prior,(j,k)=>label(k,true),18)
  eq([extra.stats.third,extra.stats.extra,extra.events[0].arm],[1,6,'foundry'])
  eq(extend({},[job],prior,()=>assert.fail(),12).stats.extra,0)
})
test('Only past failure subsets are populated. No original label needed for play',()=>{
  const results={base:job.base,...Object.fromEntries(moves.map(k=>[k,label(k,k==='guild')]))}
  const model=learn([{...job,results}])
  const keys=Object.keys(model.search)
  assert.ok(keys.some(k=>k.startsWith('0/1/')))
  assert.ok(!keys.some(k=>k.startsWith('0/2/')))
  eq(opening(model.play,{...job,get results(){assert.fail()}}),'guild')
})
test('Stagnation or increasing timeouts keeps the fallback available',()=>{
  const task={deep:{hits:0},replace:{hits:0},extend:{hits:1}}
  const rows=Array(3).fill({polish:task,rescue:task,live:{wins:5,base:1,timeout:1,oldTimeout:0}})
  const s=select(rows)
  eq([s.live,s.polish,s.rescue],['base','extend','extend'])
  assert.ok(s.diagnosis.includes('polish/deep'))
})
test('Deploy only in the fourth round on an observed disadvantage',()=>{
  const x={round:4,unseen:0,holes:4,usStep:5,themStep:4,usAdvance:2,shelter:4,us4:0,them4:4}
  eq(gate(x),'evade-late')
  eq(gate({...x,shelter:3}),'guard-late')
  for(const v of [{unseen:1},{round:5},{holes:2},{usStep:4}])eq(gate({...x,...v}),'incumbent')
  assert.ok(window({wind:3,us4:2}))
})
test('Delayed wards yield to a real command and are rechecked on the final view',()=>{
  const ward={kind:'order',order:'ward',id:4},charge={kind:'order',order:'charge',id:4}
  function trial(command,used){
    const ctx={notify:()=>{}},log=[]
    const M={commandTypes:{ward:{cost:2}},recipients:()=>[4]}
    const start=(M,c)=>()=>{let n=0;return {next(){
      if(n++===0){c.notify({action:ward,step:'ward',stage:'screen'});return ward}
      return command&&n===2?charge:{kind:'end'}
    }}}
    const view={round:10,side:0,commands:[{points:2,used}],units:[{id:4,hp:12,side:0}]}
    const turn=delay(M,ctx,null,e=>log.push(e),start,()=>true)(view)
    return [turn.next().order,turn.next().kind,log.map(t=>t.stage)]
  }
  eq(trial(true,false),['charge','end',['reserve','spend']])
  eq(trial(false,false),['ward','end',['reserve']])
  eq(trial(false,true),[undefined,'end',['reserve']])
})
test('Investment must not consult future recruiting information',()=>{
  const view={invest:{...invest,size:30,gold:30,income:3,first:0,fog:0,full:0,cash:70,capital:1,
    free:2,sheltered:1,heal:2,ranged:1,obstacles:1,cover:3,stock_wood:1,stock_stone:1,
    stock_gem:1,stock_metal:1,stock_crystal:1,caravan_trade:0,foundry_trade:0},rule:'leaders',race:1}
  const m={kind:'rules',margin:.02,start:{caravan:[1,...Array(20).fill(0)]}}
  eq(decide(m,view,()=>assert.fail()),'caravan')
  assert.throws(()=>choose(m.start,[1],.02))
})
test('Attack labels end before the next activation and exclude skills and allies',()=>{
  const a={kind:'attack',target:3}
  const trace=[[0,9,a],[1,9,a],[2,9,{kind:'skill',target:3}],[0,10,a],[1,10,a],[2,10,a]]
  eq(targets(trace,[{seat:0,offset:0,round:9,id:3,x:{}},{seat:0,offset:3,round:10,id:3,x:{}}])
    .map(t=>t.hits),[1,2])
})
test('Damped rare-event fit descends and handles tied alert thresholds',()=>{
  const {w,path}=solve(Array.from({length:100},(_,i)=>({v:[1,i<3?3:0],y:+(i<3),mass:1})))
  assert.ok(w[1]>0&&path.length>1&&path.slice(1).every((p,j)=>p.loss<path[j].loss))
  const t=measure(Array.from({length:10},(_,i)=>({hits:+(i===0),scores:{m:.5}})),'m')
  eq([t.quota,t.top,t.averagePrecision],[1,.1,.1])
})
