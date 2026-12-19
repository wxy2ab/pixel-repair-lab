import test from 'node:test'
import assert from 'node:assert/strict'
import {diagnose,decisions} from '../scripts/mistvale-evolution-inlet-purse-switch.mjs'
import {diagnosis} from '../scripts/mistvale-evolution-inlet-purse-status.mjs'

const win={win:true,timeout:false},loss={win:false,timeout:false}
const rows=[200,201,202].map(index=>({index,rule:'leaders',invest:{actions:1},
  a:{mixed:'base'},results:{base:loss,guild:win},y:{mixed:loss,grid:win,army:win,state:win}}))
test('requires prior batches, a repeated opening and two independently scored alternatives',()=>{
  assert.throws(()=>diagnose(rows,202))
  assert.ok(!diagnose(rows.slice(1),203).leaders.enabled)
  const signals=diagnose(rows,203)
  assert.ok(signals.leaders.enabled&&!signals.eliminate.enabled)
  const several=structuredClone(rows)
  several.at(-1).a.mixed='caravan'
  assert.ok(!diagnose(several,203).leaders.enabled)
  const draw=structuredClone(rows)
  draw.at(-1).y.state={win:false,timeout:true}
  assert.ok(!diagnose(draw,203).leaders.enabled)
})
test('gated choices use only opening features and keep the fallback on disagreement',()=>{
  const make=arm=>({open:{arms:[arm],kind:'quota',weights:{all:{[arm]:1}}},margin:0})
  const models={army:make('line'),state:make('guild'),quota:make('caravan')}
  const signals=diagnose(rows,203)
  const q={rule:'leaders',race:1,invest:{actions:1},
    get results(){throw Error('outcome')},get enlist(){throw Error('future turn')}}
  assert.deepEqual(decisions(signals,models,q),{mixed:'caravan',army:'line',state:'guild',agreement:'caravan'})
  assert.equal(decisions(signals,{...models,state:models.army},q).agreement,'line')
  q.invest.actions=3
  assert.deepEqual([...new Set(Object.values(decisions(signals,models,q)))],['line'])
})
test('separates failure to select an existing win from failure to produce a winning route',()=>{
  const sample=structuredClone(rows)
  sample[1].results.guild=loss
  const a=diagnosis(sample)['leaders/one']
  assert.deepEqual([a.seats,a.missedChoice,a.noWinningRoute,a.singleRoute],[3,2,1,true])
})
