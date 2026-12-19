// Offline ground truth only. Never expose these events to the live planner.
import assert from 'node:assert/strict'
import {open} from './mistvale-v138-ffa.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'

export function clashes(M,{proof:{row},base}){
  assert.equal(traceHash(base.trace),base.hash,'Changed control commands')
  assert.equal(base.terrain,row.terrain,'Wrong control terrain')
  assert.equal(base.win,base.result.winner===row.seat,'Wrong control winner')
  const g=open(row.config)
  try{
    const s=g.s,n=row.config.races.length,events=[]
    assert.equal(s.rng=s.rng>>>0,base.combat,'Wrong combat stream')
    assert.equal(digest(M.mapOf(s).tiles),base.terrain,'Wrong terrain')
    let remnant=false
    const point=({x,y,z=0,id})=>({x,y,z,id})
    for(const [offset,[actor,round,a]] of base.trace.entries()){
      assert.equal(s.phase,'playing','Commands after terminal position')
      assert.equal(g.side,actor,'Changed physical seat at '+offset)
      assert.equal(s.round,round,'Changed round at '+offset)
      if(!remnant&&!s.units.some(u=>!u.side&&u.type==='leader')){
        remnant=true
        g.remnantTurns[actor]++
      }
      // Capture coordinates before casualties or rotation. A miss still
      // establishes contact. An area spell labels only its primary target.
      if(a.kind==='attack'||a.kind==='skill'&&M.skills[a.skill]?.kind==='attack'){
        const from=s.units.find(u=>u.id===a.id),to=s.units.find(u=>u.id===a.target)
        assert.equal(from?.side,0,'Wrong attacker at '+offset)
        assert.ok(to&&to.side>0&&to.side<n,'Wrong defender at '+offset)
        events.push({offset,round,actor,defender:(actor+to.side)%n,
          from:point(from),to:point(to),kind:a.kind})
      }
      g.act(a)
      if(a.kind==='end'||g.side!==actor)remnant=false
    }
    assert.notEqual(s.phase,'playing','Incomplete control trace')
    assert.deepEqual(g.result(),base.result,'Different terminal position')
    return events
  }finally{g.dispose()}
}

// Events are chronological, as returned by clashes. Each interval begins
// with this seat's turn and includes replies before its next turn.
export function nextClash(events,seat,offset,round,horizon=5){
  let lo=0,hi=events.length
  while(lo<hi){
    const mid=Math.floor((lo+hi)/2)
    if(events[mid].offset<offset)lo=mid+1
    else hi=mid
  }
  for(let i=lo;i<events.length;i++){
    const e=events[i],step=1+e.round-round-Number(e.actor<seat)
    if(step>horizon)return null
    const initiated=e.actor===seat
    if(step<1||!initiated&&e.defender!==seat)continue
    return {offset:e.offset,round:e.round,step,other:initiated?e.defender:e.actor,
      own:initiated?e.from:e.to,foe:initiated?e.to:e.from,initiated,kind:e.kind}
  }
  return null
}
