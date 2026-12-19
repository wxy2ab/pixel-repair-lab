import assert from 'node:assert/strict'
import test from 'node:test'
import {stats} from '../scripts/mistvale-evolution-relief-town.mjs'
import {release} from '../scripts/mistvale-evolution-relief-resupply.mjs'

test('reject a supply choice outside the frozen comparison',()=>{
  assert.throws(()=>release({}, {}, {}, 'unknown', []),/Unknown supply order/)
})
test('count gains and losses per matched seat and distinguish trades from outcomes',()=>{
  const loss={wind:4,hires:2,score:{win:false,hash:'A',actions:20}}
  const win={wind:3,hires:1,score:{win:true,hash:'B',actions:15}}
  const {metrics}=stats([{continue:loss,heroes:win,return:loss},{continue:win,heroes:loss,return:win}])
  assert.deepEqual(metrics.heroes,{won:1,gained:1,lost:1,changed:2,wind:7,hires:3,actions:35})
  assert.equal(metrics.return.changed,0)
})
