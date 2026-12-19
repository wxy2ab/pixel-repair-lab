import assert from 'node:assert/strict'
import test from 'node:test'
import {runtime} from '../scripts/mistvale-evolution-runtime.mjs'
import {readPanel} from '../scripts/mistvale-evolution-routing-games.mjs'
import {input} from '../scripts/mistvale-evolution-council-games.mjs'
import {frozen} from '../scripts/mistvale-evolution-maneuver-intent-fit.mjs'
import {prospect} from '../scripts/mistvale-evolution-council-opening.mjs'

test('只从 Shared 训练原局提取排序请求，胜局略过，分支不可见',()=>{
  const M=runtime(),get=input(),model=frozen().model.x
  const {book}=readPanel('search',4)
  function exercise({i,seat,players,shared}){
    const source=get({index:4,i,seat,players})
    const t=new Proxy({index:4,i,seat,players},{get(o,k){
      assert.ok(Object.hasOwn(o,k),'Branch lookup '+String(k))
      return o[k]
    }})
    assert.throws(()=>prospect(M,source,{i,seat:players},model))
    const q=prospect(M,source,t,model)
    if(shared.win)assert.equal(q,null)
    else if(q){
      assert.deepEqual([q.i,q.seat,q.j],[i,seat,0])
      const {again,parentActions,parentRounds,parentTimeout,parentLosses}=q.features
      assert.deepEqual([again,parentActions,parentRounds,parentTimeout,parentLosses],
        [0,shared.actions,shared.rounds,+shared.timeout,shared.losses])
      for(const [k,x] of Object.entries(q.features)){
        assert.ok(Number.isFinite(x))
        assert.doesNotMatch(k,/^(win|winner|outcome|score|seed|seat|actions|rounds|offset|id|i)$/)
      }
    }
    return q
  }
  exercise(book.rows.find(r=>r.shared.win))
  const losses=book.rows.filter(r=>!r.shared.win).slice(0,5)
  assert.ok(losses.some(r=>exercise(r)))
})
