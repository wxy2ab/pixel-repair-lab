import assert from 'node:assert/strict'
import test from 'node:test'
import {drive,accept,propose,total,weights} from '../scripts/mistvale-evolution-inlet-ladder-climb.mjs'
const eq=assert.deepEqual
const y={win:true,rounds:42,losses:70,actions:600}
test('a saved game is carried forward only when the new parent is strictly improved',()=>{
  const a={y:{...y,losses:50}},b={y:{...y,rounds:40}}
  eq(accept(y,[a,b]),b)
  eq(accept(b.y,[a,b,{y:{...y,rounds:38,losses:80}},{y:{...y,win:false,rounds:1,losses:0}}]),null)
  assert.throws(()=>accept({...y,win:false},[a]))
})
test('planned edits must be in strict chronological order, including multiple attacks in one turn',()=>{
  const a={shot:3,offset:13,round:5},b={shot:4,offset:16,round:5}
  assert.equal(typeof drive([a,b]),'function')
  for(const edits of [[b,a],[a,a],[a,{...b,offset:12}],[]])assert.throws(()=>drive(edits))
})
test('include a paired fixed action, do not duplicate it, widen to another phase after a plateau',()=>{
  const row=(round,score)=>({score,edit:{round}})
  const x=row(12,1),y=row(13,3),z=row(18,-1)
  eq(propose([],true),[])
  eq(propose([x],true),[x])
  eq(propose([x,y,z],false),[y,x])
  eq(propose([y,x,z],true),[y,x,z])
  eq(propose([x,y,z],true),[y,x,z])
  eq(weights([]),null)
  assert.ok(weights([{v:[1,.5],score:-1,w:1}])[0]<0)
})
test('a second and third edit are counted once per seat and all failed attempts remain charged',()=>{
  const trial={y,better:true,ranked:true,fixed:true}
  const win={...y,rounds:41,losses:66},more={...y,rounds:36,losses:63}
  const steps=[{y,choices:2,accepted:'a',trials:[{...trial,y:win},{...trial,y:{...y,win:false},better:false,fixed:false,ranked:false}]},
    {y:win,choices:1,accepted:'b',trials:[{...trial,y:{...more,actions:1201}}]}]
  const d=total([{start:{y},steps,end:{y:more}},{start:null}])
  eq(d,{seats:2,parents:1,available:1,tests:2,trials:3,orders:2401,lost:1,improved:1,edits:2,ranked:1,fixed:1,rounds:6,losses:7})
})
