import test from 'node:test'
import assert from 'node:assert/strict'
import {traceHash} from '../scripts/mistvale-evolution-rescue.mjs'
import {context,opportunity,entries,joinRows,learn,priority,optimize,replay} from '../scripts/mistvale-evolution-compass-repertoire.mjs'
import {validate,withRanking} from '../scripts/mistvale-evolution-compass-pilot.mjs'
import {report} from '../scripts/mistvale-evolution-compass-follow.mjs'

test('同一运行时可连续执行搜索、失败恢复和无缓存复验',async()=>{
  const stats=()=>1,heroStats=()=>2
  const M={stats,heroStats,baseRank:()=>3}
  const active=()=>{assert.notEqual(M.stats,stats);assert.notEqual(M.heroStats,heroStats)}
  const inactive=()=>{assert.equal(M.stats,stats);assert.equal(M.heroStats,heroStats)}
  const twice=async()=>{active();await Promise.resolve();active();return 52}
  assert.equal(await withRanking(M,true,twice),52)
  inactive()
  await assert.rejects(withRanking(M,true,async()=>{await twice();throw Error('aborted')}),/aborted/)
  inactive()
  await withRanking(M,false,inactive)
  await withRanking(M,true,twice)
  inactive()
})

function game(i,win=false){
  const base={win,actions:1500,losses:15,rounds:24,timeout:false}
  const a={i,seat:1,index:9,link:'abc',terrain:'board'+i,players:2,round:9,results:{staged:base}}
  const b={...a,prior:'abc',decision:{round:10,x:{risk:.1}},results:{staged:base,safer:{win:true,actions:900}}}
  const c={...a,decision:{offer:{round:30,x:{balance:1}}},results:{keep:base,march:{win:false,actions:400},group:{win:false,actions:600}}}
  const log=[{round:10,teams:[{seen:0,near:false,press:.7}]},{round:14,teams:[{seen:4,near:true,press:.1}]}]
  return {a,b,c,log,row:joinRows(a,b,c,log)}
}
test('合并接战和后期的选择前必须逐席核对父局、轨迹和地形',()=>{
  const {a,b,c,log}=game(1)
  for(const edits of [{seat:2},{prior:'old'},{terrain:'other'},{results:{staged:{win:true}}}])
    assert.throws(()=>joinRows(a,{...b,...edits},c,log))
  assert.throws(()=>joinRows(a,b,{...c,seat:3},log))
})
test('只读原局的意图和损失，替代分支的结局不能影响调度输入',()=>{
  const {a,b,c,log,row}=game(2)
  assert.equal(row.start.x.pressure,.7)
  assert.equal(row.start.x.unseen,1)
  b.results.safer.win=false
  c.results.march.actions=1
  assert.deepEqual(joinRows(a,b,c,log).start,row.start)
  assert.equal(context(a,log,null,null),null)
  assert.equal(game(3,true).row.start,null)
})
test('多种改法救回同一席只计一胜，已有胜局保留',()=>{
  const r=game(1).row
  r.results.group.win=true
  assert.deepEqual(opportunity([r,game(2,true).row]),{n:2,wins:1,eligible:1,early:1,late:1,both:1,rescued:1})
})
test('连续两批尾局零获胜且接战改线有效才降低尾局权重，恢复胜局后解除',()=>{
  const blocks=[1,2,3].map(i=>({rows:[game(i).row]}))
  blocks[2].rows[0].results.group.win=true
  assert.equal(learn(blocks.slice(0,1)).stalled,false)
  const m=learn(blocks.slice(0,2))
  assert.equal(m.stalled,true)
  assert.equal(learn(blocks).stalled,false)
  const [a,b]=entries([blocks[0].rows[0].start])
  assert.equal(priority(m,a,'adaptive'),priority(m,a,'learned'))
  assert.equal(priority(m,b,'adaptive'),priority(m,b,'learned')/4)
})
test('按实际指令扣费，胜后停止同席，预算耗尽不记录未完局胜负',async()=>{
  const rows=[game(1).row,game(2).row]
  const run=await optimize(rows.map(t=>t.start),{},'fifo',1200,replay(rows))
  assert.equal(run.wins,1)
  assert.equal(run.completed,1)
  assert.deepEqual(run.log.map(t=>[t.id,t.used,t.finished]),[['1/1',900,true],['2/1',1200,false]])
  rows[0].results.safer.win=false
  rows[0].results.march.win=true
  const next=await optimize([rows[0].start],{},'fifo',2000,replay(rows))
  assert.equal(next.retries,1)
  assert.equal(next.used,1300)
  assert.equal(next.wins,1)
})
test('拒绝提前查看未购买的胜利、重复任务及预算溢出',async()=>{
  const {start}=game(1).row
  for(const r of [{actions:3,win:true,finished:false},{actions:4,win:true,finished:true},{actions:1,win:false,finished:false}])
    await assert.rejects(optimize([start],{},'short',3,()=>r))
  assert.throws(()=>entries([start,start]))
})
test('预算在改令前耗尽也校对所有指令与开局状态',()=>{
  const trace=[[1,2,{kind:'end'}]]
  const data={trace,hash:traceHash(trace),terrain:'t',combat:8,result:null}
  const proof={row:{seat:0}}
  const check=other=>validate({proof},data,other,{offset:1},'safer',1)
  assert.deepEqual(check(data),{actions:1,finished:false,win:false})
  assert.throws(()=>check({...data,combat:9}))
  const changed=[[1,1,{kind:'end'}]]
  assert.throws(()=>check({...data,trace:changed,hash:traceHash(changed)}))
})
test('接续训练核对实际执行和预算回放，保留落后于简单排序的批次',()=>{
  const summary={mode:'adaptive',budget:200,used:200,wins:1,completed:2,retries:1}
  const board={scores:[{...summary},{...summary,mode:'short',wins:2}],block:{rescued:3}}
  assert.equal(report({summary},board).behind,1)
  assert.throws(()=>report({summary:{...summary,wins:2}},board))
})
