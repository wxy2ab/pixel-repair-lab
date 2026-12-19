import test from 'node:test'
import assert from 'node:assert/strict'
import {jobs,missing} from '../scripts/mistvale-evolution-bay-more.mjs'
import {cases,count} from '../scripts/mistvale-evolution-bay-siblings.mjs'
import {catalog} from '../scripts/mistvale-evolution-bay-policy.mjs'

function row(){
  const arms=['base',...catalog]
  const results=Object.fromEntries(arms.map(k=>[k,{win:false,hash:k}]))
  const contact=Object.fromEntries(arms.map(k=>[k,{}]))
  return {i:1,seat:0,combat:1,index:46,players:3,results,contact,more:[]}
}
test('revisit all four strategies on an unsolved seat before looking at any extra results',()=>{
  const t=row()
  assert.equal(jobs([t],0).length,4)
  assert.equal(jobs([t],1).length,0)
  t.results.base.win=true
  assert.equal(jobs([t],0).length,0)
  t.results.grove.hash='rampart'
  assert.ok(missing(t,'shelter'))
  const [j]=jobs([t],0)
  assert.equal(j.family,'shelter')
  assert.equal(j.unsolved,false)
  t.more.push({j,result:{hash:'pickets',win:true}})
  assert.equal(jobs([t],1).length,1)
  t.more.push({j,result:{hash:'new',win:false}})
  assert.equal(jobs([t],2).length,0)
})
test('a first defeat and success on an alternate path count on the same seat',()=>{
  const t=row()
  t.results.column.win=true
  const all=cases(t)
  assert.equal(all.length,4)
  assert.deepEqual(count(all),{n:4,seats:1,same:1,other:0,exclusive:1,duplicate:0})
  t.results.watch.win=true
  const keep=cases(t)
  assert.equal(keep.length,3)
  assert.equal(count(keep).other,2)
  assert.equal(count(keep).exclusive,0)
  t.results.base.win=true
  assert.deepEqual(cases(t),[])
})
