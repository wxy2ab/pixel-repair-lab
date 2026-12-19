import test from 'node:test'
import assert from 'node:assert/strict'
import {input,menu,family,route} from '../scripts/mistvale-evolution-inlet-lance-breakwater-policy.mjs'
import {queue,schedule,create,rank,reward} from '../scripts/mistvale-evolution-inlet-lance-breakwater-search.mjs'
import {classify} from '../scripts/mistvale-evolution-inlet-lance-breakwater-source.mjs'
import {validateTrial} from '../scripts/mistvale-evolution-inlet-lance-breakwater-game.mjs'
import {digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {traceHash} from '../scripts/mistvale-evolution-rescue.mjs'
import {ridge,fit,predict,select,score} from '../scripts/mistvale-evolution-inlet-lance-breakwater-train.mjs'
import {decide} from '../scripts/mistvale-evolution-inlet-lance-breakwater-joint.mjs'
import {create as online,decide as propose,order,stats,train,exportModel} from '../scripts/mistvale-evolution-inlet-lance-breakwater-watch-learn.mjs'
import {seatFor} from '../scripts/mistvale-evolution-inlet-lance-breakwater-watch.mjs'
import {screening,verifyWatch} from '../scripts/mistvale-evolution-inlet-lance-breakwater-report.mjs'
import {revision} from '../scripts/mistvale-evolution-inlet-lance-breakwater-watch.mjs'

const eq=assert.deepEqual
const b={actions:27,rounds:10,win:false,losses:3,timeout:false,alive:false},y={...b,win:true,alive:true}
function sample(i){
  const n=2+i%3,c={n,goal:i%2?'leaders':'eliminate',slots:1,first:1,rich:3,size:3,fog:'all'}
  const board=new Proxy({army_n:6,army_front:2,enemy_n:7,army_hp:250},{get:(o,k)=>o[k]??0})
  const view={c,now:board,x:board}
  const x={players:n,round:14,fog:'partial',flags:'111',actions:2,early:0,own:12,visible:9,fronts:1,
    leader:.5,exposure:1,screen:0,healer:0,ranged:4,ready:1,volley:2,againstLord:0,threat:1,boost:0,
    ratio:1.5,counter:3.5,order:2,distance:2}
  return {i,seat:0,n,view,x,arm:'base',b,parent:'base',ys:{base:b,focus:y,paired:b,early:y}}
}
test('all five failures required, early-only and missed rescues kept separate',()=>{
  const t={choices:{both:'guild'},routes:{keep:'base',both:'base'},
    outcomes:{base:b,guild:b,line:b,foundry:b,caravan:b}}
  eq(classify(t),'unsolved')
  t.outcomes.foundry=y;eq(classify(t),'early')
  t.outcomes.guild=y;eq(classify(t),'missed')
  t.routes.both='guild';eq(classify(t),'win')
  delete t.outcomes.line
  assert.throws(()=>classify(t))
})
test('scheduled revisits cover every arm, different families on the first two passes',()=>{
  const a=Array.from({length:29},(_,k)=>sample(k))
  const rows=queue(a),jobs=schedule(rows.length),tried=rows.map(()=>[])
  eq(new Set(rows.map(t=>t.i)).size,29)
  eq(jobs.length,menu.length*rows.length)
  eq(jobs[12],{k:0,p:1})
  const state=create(input(rows[0].view,'base').length)
  for(const {k,p} of jobs){
    const q=rank(state,rows[k],tried[k],false)
    if(p===1)assert.notEqual(family(q.arm),family(tried[k][0]))
    if(tried[k].length===1)assert.equal(p,1)
    tried[k].push(q.arm)
    reward(state,rows[k],q,b,b)
  }
  assert.ok(tried.every(t=>new Set(t).size===menu.length))
  assert.ok(state.explored>0)
  assert.throws(()=>rank(state,rows[0],menu,false))
  assert.throws(()=>route(()=>{},'missing'))
})
test('replayed intervention must belong to this seat and respect the public R5 prefix',()=>{
  const a={kind:'end'},z={kind:'move',id:8}
  const mk=x=>{
    const trace=[[0,1,a],[1,5,a],[1,7,x]]
    return {trace,hash:traceHash(trace),result:{commands:[1,2],winner:1,losses:[1,0],rounds:7},
      terrain:'t',combat:0,repairs:[]}
  }
  const original=mk(a),one={data:mk(z),orders:[[],[{offset:2,round:7,action:z,stage:'command/breakwater'}]]}
  const r={seat:1,prefix:digest(original.trace.slice(0,1)),offset:1}
  eq(validateTrial(r,original,one).off,2)
  assert.throws(()=>validateTrial({...r,prefix:'incorrect'},original,one))
  one.orders[1]=[]
  assert.throws(()=>validateTrial(r,original,one),/tactical action/)
})
test('ridge weights, learned decisions, refusal to use labels in the live route',()=>{
  const h=ridge([{z:[1],w:1,y:{base:2}}],['base'],1)
  assert.ok(Math.abs(h.base[0]-.5)<1e-10)
  const rows=Array.from({length:36},(_,j)=>sample(j)),model=fit(rows)
  const plans=rows.map(t=>predict(model,{...t,get ys(){throw Error('Future outcome')}}))
  eq(select(score(rows,plans).play),'local')
  for(const p of plans)eq(p.routes.local,'focus')
  eq(predict(model,{...rows[0],parent:'guild'}).routes.local,'guild')
  eq(predict(model,{...rows[0],x:null}).active,false)
  eq(predict(model,{...rows[0],x:{...rows[0].x,round:5}}).active,false)
  assert.throws(()=>decide(model,rows[0].view,{...rows[0].x,counter:NaN}),/Invalid/)
  assert.throws(()=>fit([{...rows[0],ys:{base:b}}]))
})
test('rotating seats are balanced before any alarm or result',()=>{
  for(const n of [2,3,4]){
    const seats=Array.from({length:n*2},(_,i)=>{
      const j=i*3+n-2
      return seatFor(j,{i:468000+j,players:n})
    })
    for(let s=0;s<n;s++)eq(seats.filter(x=>x===s).length,2)
  }
  assert.throws(()=>seatFor(0,{i:468001,players:2}))
})
test('incomplete alarm results cannot update a player, original wins count against overrides',()=>{
  const q={offers:{escape:{},intercept:{}},features:[1,.5,.25]},s=online(3)
  const {routes}=propose(s,q),p=order(s,q,b)
  eq(routes.auto,'base')
  assert.throws(()=>train(s,q,routes,p,{base:b,escape:y}))
  eq(s,online(3))
  for(let k=0;k<4;k++)train(s,q,propose(s,q).routes,order(s,q,b),{base:b,escape:y,intercept:b})
  eq(propose(s,q).routes.auto,'escape')
  for(let k=0;k<9;k++)train(s,q,propose(s,q).routes,order(s,q,y),{base:y,escape:b,intercept:y})
  eq(exportModel(s).pick,'base')
  const r=stats([{routes:{},results:{base:b},priority:null},{routes,priority:p,results:{base:b,escape:y,intercept:b}}])
  eq([r.maps,r.offers,r.attempts,r.play.escape.gain,r.play.auto.wins],[2,1,2,1,0])
})
test('the monitor refuses tampered state and retains the parent after holdout regression',()=>{
  const data=win=>({play:{keep:{win:72,timeout:9},local:{win,gain:4,lost:7,timeout:16}}})
  const t=screening({cal:data(80),historical:data(69),pick:'local'})
  eq([t.hold.delta,t.hold.excessTimeout,t.retained],[-3,7,'keep'])
  const p={revision,split:'search',limit:360},row={j:0,seat:0,routes:{},priority:null,results:{base:b}}
  const item={j:0,seat:0,row,chain:digest(p),after:digest(null),total:stats([row])}
  const load=(_,tag)=>tag==='plan'?p:item
  eq(verifyWatch(1,load).maps,1)
  item.after='bad'
  assert.throws(()=>verifyWatch(1,load))
})
