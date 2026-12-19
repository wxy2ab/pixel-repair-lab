import test from 'node:test'
import assert from 'node:assert/strict'
import {decide,moment,empty,features,update} from '../scripts/mistvale-evolution-relief-selector.mjs'
import {queue,buy} from '../scripts/mistvale-evolution-relief-match.mjs'
import {margin,route,strike} from '../scripts/mistvale-evolution-relief-front.mjs'
import {traceHash} from '../scripts/mistvale-evolution-rescue.mjs'
import {stats,check} from '../scripts/mistvale-evolution-relief-games.mjs'

const x={role:'archer',archer:1,players:3,changed:1,kill:.1}
const prior={win:false,actions:6},offers=[{id:'A',x,prior},{id:'B',x,prior}]
test('no cross-duty credit, no solo on unchanged attacks, matched losses count',()=>{
  const m=empty()
  assert.equal(decide(m,x),false)
  assert.deepEqual(features({role:'archer',x:{...x,win:true,terrain:'omit',id:42}}),x)
  for(let i=0;i<5;i++)update(m,{x,k:'solo',base:false,win:true})
  assert.equal(decide(m,x),'solo')
  assert.equal(decide(m,{...x,role:'striker',archer:0}),false)
  assert.equal(decide(m,{...x,changed:0}),false)
  assert.throws(()=>update(m,{x:{...x,changed:0},k:'solo',base:true,win:true}))
  for(let i=0;i<5;i++)update(m,{x,k:'solo',base:true,win:false})
  assert.ok(moment(m,x,'solo').edge<0)
  assert.equal(decide(m,x),false)
})
test('run out of actions mid-game without receiving a label or duplicate credit',()=>{
  assert.deepEqual(queue(offers,empty(),true),[])
  const seen=[]
  const r=buy(offers,empty(),false,10,(id,k,left)=>{
    seen.push(id)
    return left<6?{actions:left}:{actions:6,result:{win:true,hash:'complete',actions:6}}
  })
  assert.deepEqual(seen,['A','B'])
  assert.equal(r.recovered,1)
  assert.equal(r.spent,10)
  assert.equal('win' in r.log[1],false)
  assert.throws(()=>buy(offers,empty(),false,2,()=>({actions:3})))
})
const guard={kind:'move',id:9,x:2,y:3,z:0},attack={kind:'attack',id:9,target:11,attack:0}
test('compare the free guard attack with the actual legal shot after screening',()=>{
  const start={total:10,back:10,front:0},end={total:10,back:0,front:10}
  assert.ok(margin(start,end,10,null,1,0).value<0)
  assert.ok(margin(start,end,10,{score:10},1,0).value>0)
  const old={move:guard,shot:{action:attack},safe:true,value:5}
  assert.deepEqual(route({guard},null),{mode:'joint',action:guard})
  assert.deepEqual(route({guard},{old,winner:null}),{mode:'solo'})
  assert.deepEqual(route({guard},{old,winner:{...old,safe:false}}),{mode:'joint',action:guard})
  assert.deepEqual(route({guard},{old,winner:old}),{mode:'strike',action:guard,attack})
})
test('a guard cannot fire twice or accept a suicidal exchange',()=>{
  const u={id:9,hp:8,side:0},foes=[{id:11,side:1}]
  const M={stats:()=>({reach:3,attacks:[1,2]}),distance:()=>2,sight:()=>true,
    preview:(_s,_i,_j,k)=>({dealt:k?8:40,taken:0,kill:0,loss:k?0:.3}),exchangeOdds:(_a,_e,o)=>o}
  assert.equal(strike(M,{units:[u]},9,foes).action.attack,1)
  u.acted=true
  assert.equal(strike(M,{units:[u]},9,foes),null)
})
test('reject a changed prefix or delayed shot, count net flips separately',()=>{
  const events=[{stage:'cover',offset:1,round:3,action:guard},{stage:'follow',offset:2,round:3,action:attack}]
  const trace=[[1,2,{kind:'end'}],[0,3,guard],[0,3,attack]]
  const data={combat:1,terrain:'map',events,trace,hash:traceHash(trace),
    result:{winner:0,rounds:3,commands:[2,1],losses:[0,1]}}
  const row={seat:0,terrain:'map',decision:{pick:{guard}},joint:{hash:data.hash}}
  const game={data:structuredClone(data),calls:[{round:3,pick:{mode:'strike',action:guard,attack}}]}
  const verdict=check(row,data,game)
  assert.equal(verdict.follow,true)
  const lost={hash:'other',win:false},won=verdict.score
  const s=stats([{...verdict,base:lost,joint:lost,archer:lost,solo:lost},{base:won,joint:lost,solo:lost,archer:won,score:lost}])
  assert.deepEqual([s.gained,s.lost,s.extra,s.changed],[1,1,1,2])
  game.data.events[1].offset++
  assert.throws(()=>check(row,data,game))
  game.data.events[1].offset--
  game.data.trace[0][1]=1
  game.data.hash=traceHash(game.data.trace)
  assert.throws(()=>check(row,data,game))
})
