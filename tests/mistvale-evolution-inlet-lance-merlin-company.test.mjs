import test from 'node:test'
import assert from 'node:assert/strict'
import {value,targets} from '../scripts/mistvale-evolution-inlet-lance-merlin-shift.mjs'
import {driver,suggest,pick} from '../scripts/mistvale-evolution-inlet-lance-merlin-company.mjs'
import {evidence,plan,teach,create,totals,accumulate} from '../scripts/mistvale-evolution-inlet-lance-merlin-company-run.mjs'

const config={sides:2,victory:'leaders'}
const proposed={kind:'move',id:1,x:2,y:1,z:0}
const action={kind:'move',id:2,x:3,y:2,z:0}
const shield={kind:'shield',action,target:3,direct:0,future:1,score:1.2}
const b={actions:100,timeout:false,win:false,hash:'a',rounds:25,losses:48}
const y={...b,win:true,hash:'b'}
test('path cost veto preserves a second move that can enable a shot',()=>{
  const y={fall:.2,lost3:.5,ambushed:.1,fire3:.4,stationary:.1,later:.36,contact3:.6,contact5:.8,repeat:.6}
  const a={frontage:0,screen:0,ground:0,gap:5,immediate:0,healNear:0}
  const p={y,a,mp:2},q={y:{...y,fall:.1,later:.32},a:{...a,ground:20},mp:1}
  assert.equal(value({},p,q,1),null)
  assert.ok(value({},p,{...q,mp:2},1).score>.07)
  assert.equal(value({},p,{...q,mp:2,a:{...a,immediate:1}},1),null)
})
test('neither an available shot nor an incoming order to attack can be overridden',()=>{
  const m={stats:()=>({reach:2}),distance:(a,b)=>Math.abs(a.x-b.x)}
  const v={round:4,phase:'playing',side:0,units:[{side:0,id:1,mp:3,x:0},{side:1,id:4,x:4,hp:10}]}
  assert.equal(targets(m,v,proposed),true)
  assert.equal(suggest(m,v,proposed,'joint'),undefined)
  v.units[1].x=5
  assert.equal(targets(m,v,proposed),false)
  assert.equal(suggest(m,v,{kind:'attack'},'joint'),undefined)
})
test('discard stale notifications, replan the rest of turn, then stop after two activations',()=>{
  const orders=[],notes=[],changes=[]
  const build=(m,ctx,base,record)=>v=>({next(){
    ctx.notify({stage:'incumbent',action:proposed})
    record({stage:'route'})
    return proposed
  }})
  const base=v=>({next:()=>({kind:'end',round:v.round})})
  const start=driver(build,{arm:'joint'},(m,v,a,arm,net,old)=>{
    changes.push([v.round,old.get(6)?.x])
    return shield
  })({}, {notify:e=>orders.push(e.stage)},base,e=>notes.push(e.stage))
  for(let round=1;round<=5;round++){
    const v={round,config,units:[{id:6,x:round,hp:8,side:1}]}
    const t=start(v)
    if(round===3||round===4){
      assert.deepEqual(t.next(),action)
      assert.deepEqual(t.next(),{kind:'end',round})
    }else assert.deepEqual(t.next(),proposed)
  }
  assert.deepEqual(changes,[[3,2],[4,3]])
  assert.deepEqual(orders,['incumbent','incumbent','merlin-company','merlin-company','incumbent'])
  assert.deepEqual(notes,['route','route','merlin-company','merlin-company','route'])
})
test('search sees the old outcome. The player only sees public rules and earlier complete panels',()=>{
  const s=create(),ys={shield:y,shift:b,joint:b,keep:b},p=plan(s,config,b)
  assert.equal(p.arm,'keep')
  assert.throws(()=>teach(s,config,b,p,{shield:y}))
  assert.deepEqual(s,create())
  teach(s,config,b,p,ys)
  assert.equal(pick(s.player,config),'shield')
  assert.equal(plan(s,config,b).arm,plan(s,config,y).arm)
  assert.throws(()=>teach(s,config,b,p,ys))
  for(let i=0;i<3;i++)teach(s,config,b,plan(s,config,b),{shield:b,shift:b,joint:b})
  assert.equal(plan(s,config,b).explore,true)
})
test('first differing command and screen evidence must match the archived game',()=>{
  const e={...shield,arm:'shield',stage:'command/merlin-company',offset:1,round:5,proposed}
  const ref={data:{trace:[[],[0,5,proposed]],hash:'a'}}
  const one={orders:[[e]],data:{trace:[[],[0,5,action]],hash:'b'}}
  const get=()=>evidence(one,ref,0,{off:1,y},'shield')
  assert.equal(get().events.length,1)
  e.future=0
  assert.throws(get)
  e.future=1;e.proposed={...proposed,x:0}
  assert.throws(get)
  assert.equal(evidence({...ref,orders:[[]]},ref,0,{off:null,y:b},'joint').off,null)
  assert.throws(()=>evidence({...one,orders:[[]]},ref,0,{off:null,y},'shield'))
})
test('a potential rescue is not an automatic win and future cover is not a direct block',()=>{
  const t=totals(),run={hits:['shield'],win:true,spent:100,cap:200}
  accumulate(t,{b,p:{arm:'keep'},results:{keep:b,shield:y,shift:b,joint:y},
    trials:{shield:{events:[shield]},joint:{events:[{...shield,direct:1}]}},runs:{fixed:run,learned:run}})
  assert.deepEqual([t.auto.wins,t.rescuable,t.shield.direct,t.joint.direct,t.games,t.orders],[0,1,0,1,3,300])
})
