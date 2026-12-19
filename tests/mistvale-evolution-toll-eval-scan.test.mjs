import assert from 'node:assert/strict'
import {test} from 'node:test'
import {digest} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {rowOf,validate} from '../scripts/mistvale-evolution-toll-eval-scan.mjs'

const key=digest('scan'),map={index:14731,i:530316,players:2,seats:[0,1]}
const base={link:digest('control'),game:{data:{trace:[
  [0,6,{kind:'move',id:1,x:5,y:5,z:0}],[0,6,{kind:'end'}],[1,6,{kind:'end'}]
]}}}
const step={reason:'move',action:{kind:'move',id:1,x:4,y:5,z:0},benefit:3.25}
function fixtures(){
  const first={offset:1,round:6,step:structuredClone(step)}
  const frames=[{offset:0,round:6,direct:true,change:{partners:2},forecast:{victory:.3,danger:.4},outcome:{targeted:true}}]
  const rows=[rowOf(map,0,{lord:1,first,frames}),rowOf(map,1,{lord:2,first:null,frames:[]})]
  return {first,frames,rows}
}
function item(rows){
  return {key,i:map.i,anchor:base.link,rows,link:digest([key,map.i,base.link,rows])}
}
test('Preserves predict.first, negative response and evidence for each seat without exposing the later outcome',()=>{
  const {first,frames,rows}=fixtures(),entry=JSON.parse(JSON.stringify(item(rows)))
  assert.equal(validate(entry,key,map,base),entry)
  assert.deepEqual(entry.rows[0].first,first)
  assert.deepEqual(entry.rows[0].first.step.action,step.action)
  assert.equal(entry.rows[1].first,null)
  const save=()=>rowOf(map,0,{lord:1,first,frames})
  frames[0].outcome.targeted=false
  assert.deepEqual(save(),rows[0])
  assert.ok(!JSON.stringify(entry).includes('targeted'))
  frames[0].forecast.danger=.9
  assert.notEqual(save().proof,rows[0].proof)
})
test('Rejects a missing slot, mismatched parent, substituted seat or non-end pivot even with a fresh digest',()=>{
  const {rows}=fixtures(),record=item(rows)
  assert.throws(()=>validate(record,key,map,{...base,link:digest('other')}))
  assert.throws(()=>validate(record,digest('stale'),map,base))
  for(const mutate of [
    xs=>xs.pop(),xs=>xs.reverse(),xs=>xs[1].seat=0,xs=>xs[0].index++,
    xs=>xs[0].first.offset=0,xs=>xs[0].first.offset=2,xs=>xs[0].first.round++,
    xs=>xs[0].first.step.action.id++,xs=>xs[0].first.step.reason='heal',
    xs=>xs[0].proof='invalid',xs=>xs[0].frames=0
  ]){
    const xs=structuredClone(rows)
    mutate(xs)
    assert.throws(()=>validate(item(xs),key,map,base))
  }
  record.rows[0].first=null
  assert.throws(()=>validate(record,key,map,base))
})
