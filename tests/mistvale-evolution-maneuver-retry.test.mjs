import assert from 'node:assert/strict'
import test from 'node:test'
import {candidates,rank,improve,train} from '../scripts/mistvale-evolution-maneuver-retry.mjs'
import {compare} from '../scripts/mistvale-evolution-maneuver-shift.mjs'
import {summarize} from '../scripts/mistvale-evolution-maneuver-shift-check.mjs'

const options=['a','b','c','d'].map((hash,i)=>({i,hash,family:hash+'>next',win:false,out:false,power:4-i,score:i}))
test('留存两种后续路线，重试省去已经完成的对局，胜局也可继续缩短',async()=>{
  const seen=[]
  const finish=(i,hash)=>{
    assert.ok(!seen.includes(i))
    seen.push(i)
    return {result:{win:i!==0&&i!==3,rounds:30-i,losses:i},orders:3,link:hash}
  }
  const first=await improve({options,finish})
  assert.deepEqual(seen,[0,3])
  assert.equal(first.best,null)
  const second=await improve({options,history:first.completed,budget:2,stopOnWin:true,finish})
  assert.equal(second.best.result.rounds,29)
  assert.equal(second.pending.length,1)
  const final=await improve({options,history:second.completed,finish})
  assert.deepEqual(seen,[0,3,1,2])
  assert.equal(final.best.result.rounds,28)
  assert.equal(second.best.result.rounds,29)
  assert.deepEqual(final.pending,[])
  const prior=train(final.completed)
  assert.deepEqual(prior['b>next'],{n:1,wins:1})
  assert.deepEqual(train([],prior),prior)
  assert.throws(()=>rank(options,[...first.completed,...first.completed]),/Inconsistent/)
  await assert.rejects(improve({options,finish:()=>({})}),/Incomplete/)
})
test('同轨迹只结算一次，保留原来实际选中的代表，落选的同轨迹取首项',()=>{
  const nodes=['a','a','b','b'].map((hash,i)=>({...options[i],hash}))
  const graph={nodes,leaves:[0,1,2,3],chosen:[1]}
  assert.deepEqual(candidates(graph,options.map(t=>[t.hash,'end'])).map(t=>t.i),[1,2])
  assert.equal(rank(options,[],{'b>next':{wins:900,n:900}})[0].hash,'a')
})
test('只替换对手，来袭阵营相同仍可更换具体攻击者，不让双人席位抬高方向一致率',()=>{
  const sample={game:{seats:[{},{},{id:'seat'}]},seat:2}
  const hit=(offset,round,id)=>({offset,round,actor:0,defender:2,from:{id},to:{id:1}})
  const turn={round:5,cut:8,near:true,changed:true,teams:[{side:1},{side:2}],events:[hit(0,6,5),hit(1,10,2)]}
  const row=compare(sample,[hit(7,5,5),hit(10,6,6),hit(11,9,7)],turn)
  assert.equal(row.sameSide,true)
  assert.equal(row.samePair,false)
  assert.deepEqual(row.a,['press','quiet'])
  assert.deepEqual(row.b,['probe','quiet'])
  assert.equal(summarize([row,{...row,a:['press']},{...row,changed:false}],true).n,1)
})
