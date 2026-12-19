import test from 'node:test'
import assert from 'node:assert/strict'
import {digest} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {traceHash} from '../scripts/mistvale-evolution-rescue.mjs'
import {check} from '../scripts/mistvale-evolution-crossfire-trial-run.mjs'

const seat=1,round=6,t={seat,terrain:'board'}
const shot={kind:'attack',id:2,target:8,attack:0}
const hunt={kind:'attack',id:4,target:9,attack:1}
const move={kind:'move',id:4,x:6,y:7,z:0}
const end={kind:'end'}
const opening=[[0,round,end],[seat,round,shot]]
function data(actions,events=[]){
  const trace=[...opening,...actions.map(a=>[seat,round,a])]
  return {trace,hash:traceHash(trace),terrain:t.terrain,combat:5,events,
    result:{winner:seat,reason:'leader',rounds:round,losses:[1,0],commands:[1,1+actions.length]}}
}
function sample(plan,sent){
  const proposal={round,unit:{id:2},hunt:plan}
  const point={offset:2,hash:digest(opening),proposal}
  const log=[{proposal,arm:'hunt',sent}]
  const events=sent.map((action,j)=>({action,stage:action.kind==='attack'?'response-hit':'response-hunt',round,offset:2+j}))
  return {point,game:{log,data:data([...sent,end],events)}}
}
test('no chance and cover-only chance must keep all control commands',()=>{
  const old=data([end])
  assert.equal(check(t,old,null,{log:[],data:old}),null)
  assert.throws(()=>check(t,old,null,{log:[],data:data([hunt,end])}))
  const {point,game}=sample(null,[])
  assert.equal(check(t,old,point,game),null)
  assert.throws(()=>check(t,old,point,{...game,data:data([move,end])}))
  assert.throws(()=>check(t,old,null,game))
})
test('hunt can move then fire after the original attack even if the first move was unchanged',()=>{
  const old=data([move,end])
  const {point,game}=sample({move,attack:hunt},[move,hunt])
  assert.equal(check(t,old,point,game).offset,3)
  assert.throws(()=>check(t,old,{...point,offset:1},game))
  assert.throws(()=>check(t,old,point,{...game,log:[...game.log,...game.log]}))
  const missing=structuredClone(game)
  missing.data.events.pop()
  assert.throws(()=>check(t,old,point,missing))
})
test('direct hunt and blocked follow-up count only commands actually sent',()=>{
  const old=data([end])
  const direct=sample({move:null,attack:hunt},[hunt])
  assert.equal(check(t,old,direct.point,direct.game).offset,2)
  const blocked=sample({move,attack:hunt},[move])
  assert.throws(()=>check(t,old,blocked.point,blocked.game))
  blocked.game.log[0].blocked=true
  assert.equal(check(t,old,blocked.point,blocked.game).action.kind,'move')
  assert.throws(()=>check(t,{...old,combat:42},blocked.point,blocked.game))
})
