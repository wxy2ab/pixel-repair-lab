import {test} from 'node:test'
import assert from 'node:assert/strict'
import {planFor,combine} from '../scripts/mistvale-evolution-tideline-hit-late.mjs'

const attempts=()=>Array.from({length:6},(_,j)=>({arm:'try'+j,n:j+1,q:{go:j+3},report:{kills:0,alive:10},
  result:{win:false,losses:3,rounds:13}}))

test('wings starts from the very same kill prefix as the earlier redirect',()=>{
  const paid=attempts()
  paid[2].report.kills=1
  paid.push({...paid[2],arm:'redirect',n:7,parent:paid[2].arm})
  const plans=planFor(paid)
  assert.deepEqual(plans,[{arm:'wings',opening:paid[2].q,parent:paid[2].arm}])
  const extra=[{n:8,q:plans[0],result:{win:true,rounds:7,losses:2}}]
  const [joined]=combine([{idx:0,paid}],new Map([[0,extra]]))
  assert.equal(joined.best,8)
  paid[6].parent=paid[1].arm
  assert.throws(()=>planFor(paid))
})

test('no-kill seats get two different starts and an improved second win is retained',()=>{
  const paid=attempts(),plans=planFor(paid)
  assert.deepEqual(plans.map(t=>t.move.start),[1,4])
  const extra=plans.map((q,i)=>({n:7+i,q,result:{win:true,rounds:9-i,losses:1}}))
  const [joined]=combine([{idx:0,paid}],new Map([[0,extra]]))
  assert.equal(joined.first,7)
  assert.equal(joined.best,8)
  paid[0].result.win=true
  assert.throws(()=>planFor(paid))
})
