import test from 'node:test'
import assert from 'node:assert/strict'
import {features,portable,select,train,order} from '../scripts/mistvale-evolution-truce-learn.mjs'
import {forecast,retries} from '../scripts/mistvale-evolution-truce-cycle.mjs'
import {candidate,point,rearguard} from '../scripts/mistvale-evolution-truce-play.mjs'
import {validate} from '../scripts/mistvale-evolution-truce-games.mjs'
import {cuts,validate as checkCut} from '../scripts/mistvale-evolution-truce-pause.mjs'
import {traceHash} from '../scripts/mistvale-evolution-rescue.mjs'
const action={kind:'use',id:4,item:'elixir'}
const p={players:4,round:9,action,kind:'elixir',cap:0,visible:1,others:0,cover:1,
  support:2,army:7,ready:1,fog:true,ratio:1,evade:30,threat:0,attackers:0,
  kill:0,loss:0,gold:16,points:3,spent:false,away:7,stored:{elixir:1,potion:1,skyhorn:0,tailwind:0}}
const gate={proposal:p,offset:1,action,round:9}
const loss={win:false,actions:60,rounds:12,losses:3,hash:'loss',timeout:false}
const win={...loss,hash:'win',win:true,actions:90}
const t={i:5,index:34,seat:2,players:4,point:gate,results:{base:loss,shield:loss,wait:win}}
test('live feature values ignore identities, seeds, unseen futures, and optimizer labels',()=>{
  const a=features(p)
  assert.deepEqual(a,features({...p,action:{...action,id:314},seat:9,seed:88,terrain:'abc',winner:1,results:t.results}))
  assert.ok(a.every(v=>Number.isFinite(v)&&Math.abs(v)<=1))
  assert.notDeepEqual(a,features({...p,cover:0,others:1}))
  assert.throws(()=>features({...p,gold:NaN}))
  assert.throws(()=>select({wait:{w:[0]}},p))
})
test('roll forward only after observing a complete group of branches',()=>{
  const model={},g={plan:{n:34},rows:[t]}
  assert.equal(forecast(model,g)[0].choice,'base')
  const m=train(model,[t])
  assert.deepEqual(model,{})
  assert.deepEqual(train(m,[{point:null}]),m)
  const player=portable(m)
  assert.deepEqual(Object.keys(player),['shield','wait'])
  assert.deepEqual(Object.keys(player.wait),['w'])
  assert.equal(select(player,p),'wait')
  assert.equal(order(m,p,'base',loss)[0].name,'wait')
  const result=forecast(m,g)[0]
  const other=forecast(m,{...g,rows:[{...t,results:{...t.results,shield:win,wait:loss}}]})[0]
  assert.equal(other.choice,result.choice)
  assert.deepEqual(other.first,result.first)
  assert.ok(result.next.every(e=>e.name!==result.choice))
  player.wait.w[0]=-123
  assert.notEqual(m['play/wait'].w[0],-123)
  assert.throws(()=>train(model,[{...t,results:{base:loss}}]))
})
test('price retries even if duplicated, skip absent opportunities, keep old wins',()=>{
  const m=train({},[t])
  const cases=[t,{...t,point:null,results:{base:win,shield:win,wait:win}},
    {...t,results:{base:win,shield:{...win,hash:'fast',rounds:7},wait:{...win,hash:'costly',rounds:6,losses:4}}}]
  const r=retries(forecast(m,{rows:cases,plan:{n:35}}))
  assert.equal(r.shield.trials,2)
  assert.equal(r.shield.actions,150)
  assert.equal(r.shield.identical,1)
  assert.equal(r.shield.refined,1)
  assert.equal(r.wait.refined,0)
  assert.equal(r.wait.recovered,1)
  assert.equal(r.wait.wins,3)
})
test('commit only against rival leaders or for unrestricted travel while other opponents are possible',()=>{
  assert.equal(candidate(action),true)
  assert.equal(candidate({...action,item:'potion'}),false)
  const P={v4Visible:v=>v,townLimits:v=>({actions:v.cap})}
  const board={gold:[10,10,10],units:[{side:0,type:'leader',hp:5},{side:1,type:'leader',id:3,hp:6}]}
  assert.equal(point(P,{...board,gold:[10,10]},action),null)
  assert.equal(point(P,board,{kind:'attack',target:3}),null)
  assert.equal(point(P,board,{kind:'attack',target:1}),null)
  assert.equal(point(P,{...board,fog:true,cap:1},action),null)
})
test('redeployment depends on current role, opportunity and range',()=>{
  const action={id:8,x:4},P={distance:q=>q.x},state={strong:true,deployment:{role:'guard',action}}
  const move=()=>rearguard(P,{},null,state,new Set())
  assert.equal(move(),null)
  action.x=2
  assert.equal(move(),action)
  assert.equal(rearguard(P,{},null,state,new Set([8])),null)
  state.deployment.role='fire'
  assert.equal(move(),null)
})
test('one-turn pause targets the actual commitment and earlier expense, ignoring ends',()=>{
  const log=[{kind:'economy'},{kind:'end'},action,{kind:'attack',target:7}]
    .map((action,offset)=>({action,offset,round:8+Number(offset>1)}))
  assert.deepEqual(cuts(log,4,[4,7],true).map(q=>q.kind),['travel','reserve'])
  assert.deepEqual(cuts(log,4,[4,7],false).map(q=>q.kind),['leader','reserve'])
  assert.deepEqual(cuts([log[1]],4,[4,7],false),[])
})
test('both archive validators reject divergent prefixes and falsely labeled wins',()=>{
  const end={kind:'end'},lead=[0,8,end],trace=[lead,[1,9,end]]
  const old={terrain:'abc',combat:1,trace:[lead,[1,9,action]]},seat={terrain:'abc',seat:1}
  const data={...old,trace,events:[],hash:traceHash(trace),result:{commands:[1,1],winner:0,losses:[0,1],rounds:9}}
  const game={data,log:[{mode:'wait',turns:[],forecast:p}]}
  assert.equal(validate(seat,old,gate,game).win,false)
  assert.equal(checkCut(seat,old,gate,{data,log:[gate]}).win,false)
  const damaged=structuredClone(game)
  damaged.data.trace[0][1]++
  assert.throws(()=>validate(seat,old,gate,damaged))
  assert.throws(()=>checkCut(seat,old,gate,{data:damaged.data,log:[gate]}))
  assert.throws(()=>validate(seat,old,gate,{...game,data:{...data,hash:'wrong'}}))
})
