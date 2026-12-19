import {test} from 'node:test'
import assert from 'node:assert/strict'
import {root as trials} from '../scripts/mistvale-evolution-inlet-tide-finish.mjs'
import {get,digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {coverage,root} from '../scripts/mistvale-evolution-inlet-tide-status.mjs'
import {lessons,weights} from '../scripts/mistvale-evolution-inlet-tide-lessons.mjs'
import {forks} from '../scripts/mistvale-evolution-inlet-tide-examples.mjs'
import {results} from '../scripts/mistvale-evolution-inlet-tide-report.mjs'
import {classify} from '../scripts/mistvale-evolution-inlet-tide-witness.mjs'
const eq=assert.deepEqual
test('only complete, pre-start locks can be counted as forward panels',()=>{
  const flags=Array(12).fill(false)
  eq(classify('forward','forward',flags),'forward')
  eq(classify('forward','forward',flags.slice(1)),'retrospective')
  eq(classify('forward','retrospective',flags),'retrospective')
  eq(classify('retrospective','forward',flags),'retrospective')
  flags[11]=true
  eq(classify('forward','forward',flags),'retrospective')
})
test('verify new SEARCH rescues against the original seat, combat stream and terminal',()=>{
  const s=coverage(),key=digest(s)
  eq(get(root,key),s)
  eq([s.split,s.maps,s.n,s.solved,s.both,s.neither,s.remaining],['search',48,96,96,48,0,[]])
  eq([Object.keys(s.wins).length,s.wins['432969/0'].length],[6,2])
  const trial=get(trials,'summary')
  eq(trial.key,digest(get(trials,'plan')))
  eq(trial.rows.filter(t=>t.y.win).map(t=>t.label),['6+8','6+7','7+8'])
  eq(trial.rows[1].hits.map(t=>t[4]),[33,28,19,14,10,1,0])
  eq(trial.rows[1].link,s.wins['433011/1'][0].link)
})
test('a paired decision must belong to the same physical seat',()=>{
  const good={link:'win',trace:[[0,1,{kind:'end'}]],y:{win:true}}
  const bad={link:'loss',trace:[[1,1,{kind:'end'}]],y:{win:false}}
  assert.throws(()=>forks([good,bad]))
  assert.throws(()=>forks([good,{...bad,trace:good.trace}]))
})
test('equal total mass per terrain and prefix, targets stay separate',()=>{
  eq(weights(['x','y','y'].map(prefix=>({prefix}))),[.5,.25,.25])
  const data=lessons()
  eq([data.split,data.maps,data.rows.length],['search',6,25])
  for(const group of Map.groupBy(data.rows,r=>r.group).values()){
    assert.ok(Math.abs(group.reduce((n,t)=>n+t.weight,0)-1)<1e-9)
    for(const r of group){
      eq(Object.keys(r.input),['view','choices'])
      eq(r.target.suffixes[r.target.winner].y.win,true)
      eq(r.target.suffixes[1-r.target.winner].y.win,false)
    }
  }
})
test('sealed retrospective and independent development matches keep separate denominators',()=>{
  const s=results()
  eq([s.width,s.windows,s.targets],[88,34020,76372])
  eq([s.early.n,s.late.all.n,s.dev.summary.games],[432,216,512])
  eq([s.late.vsAny.all.gain,s.late.vsAny.all.loss],[0,0])
  eq(s.dev.summary.pairs.advanceVsBase.net,13)
})
