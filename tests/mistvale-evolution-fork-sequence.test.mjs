import assert from 'node:assert/strict'
import {test} from 'node:test'
import {conditional,order,evaluate} from '../scripts/mistvale-evolution-fork-sequence.mjs'

const game=(duo,trio,hero)=>{
  const result=win=>({win,actions:10})
  const original=result(false)
  const context={sides:2,mode:'city',fog:true,gold:20,troops:6,heroes:0,contact:'clear'}
  const march={offset:4,context,options:{duo:[],trio:[]},features:{orders:[{screen:true},{},{healer:false}],
    features:{visible:0,near:15}}}
  const purchase={offset:8,context,options:{hero:[]},features:{hero:{guard:true,reserve:0,originalCost:{gold:18},screens:1}}}
  return {players:2,i:0,original,cases:[
    {point:march,results:{original,duo:result(duo),trio:result(trio)}},
    {point:purchase,results:{original,hero:result(hero)}}]}
}
test('a missed push can increase the priority of changing a purchase',()=>{
  const table=conditional([game(false,false,true),game(true,true,false)])
  assert.deepEqual(table['duo/hero'],{n:1,wins:1})
  assert.deepEqual(table['duo/trio'],{n:1,wins:0})
  const list=['duo','trio','hero'].map(arm=>({arm,expected:.2}))
  assert.deepEqual(order(list,table,2).map(t=>t.arm),['duo','hero','trio'])
  assert.equal(list[1].arm,'trio')
})
test('paired budget stops on first win and keeps empty maps in the denominator',()=>{
  const set=[game(false,false,true),game(true,false,false),{...game(false,false,false),cases:[]}]
  const {stats}=evaluate(set,{},conditional([game(false,false,true)]))
  assert.equal(stats[1].maps,3)
  assert.equal(stats[1].regular.solved,1)
  assert.equal(stats[1].conditional.solved,2)
  assert.equal(stats[1].conditional.spent,3)
  assert.equal(stats[1].conditional.actions,30)
  assert.equal(stats[0].regular.solved,stats[0].conditional.solved)
  assert.equal(stats[3].uniform,2)
  assert.equal(stats[3].conditional.solved,stats[3].regular.solved)
})
