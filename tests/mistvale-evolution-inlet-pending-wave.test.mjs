import assert from 'node:assert/strict'
import test from 'node:test'
import {select,difference,rollup} from '../scripts/mistvale-evolution-inlet-pending-wave.mjs'

const a=['retreat','wall'],b=['finish','cover']
const job={i:5,problem:'early',arms:a,alternate:b,rank:37}
const event=i=>({i,problem:'early',pair:a,novel:0,wins:0})
test('Ignore shared maps, other openings and mismatched failure causes in retry decisions',()=>{
  const unrelated=[event(5),{...event(1),problem:'timeout'},{...event(3),pair:b}]
  const r=select(job,[event(1),event(2),...unrelated],36)
  assert.deepEqual([r.sample,r.issue,r.pair,r.backup],[2,null,a,b])
})
test('Stagnation switches implementations after the fixed panel, keeping exploration',()=>{
  const history=[1,2,3].map(event)
  const pick=rank=>select({...job,rank},history,36)
  assert.equal(pick(35).change,false)
  assert.equal(pick(37).issue,'low-diversity')
  assert.deepEqual([pick(37).pair,pick(37).backup],[b,a])
  assert.equal(pick(39).change,false)
  assert.equal(select({...job,alternate:[]},history,36).change,false)
})
test('Repeated different traces without wins trigger a separate fallback',()=>{
  const history=[1,2,3,4,6,7].map(i=>({...event(i),novel:2}))
  assert.equal(select(job,history.slice(1),36).issue,null)
  assert.equal(select(job,history,36).issue,'no-win')
  assert.equal(select(job,[...history,{...event(9),wins:1}],36).issue,null)
})
test('First divergence is measured on commands, including a repeated or shortened trace',()=>{
  const old=[[1,4,{kind:'end'}],[2,5,{kind:'move',x:4,y:10}]]
  assert.equal(difference(structuredClone(old),old),null)
  const act=[2,5,{kind:'move',x:4,y:11}]
  assert.deepEqual(difference([old[0],act],old),{offset:1,now:act,was:old[1]})
  assert.deepEqual(difference([old[0]],old),{offset:1,now:null,was:old[1]})
})
test('Repeated trajectories cannot inflate unique wins or rescued seats',()=>{
  const t={novel:true,y:{win:true,timeout:false}},f={novel:false,y:{win:false,timeout:true}}
  const totals=rollup([{trials:[t,{...t,novel:false},t],choice:{change:true},feedback:[1,2]},
    {trials:[f,f],choice:{change:false},feedback:[1]}])
  assert.deepEqual(totals,{seats:2,trials:5,unique:2,wins:2,rescued:1,unchanged:1,switched:1,fallback:1,timeouts:2})
})
