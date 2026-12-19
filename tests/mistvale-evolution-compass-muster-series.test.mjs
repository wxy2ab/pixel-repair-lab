import test from 'node:test'
import assert from 'node:assert/strict'
import {update,label,retry,disjoint} from '../scripts/mistvale-evolution-compass-muster-series.mjs'

const row=(i,players=3,won=false,win=true)=>({i,seat:0,players,terrain:'board'+i,
  before:{hash:'old',actions:20,win:won},after:{hash:'new',actions:30,win}})
test('策略仅用过去完整批次的可见人数，不能用本场未来赢输决定是否调动',()=>{
  const old=Array.from({length:10},(_,i)=>row(i))
  assert.equal(update(old.slice(1))[3].use,false)
  const model=update(old)
  assert.equal(model[3].use,true)
  assert.equal(model[2].use,false)
  const test=[row(20,3,true,false),row(21,2)]
  const [a,b]=label(test,model)
  assert.equal(a.results.updated.hash,'new')
  assert.equal(b.results.updated.hash,'old')
  const reset=update([...old,...old.map((t,i)=>row(i+10,3,true,false))])
  assert.equal(reset[3].use,false)
})
test('不同训练批排除整图重复，包括换席后复用同一地形',()=>{
  const group=Array.from({length:36},(_,i)=>row(i))
  disjoint(group,[row(40)])
  assert.throws(()=>disjoint(group,[{...row(1),seat:2}]))
})
test('搜索按过去收益排队，胜局不扰动，重试预算按全局指令扣除',()=>{
  const m=update([row(1,2),row(2,3,false,false)])
  const rows=[row(4,3),row(5,2,false,false),row(6,2,true,false)]
  const result=retry(rows,m,59,'updated')
  assert.equal(result.used,59)
  assert.equal(result.wins,0)
  assert.deepEqual(result.log.map(t=>[t.i,t.finished]),[[5,true],[4,false]])
  assert.equal(retry(rows,m,60,'updated').wins,1)
})
