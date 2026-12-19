import {test} from 'node:test'
import assert from 'node:assert/strict'
import {actions} from '../scripts/mistvale-evolution-inlet-ferry-lineup.mjs'
import {propose,trust} from '../scripts/mistvale-evolution-inlet-ferry-seed.mjs'
import {pick,fit,similarity,portfolio,simulate} from '../scripts/mistvale-evolution-inlet-ferry-shift.mjs'
const eq=assert.deepEqual
const scene={city:0,large:0,second:0,visible:1,position:.2,advantage:.1,power:.5,
  stock:.3,lead:.4,covered:.4,exposed:.2,mobile:.5,ranged:.2}
const ending=win=>({win,actions:110,rounds:10,losses:2,timeout:false})
function game(i,second){
  const x=Object.fromEntries([1,4,6].map(r=>[r,{...scene,second}]))
  const trials=Object.fromEntries(actions.map(q=>[q.name,{y:{...ending(q.name==='release7'||q.name==='release8'),hash:q.name}}]))
  return {i,x,trials,offset:{4:20,6:40},b:ending(false)}
}
test('timing is learned separately from live play and game type',()=>{
  const rows=[game(1,0),game(2,0),game(3,0)]
  const model=fit(rows)
  eq(pick(model,scene,1),'base')
  eq(pick(model,scene,4),'release7')
  eq(pick(model,{...scene,city:1},4),'base')
  assert.ok(similarity(scene,scene)>similarity(scene,{...scene,second:1}))
  assert.ok(model.every(t=>Object.keys(t).sort().join(',')==='delta,x'))
})
test('the optimizer gives no extra hit to a duplicate trajectory',()=>{
  const rows=[game(1,0),game(2,1)]
  for(const t of rows)t.trials.release8.y.hash=t.trials.release7.y.hash
  const order=portfolio(rows,rows[0].x,rows[0].b)
  eq(order[0],'release7')
  assert.notEqual(order[1],'release8')
  eq(new Set(order).size,actions.length)
  eq(simulate(rows[0],['release7','release8']).best,['release7'])
})
test('the four candidate programs use public rules and no map identifiers',()=>{
  const q={sides:2,victory:'leaders',mode:'war',size:4,fog:'off',townLimits:{actions:1},
    get seed(){throw Error('hidden')}}
  eq(propose(q),'late8')
  q.size=3;eq(propose(q),'wing-4')
  q.fog='all';eq(propose(q),'fog-3')
  q.mode='city';eq(propose(q),'column')
  q.sides=3;eq(propose(q),'base')
  q.sides=2;q.townLimits=null;eq(propose(q),'base')
})
test('same-seat evidence is required and past damage reduces trust',()=>{
  const saved={seat:0,name:'a',b:ending(false),y:ending(true)}
  const loss={...saved,b:saved.y,y:saved.b}
  eq(trust([saved,saved],'a',0),false)
  eq(trust([saved,saved,saved],'a',0),true)
  eq(trust([saved,saved,saved],'a',1),false)
  eq(trust([saved,saved,loss],'a',0),false)
})
