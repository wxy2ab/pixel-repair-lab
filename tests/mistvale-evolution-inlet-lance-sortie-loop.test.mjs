import assert from 'node:assert/strict'
import test from 'node:test'
import {vector,decide,old} from '../scripts/mistvale-evolution-inlet-lance-sortie-pick.mjs'
import {exportPolicy,example,init,replay,score,teach} from '../scripts/mistvale-evolution-inlet-lance-sortie-train.mjs'
import {task,seats,order,explore} from '../scripts/mistvale-evolution-inlet-lance-sortie-loop.mjs'
import {proposal,summary} from '../scripts/mistvale-evolution-inlet-lance-sortie-transfer.mjs'
import {stats} from '../scripts/mistvale-evolution-inlet-lance-sortie-city.mjs'
import {frontier,cost,costs} from '../scripts/mistvale-evolution-inlet-lance-sortie-report.mjs'
import {warm} from '../scripts/mistvale-evolution-inlet-lance-sortie-fit.mjs'
const eq=assert.deepEqual
const c={goal:'leaders',n:2,race:5,first:1,rich:2,city:0,slots:1,fog:'all'}
const w={distance:.5,lead:.25,water:0,cover:.15,visible:0,mobile:.7,shield:.1,guard:0,gold:.5,clear:0}
const x=vector(c,w)
const b={win:false,timeout:false,losses:3,rounds:5,actions:10,hash:'a'}
const y={...b,win:true,hash:'b'}
test('opening drops outcomes, ids, hidden seed and all other faction data',()=>{
  const trap={get winner(){throw Error('outcome')},get seed(){throw Error('seed')},get races(){throw Error('rivals')}}
  eq(vector(Object.assign(Object.create(trap),c),Object.assign(Object.create(trap),w)),x)
  assert.throws(()=>vector({...c,goal:'eliminate'},w))
  assert.throws(()=>vector(c,{...w,water:NaN}))
  assert.equal(new Set(order).size,360)
  for(const n of [2,3,4]){
    const ids=Array.from({length:n},(_,i)=>i),m={players:n,seats:ids,config:{victory:'leaders'}}
    eq(ids.flatMap(k=>seats(m,k)),n===2?[0,1,0,1]:ids)
    eq(seats({...m,config:{victory:'eliminate'}},0),[])
  }
})
test('guarded fallback cannot erase a better positive player',()=>{
  const s=init()
  s.credit.faction.gain=6
  s.credit.guarded.lost=2
  eq(exportPolicy(s).pick,'faction')
  s.credit.faction.lost=10
  eq(exportPolicy(s).pick,'base')
})
test('a paired advantage does not transfer blindly to another faction or team size',()=>{
  const state=init()
  for(let i=0;i<8;i++)state.history.push(example(x,b,old,{column:b,arrow:y}))
  const model=exportPolicy(state)
  eq(decide(model,x,old).routes.auto,'arrow')
  eq(decide(model,{...x,race:1},old).routes.auto,'base')
  eq(decide(model,{...x,n:3},old).routes.auto,'base')
  const labels=model.rows[0].labels.arrow
  eq(Object.keys(labels),['swing','delay'])
})
test('budget exhaustion hides outcomes and an earlier win can be improved again',()=>{
  const state=init(),calls=[]
  const r=replay(state,x,b,['a','b','c'],(name,left)=>{
    calls.push(name)
    if(left<8)return {cost:left}
    return {cost:8,y:{...y,actions:8,losses:calls.length===1?2:1}}
  },true)
  eq([r.spent,r.best.length,r.log.at(-1).status,new Set(calls).size],[20,2,'cap',3])
  assert.throws(()=>replay(state,x,b,['a'],()=>({cost:1}),true))
  assert.throws(()=>replay(state,x,b,['a'],()=>({cost:10,y:{...y,actions:15}}),true))
})
test('complete alternatives are billed separately and no seat trains on an incomplete board',()=>{
  const state=init(),model=exportPolicy(state)
  const rows=[0,1].map(k=>{
    const t=task(model,model,77,k,{...x,first:1-k})
    const seen=[]
    const r=explore(state,t,b,a=>{assert.ok(!seen.includes(a));seen.push(a);return {y:a==='column'?y:b}})
    eq(seen.length,4)
    return r
  })
  const counts=score(rows)
  eq([counts.n,counts.alternatives,counts.commands,counts.distinct],[2,8,80,2])
  eq([counts.search.fixed.spent,counts.search.fixed.rescue,counts.play.column.gain],[40,0,2])
  const invalid=structuredClone(rows)
  delete invalid[1].results.wing
  assert.throws(()=>teach(state,model,invalid))
  eq(state,init())
  teach(state,model,rows)
  eq(state.history.length,2)
  assert.throws(()=>teach(state,model,rows))
})
test('frozen holdout retains abstentions and separable alternate pilots',()=>{
  const model=exportPolicy(init())
  const q={...proposal(model,x),x,results:{base:b,arrow:y,column:b},trials:{arrow:{borrow:true},column:{borrow:false}}}
  const z={...proposal(model,{...x,race:2}),x:{...x,race:2},results:{base:y},trials:{}}
  const s=summary([q,z])
  eq([s.maps,s.games,s.reused,s.play.auto.wins,s.play.auto.n,s.races[5].arrow.gain],[1,2,1,1,2,1])
  const r=stats([{i:7194,arm:'arrow',s:{first:0,off:0},b,y},{i:9,arm:'base',s:{first:1,off:1},b:y,y:b}])
  eq([r.all.saved,r.other.saved,r.other.lost],[1,0,1])
})
test('frozen player can be reconstructed without reading later map labels',()=>{
  const {state,seen,model}=warm()
  eq([seen.size,state.history.length,model.pick],[84,168,'faction'])
  eq(decide(model,x,old).routes.auto,'arrow')
  eq(decide(model,{...x,race:1},old).routes.auto,'base')
})
test('different Pareto wins survive the same budget but duplicated orders never inflate the count',()=>{
  const arms=['fast','cheap','copy','slow']
  const fast={...y,rounds:2,losses:2,actions:4}
  const cheap={...y,rounds:3,losses:0,hash:'c',actions:5}
  const slow={...y,rounds:4,losses:0,hash:'d',actions:8}
  const results={base:b,fast,cheap,copy:fast,slow}
  const run=replay(init(),x,b,arms,(a,left)=>results[a].actions>left?{cost:left}:{cost:results[a].actions,y:results[a]},false)
  const t={arms,results,runs:{fixed:run,adaptive:run}}
  eq(run.best,['fast'])
  eq(frontier(t,arms),['fast','cheap'])
  eq(cost(t,'fixed'),{spent:20,first:4,options:['fast','cheap']})
  eq(costs([t]).fixed,{hits:1,untilFirstOrEnd:4,multi:1})
  run.log.at(-1).status='hit'
  assert.throws(()=>cost(t,'fixed'))
})
