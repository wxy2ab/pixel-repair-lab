// Match play()'s switch to the remnant driver, including a leader
// killed by a counterattack in the middle of a turn.
import assert from 'node:assert/strict'
import {open} from './mistvale-v138-ffa.mjs'
import {digest} from './mistvale-evolution-inlet-purse-data.mjs'
export function replay(M,mask,m,d,listen,observe){
  const g=open(m.config)
  try{
    g.s.rng=g.s.rng>>>0
    assert.deepEqual([g.s.rng,digest(M.mapOf(g.view()).tiles),d.repairs],[d.combat,m.terrain,[]])
    let orphan=false
    for(const [offset,[seat,round,a]] of d.trace.entries()){
      assert.deepEqual([g.side,g.s.round],[seat,round])
      const prev=d.trace[offset-1],start=!prev||prev[0]!==seat||prev[1]!==round
      if(start)orphan=false
      if(!orphan&&!g.s.units.some(u=>!u.side&&u.type==='leader')){
        orphan=true
        g.remnantTurns[seat]++
      }
      if(!orphan&&listen(seat,round,a,start)){
        const v=g.view()
        v.config.seed=0
        assert.deepEqual([v.side,v.seat],[0,seat])
        const stop=mask.wrap(s=>({next:()=>observe(s,a,offset,seat,round)}))(v).next(v)
        if(stop)return stop
      }
      assert.ok(g.act(a))
    }
    assert.deepEqual(g.result(),d.result)
    return null
  }finally{g.dispose()}
}
