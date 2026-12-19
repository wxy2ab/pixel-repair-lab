import test from 'node:test'
import assert from 'node:assert/strict'
import {panel} from '../scripts/mistvale-evolution-pivot-direction.mjs'
const score=(hash,win=false)=>({hash,win,actions:30,timeout:false})
function fixture(){
  const raw=[],trials=[]
  for(const p of [2,3,4]){
    for(let seat=0;seat<p;seat++){
      const id={seat,i:p},staged=score('base',seat===0)
      raw.push({...id,players:p,index:39,terrain:String(p),results:{staged,pressure:score('pressure')}})
      for(const arm of ['counter','weak','muster']){
        if(p===2&&arm==='weak')continue
        trials.push({...id,cut:seat===0?null:6,arm,repairs:0,
          score:seat===0?staged:score(arm,arm==='counter'&&seat===1)})
      }
    }
  }
  return [raw,trials]
}
test('duels alias the same target while the direct comparison uses only multiplayer maps',()=>{
  const {rows,summary}=panel(...fixture())
  assert.equal(rows.length,9)
  assert.equal(summary.active,6)
  assert.equal(summary.play.all.arms.weak.wins,4)
  assert.equal(summary.multi.all.pairs.counterVsWeak.gained,2)
  assert.equal(summary.search.all.arms.counter.wins,6)
  assert.equal(summary.extra.length,3)
})
test('a direction experiment rejects mismatched triggers and unverifiable unchanged games',()=>{
  const [raw,trials]=fixture()
  trials[1].cut=6
  assert.throws(()=>panel(raw,trials))
  trials[1].cut=null
  trials[1].score=score('different')
  assert.throws(()=>panel(raw,trials))
})
test('a direction experiment rejects a missing trial instead of quietly crediting the default',()=>{
  const [raw,trials]=fixture()
  trials.pop()
  assert.throws(()=>panel(raw,trials))
})
