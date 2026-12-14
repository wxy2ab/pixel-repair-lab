import test from 'node:test'
import assert from 'node:assert/strict'
import {searchFront} from '../scripts/mistvale-front-search.mjs'

for(const name of ['campaign','units','creatures','abilities','heroes','studies','tactics','engine',
  'duel-weights','super-duel','front-maps','front-tactics'])await import('../games/mistvale/'+name+'.js')
const M=globalThis.MV

test('all five openings replay on a common stream through the real engine, including end turn',()=>{
  let switched=0
  for(const seed of [0,1,2,3]){
    const {s}=M.makeFront(seed),before=structuredClone(s),seeds=new Map()
    let actions=0
    const trace={...M,frontAction(board,style){
      if(board.round===s.round&&!board.side&&!seeds.has(style))seeds.set(style,board.seed)
      actions++
      return M.frontAction(board,style)
    }}
    const plan=searchFront(trace,s)
    assert.deepEqual(s,before)
    assert.deepEqual(JSON.parse(JSON.stringify(plan)),plan)
    assert.equal(actions,plan.commands)
    assert.ok(plan.nodes<=45)
    assert.deepEqual(new Set(plan.ranked.map(row=>row.style)),new Set(M.frontStyles))
    assert.equal(new Set(seeds.values()).size,1)
    for(const [i,row] of plan.ranked.entries()){
      assert.ok(row.min>=-100&&row.max<=100&&row.min<=row.score&&row.score<=row.max)
      if(i)assert.ok(row.score<=plan.ranked[i-1].score)
      const replay=structuredClone(s)
      replay.seed=replay.rng=seeds.get(row.style)
      for(const order of row.opening){
        assert.equal(replay.side,0)
        assert.ok(M.act(replay,order))
      }
      assert.ok(replay.side===1||replay.phase!=='playing')
      assert.equal(row.outcome.phase,replay.phase)
      assert.deepEqual(row.outcome.progress,M.progress(replay))
      for(const side of [0,1]){
        const army=replay.units.filter(u=>u.side===side)
        assert.equal(army.length,row.outcome.bodies[side])
        assert.equal(army.reduce((n,u)=>n+u.hp,0),row.outcome.hp[side])
      }
      if(row.replies.length){
        assert.equal(new Set(row.replies.map(r=>r[0])).size,2)
        assert.equal(row.line[1],row.replies[0][0])
        assert.ok(row.replies[0][1]<=row.replies[1][1])
      }
      if(row.continuations.length){
        assert.equal(row.continuations.length,2)
        assert.equal(row.line[2],row.continuations[0][0])
        assert.ok(row.continuations[0][1]>=row.continuations[1][1])
        if(row.line[0]!==row.line[2])switched++
      }
    }
  }
  assert.ok(switched>0)
})

test('the search is blind to the saved combat stream in the same engine slot',()=>{
  const {s}=M.makeFront(3)
  const expected=searchFront(M,s)
  const duplicate=structuredClone(s)
  for(const k of ['seed','rng'])Object.defineProperty(duplicate,k,{get(){throw Error('read hidden '+k)}})
  assert.deepEqual(searchFront(M,duplicate),expected)
})

test('a deadline resolved by the engine pays out a win for holding and a loss for a missed assassination',()=>{
  for(const [seed,score] of [[0,-100],[1,100]]){
    const {s,map}=M.makeFront(seed)
    s.round=map.limit
    const allPass={...M,frontAction:()=>({kind:'end'})}
    const result=searchFront(allPass,s)
    for(const entry of result.ranked){
      assert.equal(entry.line.length,2)
      assert.equal(entry.score,score)
      assert.equal(entry.min,score)
      assert.equal(entry.max,score)
    }
  }
})

