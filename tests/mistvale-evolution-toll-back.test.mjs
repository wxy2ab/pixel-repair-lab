import {test} from 'node:test'
import assert from 'node:assert/strict'
import {hiring} from '../scripts/mistvale-evolution-toll-recruit.mjs'
import {nextTurns} from '../scripts/mistvale-evolution-toll-follow.mjs'
import {returnPlan} from '../scripts/mistvale-evolution-toll-back.mjs'

test('a response window wraps by physical seat, not by the global round',()=>{
  const first={offset:0,round:7,action:{id:9}}
  const attack={kind:'attack',target:9},end={kind:'end'}
  const trace=[[1,7,end],[2,7,attack],[0,8,attack],[1,8,{kind:'recruit'}],[1,8,end],[2,8,attack],
    [0,9,{kind:'attack',target:2}],[1,9,{kind:'hireHero'}],[1,9,end]]
  const a=nextTurns({trace},1,first,1),b=nextTurns({trace},1,first,3)
  assert.deepEqual([a.attacks,a.acted,a.bought,a.firstAttack],[2,1,1,1])
  assert.deepEqual([b.attacks,b.acted,b.bought],[3,2,2])
  assert.equal(hiring(trace,1,9),1)
  assert.equal(hiring(trace,0,7),0)
})
test('only an actual empty recruit cell and a fully known route can restore hiring',()=>{
  const chief={x:0,y:0,z:0,side:0,type:'leader',id:2,hp:30,mp:3}
  const origin={...chief,x:1}
  const map={w:3,h:1,spawns:[origin],tiles:['.kc']}
  const s={side:0,phase:'playing',units:[chief],gold:[10,0]}
  const P={v4Visible:v=>v,distance:(a,b)=>Math.abs(a.x-b.x),townLimits:()=>({actions:1}),
    mapOf:()=>map,moves:()=>[{x:1,y:0,z:0,cost:1,path:[{x:1,y:0,z:0}]}],
    recruitCells:q=>q.units[0].x===1?[{x:2,y:0}]:[]}
  const r=returnPlan(P,s)
  assert.equal(r.free,1)
  assert.equal(r.action.x,1)
  assert.equal(chief.x,0)
  assert.equal(returnPlan({...P,recruitCells:()=>[]},s),undefined)
  assert.equal(returnPlan(P,{...s,gold:[9,0]}),undefined)
  assert.equal(returnPlan({...P,explored:(_,p)=>p.x!==1},{...s,fog:true}),undefined)
  assert.equal(returnPlan({...P,defensePreview:()=>({failed:true})},s),undefined)
})
