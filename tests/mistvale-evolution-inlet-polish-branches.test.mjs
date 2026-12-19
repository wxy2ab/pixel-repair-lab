import assert from 'node:assert/strict'
import test from 'node:test'
import {menu,promote,prefix,learn} from '../scripts/mistvale-evolution-inlet-polish-branches.mjs'

const before={win:true,rounds:23,losses:14,hash:'parent'}
const best={win:true,rounds:22,losses:8,hash:'incumbent'}
const choice=(method,id)=>({method,action:{kind:'move',id}})
const point={round:19,offset:5,x:{pairs:true},loss:2,choices:[
  choice('finish',1),choice('rotate',1),choice('cover',2),choice('advance',3)]}
const group='leaders/limited/2'
test('Avoid previously tried edits and duplicate first actions while preserving later edits',()=>{
  const edits=[{round:18,method:'rotate'},{round:21,method:'cover'}]
  const rows=[{point,method:'cover',before:best,action:{kind:'move',id:2},
    edits:[edits[0],{round:19,method:'cover'},edits[1]]}]
  const picks=menu({},group,before,[point],edits,rows)
  assert.equal(picks.length,2)
  assert.deepEqual(picks.map(p=>p.action.id).sort(),[1,3])
  for(const p of picks)assert.deepEqual(p.edits.map(t=>t.round),[18,19,21])
  assert.deepEqual(menu({},group,before,[],edits,rows),[])
})
test('Only verified, unique wins strictly better than the current incumbent can become parents',()=>{
  const hit={after:{win:true,rounds:22,losses:7},confirmed:true}
  assert.equal(promote(best,[{...hit,after:{...hit.after,rounds:23}},{...hit,confirmed:false},
    {...hit,duplicate:true},{...hit,after:best}]),null)
  assert.equal(promote(best,[hit]),hit)
})
test('No feedback from another seat of this map',()=>{
  const row={point,method:'advance',before,after:best,accepted:true}
  const prior=[1,2,1].map(i=>({i,group,row}))
  assert.equal(learn(prior,1).advance.hits,1)
  assert.equal(learn(prior,2).advance.hits,2)
})
test('Reused prefixes must reproduce orders and observations in addition to moves',()=>{
  const move={kind:'end'}
  const old={data:{combat:1,trace:[[0,1,move],[0,2,move]],repairs:[]},
    observations:[{offset:0,value:3}],orders:[[{offset:0}]]}
  const a=structuredClone(old),p={point:{round:2,offset:1},action:{kind:'attack'}}
  a.data.trace[1][2]=p.action
  a.observations.push({offset:1,value:4})
  prefix(old,a,0,p)
  a.observations[0].value=6
  assert.throws(()=>prefix(old,a,0,p))
  a.observations[0].value=3
  a.orders[0]=[]
  assert.throws(()=>prefix(old,a,0,p))
})
