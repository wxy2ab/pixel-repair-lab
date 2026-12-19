import test from 'node:test'
import assert from 'node:assert/strict'
import {auc,measure,ablate} from '../scripts/mistvale-evolution-tempo-pressure.mjs'

test('pairwise pressure rank gives half credit to ties. Missing classes are unscored',()=>{
  const rows=[{p:.8,hit:true},{p:.8,hit:false},{p:.1,hit:false}]
  assert.equal(auc(rows),.75)
  assert.equal(auc(rows.slice(0,1)),null)
})
test('a change in the future response cannot alter the decision-time forecast',()=>{
  const row={players:2,p:{press:.7,quiet:.1,probe:.1,elsewhere:.1},a:'press',b:'quiet'}
  const v=measure([row],[{...row,a:'quiet'}],'a')
  assert.equal(v.public.correct,1);assert.equal(v.reference.correct,0)
  assert.equal(measure([row],[row],'b').public.predicted,v.public.predicted)
  assert.equal(v.reference.predicted,.2)
})
test('remove only explicit intent and competing-front cells, keep roles and coverage',()=>{
  const raw={all:{n:7},'formation/probe/ready':{n:1},'intent/probe':{n:2},'other/1':{n:3},
    'covered/1':{n:1},'role/screen':{n:2}}
  const original={tables:{'muster/0':raw,'muster/1':raw},policy:{muster:{offers:raw,win:raw,loss:raw},joint:{}}}
  const next=ablate(original)
  assert.deepEqual(Object.keys(next.policy.muster.win),['all','covered/1','role/screen'])
  assert.ok(original.tables['muster/0']['intent/probe'])
})
