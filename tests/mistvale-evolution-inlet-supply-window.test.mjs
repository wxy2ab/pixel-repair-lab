import test from 'node:test'
import assert from 'node:assert/strict'
import {condition,pace} from '../scripts/mistvale-evolution-inlet-supply-pace.mjs'
import {handoff,rollup} from '../scripts/mistvale-evolution-inlet-supply-window.mjs'

const M={v4Visible:v=>v,townLimits:()=>({actions:1}),income:()=>5,stats:t=>t.stats,
  distance:(a,b)=>Math.abs(a.x-b.x),formation:t=>t.role,explored:(_,t)=>!t.hidden}
const unit=(x,role,side=0)=>({x,side,role,hp:30,type:role,stats:{hp:30,mp:3,reach:role==='archer'?2:1,heal:role==='priest'?5:0}})
const view=(...others)=>({phase:'playing',gold:[25],fog:true,round:6,units:[unit(0,'leader'),...others]})
test('Contact and formation checks use only visible units and current injuries',()=>{
  const ally=unit(5,'archer'),foe=unit(8,'line',1)
  ally.hp=10
  assert.equal(condition(M,view(ally,{...foe,hidden:true})).stop,null)
  assert.equal(condition(M,view(ally,foe)).stop,'heal')
  assert.equal(condition(M,{...view(ally,foe),bag:{potion:1}}).stop,null)
  assert.equal(condition(M,view(unit(2,'line',1))).stop,'commander')
  assert.equal(condition(M,view(unit(2,'line'),unit(3,'priest'),unit(3,'archer'),unit(4,'archer'))).stop,'formed')
  assert.equal(condition(M,{...view(),gold:[8]}).stop,'cash')
})
test('After a handoff later changes do not restart the purchasing programme',()=>{
  const turns=[],run=pace('line','adaptive')(M,{},()=>42,t=>turns.push(t))
  assert.equal(run(view(unit(1,'line',1))),42)
  assert.equal(run({...view(),round:7}),42)
  assert.equal(turns.length,1)
  assert.equal(turns[0].stop,'commander')
  assert.throws(()=>pace('line','oracle'))
})
test('All commands through the handoff are fixed for both sides',()=>{
  const data={trace:[[1,5,'buy'],[0,6,'march'],[1,6,'go']],combat:30,repairs:[]}
  const trial={data:structuredClone(data),observations:[{offset:2,value:{stage:'handoff',stop:'single',round:6}}]}
  trial.data.trace[2][2]='wait'
  assert.deepEqual(handoff({data},trial,1,'single'),{cut:2,reason:'single',round:6})
  trial.data.trace[1][2]='end'
  assert.throws(()=>handoff({data},trial,1,'single'))
})
test('Regressions, improvements and timeouts are not pooled',()=>{
  const y=(win,hash,losses)=>({win,hash,rounds:20,losses,actions:50,timeout:!win})
  const row={results:{long:y(true,'a',3),single:y(true,'b',2),adaptive:y(false,'c',0)}}
  const stats=rollup([row])
  assert.equal(stats.single.better,1)
  assert.equal(stats.adaptive.better,0)
  assert.equal(stats.adaptive.lost,1)
  assert.equal(stats.adaptive.timeouts,1)
})
