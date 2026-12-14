import test from 'node:test'
import assert from 'node:assert/strict'
import {frontRow,shards,unpack} from '../scripts/mistvale-front-data.mjs'
import {playReturns,readReturns} from '../scripts/rollout-mistvale-front.mjs'
await import('../games/mistvale/front-weights.js')
await import('../games/mistvale/front-ai.js')
const M=globalThis.MV

test('search partitions are disjoint and archived labels reproduce on opening and midgame boards',()=>{
  const seen=new Set()
  for(const [name,count] of [['train',8000],['validation',1000],['test',1000]]){
    const parts=shards.filter(j=>j.split===name)
    const previous=seen.size
    for(const j of parts)for(let k=0;k<j.size;k++)seen.add(j.start+k)
    assert.equal(seen.size-previous,count)
    const {rows,bytes}=unpack(parts[0])
    const returns=name==='train'?readReturns(parts[0],bytes):null
    for(const round of [1,3]){
      const i=rows.findIndex(row=>row.s.round===round)
      assert.ok(i>=0)
      const board=rows[i]
      const fresh=frontRow(board.seed)
      assert.deepEqual(JSON.parse(JSON.stringify(fresh)),board)
      if(returns){
        assert.deepEqual(playReturns(board),returns[i])
        assert.equal(returns[i].games.length,5)
      }
    }
  }
})

test('five styles yield legal orders and use only public state in browser inference',()=>{
  const styles=new Set()
  for(let seed=0;seed<30;seed++){
    const {s}=M.makeFront(seed)
    const snapshot=structuredClone(s)
    const plan=M.frontPlan(s)
    assert.deepEqual(s,snapshot)
    styles.add(plan.style)
    assert.ok(plan.reason.en&&plan.reason.zh)
    assert.deepEqual(Object.keys(plan.scores),M.frontStyles)
    assert.ok(Object.values(plan.scores).every(Number.isFinite))
    assert.equal(plan.scores[plan.style],Math.max(...Object.values(plan.scores)))
    assert.equal(M.frontPlan({...s,side:1}),null)
    assert.equal(M.frontPlan({...s,phase:'lost'}),null)
    for(const key of ['seed','rng'])Object.defineProperty(s,key,{get(){throw Error('Read '+key)}})
    assert.deepEqual(M.frontPlan(s),plan)
    for(const style of M.frontStyles){
      const a=M.frontAction(s,style)
      assert.ok(M.act(structuredClone(snapshot),a))
    }
  }
  assert.ok(styles.size>=3)
})
