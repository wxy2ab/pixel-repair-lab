import assert from 'node:assert/strict'
import test from 'node:test'
import {history,sameAssignment} from '../scripts/mistvale-evolution-entry-sector-archive.mjs'
import {combine} from '../scripts/mistvale-evolution-march-recover.mjs'

function example(){
  const old={id:'x',mode:'old',orders:Array(8).fill(0),result:{rounds:9,losses:1}}
  const better={...old,mode:'sector',orders:Array(11).fill(1),result:{rounds:9,losses:0}}
  const tie={...better,mode:'other'}
  const ids=['x','y']
  const root={ids,best:[old],remaining:['y'],training:{total:2,after:1}}
  const prior={ids,previous:'root',extra:[better],...combine(root,[better])}
  const current={ids,previous:'prior',extra:[tie],...combine(prior,[tie]),
    cumulative:{previous:'root',added:[],improved:['x'],training:{total:2,before:1,after:1}}}
  return {current,prior,lookup:key=>({root,prior})[key]}
}
test('a lower-loss replay wins at equal duration without increasing coverage',()=>{
  const {current,lookup}=example()
  const {baseline,extra}=history(current,lookup)
  const merged=combine(baseline,extra)
  assert.deepEqual(extra.map(t=>t.mode),['sector','other'])
  assert.equal(merged.best[0].mode,'sector')
  assert.deepEqual(merged.added,[])
  assert.deepEqual(merged.improved,['x'])
  assert.deepEqual(merged.training,{total:2,before:1,after:1})
})
test('detect cycles, invalid totals, reordered maps and a silently replaced tie',()=>{
  for(const edit of [
    ({prior})=>prior.previous='prior',
    ({current})=>current.cumulative.training.after++,
    ({prior})=>prior.ids=['y','x'],
    ({current})=>current.best=[current.extra[0]]
  ]){
    const f=example()
    edit(f)
    assert.throws(()=>history(f.current,f.lookup),assert.AssertionError)
  }
})
test('the new policy may change decisions but not the physical assignment',()=>{
  const old={id:'x',j:3,mode:'old',base:'baseline',terrain:'abc',combat:17,seat:1,players:3}
  const next={...old,mode:'sector',orders:7}
  sameAssignment(old,next)
  for(const field of ['id','j','base','terrain','combat','seat','players'])
    assert.throws(()=>sameAssignment(old,{...next,[field]:'wrong'}),assert.AssertionError)
})
