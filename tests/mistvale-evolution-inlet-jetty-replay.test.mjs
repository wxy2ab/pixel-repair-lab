import test from 'node:test'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {bank,schedule,rank} from '../scripts/mistvale-evolution-inlet-jetty-chain.mjs'
import {reader} from '../scripts/mistvale-evolution-inlet-jetty-budget.mjs'
import {parts,actions} from '../scripts/mistvale-evolution-inlet-jetty-actors.mjs'
import {timing,plans} from '../scripts/mistvale-evolution-inlet-jetty-surge.mjs'
import {route} from '../scripts/mistvale-evolution-inlet-jetty-duel.mjs'
import {root,setup} from '../scripts/mistvale-evolution-inlet-jetty-duel-match.mjs'
import {get,digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {terminal} from '../scripts/mistvale-evolution-fork-play.mjs'
import {verified} from '../scripts/mistvale-evolution-cairn-arena.mjs'
import {census} from '../scripts/mistvale-evolution-inlet-jetty-source.mjs'
import {queue,encoded,train} from '../scripts/mistvale-evolution-inlet-jetty-learn.mjs'
import {routes} from '../scripts/mistvale-evolution-inlet-jetty-policy.mjs'
import {initial,propose} from '../scripts/mistvale-evolution-inlet-jetty-trim.mjs'
const eq=assert.deepEqual
const hidden=()=>{throw Error('Hidden data read')}
test('over-budget search keeps the shortest win, detects stalls, and restarts with a different tactic',()=>{
  const results={base:{actions:100,win:false},staff:{actions:260,rounds:30,win:true},stores:{actions:240,rounds:28,win:true}}
  const entry={empty:true,results,links:{stores:'source'}}
  const start=initial(entry)
  eq([start.k,start.cap],['stores',200])
  eq(initial({...entry,empty:false}),null)
  eq(initial({...entry,results:{...results,bait:{actions:199,win:true}}}),null)
  const failed=[]
  for(let j=0;j<10;j++){
    const spec=propose(start,failed)
    if(j===3)eq([spec.stuck,spec.after],[true,'rush'])
    failed.push({spec,y:results.base})
  }
  eq(new Set(failed.map(t=>t.spec.turn+'/'+t.spec.after)).size,10)
  eq(propose(start,failed),null)
  eq(propose(start,[{y:{win:true,actions:200}},{y:{win:true,actions:180}}]),null)
})
test('search grants prefix credit only inside a common branch and cannot inspect an unpaid result',()=>{
  const y=(rounds,losses)=>({actions:4,win:true,rounds,losses})
  const a={trace:[1,2,3,4],result:y(8,3)},b={trace:[1,2,0,4],result:y(7,3)}
  const partial={trace:[1,2,7,8],get result(){return hidden()}}
  const run=bank(k=>reader({a,b,partial,alias:a}[k]),true)
  eq(run('a',4),{paid:4,total:4,y:a.result})
  eq(run('alias',1),{paid:0,total:4,y:a.result})
  eq(run('b',2),{paid:2,total:4,y:b.result})
  eq(run('partial',1),{paid:1,total:3})
  const plain=bank(k=>reader({a,b}[k]),false)
  const reuse=bank(k=>reader({a,b}[k]),true)
  eq(schedule({actions:3,win:false},['a','b'],plain).best,['a'])
  eq(schedule({actions:3,win:false},['a','b'],reuse).best,['a','b'])
  assert.throws(()=>schedule(y(10,4),['a','a'],reuse))
})
test('paid adaptation does not borrow losses or wins from another seat of the same map',()=>{
  const context={n:2,terrain:'a',players:2,goal:'leaders',limited:true,won:false,rounds:10}
  const rows=[{terrain:'a',context,actions:30,learn:{get log(){return hidden()}}}]
  eq(rank(rows,context,['a','b']),['a','b'])
})
test('three by three decisions and old stores do not collide',()=>{
  eq(new Set(actions.map(k=>parts(k).join('/'))).size,9)
  assert.throws(()=>parts('oracle'))
  assert.notEqual(encoded('stores'),'stores')
  const b={rounds:35,actions:1000,win:false,timeout:false}
  const a=queue([],{goal:'leaders',n:3},b,[{k:'stores',p:.2,cost:1}])
  eq(new Set(a.paired.map(t=>t.k)).size,9)
  const cold=train([],{})
  eq([cold.live.head,cold.live.player,cold.planner],[null,'shoal','old'])
})
test('live choice needs no completed outcome, map identity or search values',()=>{
  const c={n:2,goal:'leaders',city:0,slots:0,race:1,rich:2,size:3,fog:'all',first:1,get seed(){return hidden()}}
  const zero=Array(27).fill(0)
  const w={groups:{duel:{arms:['plain'],live:{local:[zero,zero]}}},live:{kind:'local',margin:.1,risk:0}}
  const tree={nx:27,bias:[0,0,0,0,.23,.01,0,0],trees:[]}
  const model={head:{tree,names:{board:[],matrix:[]},arms:['base','jetty-screen']},player:'active',
    get results(){return hidden()},get samples(){return hidden()}}
  eq(routes(model,w,c,{},{}).auto,'jetty-screen')
  eq(routes(model,w,c,null,null).auto,'base')
  eq(route({sides:3,victory:'leaders'}),'base')
  eq(route({sides:2,victory:'eliminate'}),'base')
  eq(route({sides:2,victory:'leaders',fog:'all'}),'west')
  eq(route({sides:2,victory:'leaders',fog:'off'}),'refuge')
})
test('two approaching enemies change reserve timing without peeking at enemy stock',()=>{
  const M={distance:(u,p)=>Math.abs(u.x-p.x),stats:u=>u}
  const team=Array.from({length:2},()=>({x:6,reach:3,mp:5}))
  const s={bag:{tailwind:1},round:7,get gold(){return hidden()}}
  const eta=foes=>timing(M,s,{x:0},team,foes,{x:17},plans.column)
  eq(eta([]).release,false)
  eq(eta(team).release,true)
  eq(eta(team.map(u=>({...u,x:27}))).release,false)
})
test('the population covers all seats with whole-map batches and a distinct hard-seat flag',()=>{
  const p=census()
  eq(p.tasks.length,648)
  eq(p.tasks.filter(t=>t.empty).length,230)
  eq(p.batches.length,36)
  for(const a of p.batches){
    eq(a.map(i=>p.maps.find(m=>m.i===i).players),[2,2,3,3,4,4])
    for(const i of a)eq(p.tasks.filter(t=>t.i===i).map(t=>t.seat).sort(),p.maps.find(m=>m.i===i).seats)
  }
})
test('combined policy reproduces all five paid fork outcomes in full games without repairs',
  {skip:!existsSync(join(root,'pilot.json'))},()=>{
    const {plan,key}=setup(),pilot=get(root,'pilot'),rows=Array.from({length:5},(_,j)=>get(root,'seat-'+j))
    eq([key,digest(rows),pilot.wins],[pilot.key,pilot.hash,5])
    for(const row of rows){
      const map=plan.maps.find(m=>m.i===row.i)
      const {one,link}=verified(root,key,map,row.seat,'duel')
      eq([link,one.data.repairs,terminal(one.data,row.seat)],[row.link,[],row.branches[route(map.config)].y])
      assert.ok(row.results.duel.win&&!row.results.base.win)
      assert.ok(row.results.duel.actions<=2*row.results.base.actions)
    }
  })
