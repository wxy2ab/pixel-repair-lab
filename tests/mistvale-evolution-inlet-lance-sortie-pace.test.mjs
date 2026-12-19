import assert from 'node:assert/strict'
import test from 'node:test'
import {choose,depart,signal} from '../scripts/mistvale-evolution-inlet-lance-sortie-timing.mjs'
import {prelude,label,result} from '../scripts/mistvale-evolution-inlet-lance-sortie-pace.mjs'
const eq=assert.deepEqual
const win={win:true,losses:1,rounds:5,timeout:false},fail={...win,win:false}
test('R3 commitment validates both timing and the common prefix before scoring',()=>{
  const data={trace:[[0,1,{}],[1,1,{}],[1,2,{}],[0,3,{}],[1,3,{kind:'end'}]]}
  const z=structuredClone(data)
  z.trace[4][2].kind='move'
  eq(prelude(data,1),prelude(z,1))
  z.trace[3][2].kind='attack'
  assert.notDeepEqual(prelude(data,1),prelude(z,1))
  assert.throws(()=>prelude(data,2))
})
test('departure requires public round 3 information and no hidden label',()=>{
  const model={weights:[0,1],margin:.02}
  eq(choose(model,[1,.021]),'column')
  eq(choose(model,[1,.02]),'arrow')
  assert.throws(()=>choose(model,[1,NaN]))
  eq(signal({},{round:2}),null)
  eq(signal({},{round:3,side:0,config:{sides:3}}),null)
  const turns=depart(a=>()=>()=>a,model)({},null,null,()=>{})
  eq(turns({round:1}),'arrow')
  eq(turns({round:2}),'arrow')
})
test('earlier contact is never more important than actually winning',()=>{
  eq(label(win,fail),1);eq(label(fail,win),-1)
  eq(label({...win,losses:2,rounds:4},win),0)
  const ys={base:fail,arrow:win,column:fail}
  const counts=result([{track:'warm',choice:'arrow',ys},{track:'future',choice:'column',ys}])
  eq([counts.warm.timing,counts.future.timing,counts.future.lost,counts.future.any],[1,0,1,1])
})
