import test from 'node:test'
import assert from 'node:assert/strict'
import {digest} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {check} from '../scripts/mistvale-evolution-sequence-eval-run.mjs'

const t={seat:1,terrain:'terrain'}
const shot={kind:'attack',id:3,target:7,attack:0}
const upgrade={kind:'promote',id:3,branch:0}
const move={kind:'move',id:4,x:3,y:7,z:0}
const attack={kind:'attack',id:4,target:9,attack:0}
const opening=[[0,5,{kind:'end'}],[1,5,shot]]
const data=(actions,events=[])=>{
  const trace=[...opening,...actions.map(a=>[1,5,a])]
  return {trace,hash:digest(trace),terrain:t.terrain,combat:2,result:{winner:1},events}
}
const point={offset:2,hash:digest(opening),proposal:{round:5,unit:{id:3}}}
const proposed={line:[{move,attack}]}
const info={choice:'team',point:point.proposal,proposed,steps:[proposed],changed:false,delayed:1,kept:2,sent:[]}
const control=data([upgrade,move,attack])
test('no decision point and no available plan require exact terminal equivalence',()=>{
  assert.equal(check(t,control,null,null,{log:[],data:control}),null)
  const noPlan={...info,proposed:null,kept:0,delayed:0,steps:[]}
  assert.equal(check(t,control,point,null,{log:[noPlan],data:control}),null)
  assert.throws(()=>check(t,control,point,null,{log:[noPlan],data:data([attack])}))
  assert.throws(()=>check(t,control,null,null,{log:[],data:{...control,result:{winner:0}}}))
})
test('matching a full movement and attack after a promotion never counts as replacement',()=>{
  assert.equal(check(t,control,point,proposed,{log:[info],data:control}),null)
  assert.throws(()=>check(t,control,point,proposed,{log:[{...info,kept:1}],data:control}))
  assert.throws(()=>check(t,control,point,proposed,{log:[info,info],data:control}))
  assert.throws(()=>check(t,control,point,proposed,{log:[info],data:data([upgrade,move,shot])}))
})
test('a pending shot can differ after the shared move and must be linked to that precise offset',()=>{
  const original={...attack,target:8}
  const before=data([upgrade,move,original])
  const event={offset:4,round:5,stage:'sequence',action:attack}
  const log=[{...info,kept:1,replaced:original,changed:true,sent:[attack]}]
  const game={log,data:data([upgrade,move,attack],[event])}
  assert.equal(check(t,before,point,proposed,game).offset,4)
  assert.throws(()=>check(t,before,point,proposed,{log,data:data([upgrade,move,attack])}))
  assert.throws(()=>check(t,before,point,proposed,{...game,log:[{...log[0],replaced:attack}]}))
  assert.throws(()=>check(t,before,point,proposed,{...game,data:{...game.data,combat:17}}))
  assert.throws(()=>check(t,before,{...point,hash:'wrong'},proposed,game))
})
test('a cancelled attack is absent from the actual command trace',()=>{
  const proposedMove={...move,x:8}
  const decision={line:[{move:proposedMove,attack}]}
  const event={offset:3,round:5,stage:'sequence',action:proposedMove}
  const decisionLog={...info,proposed:decision,steps:[decision],changed:true,kept:0,
    cancelled:true,sent:[proposedMove],replaced:move}
  const game={log:[decisionLog],data:data([upgrade,proposedMove],[event])}
  assert.equal(check(t,control,point,decision,game).offset,3)
  assert.throws(()=>check(t,control,point,decision,{...game,log:[{...decisionLog,cancelled:false}]}))
})
