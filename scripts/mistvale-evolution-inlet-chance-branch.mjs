// SEARCH only. Rebuild up to the start of the affected turn, then recreate
// the live action queue. No recorded order is executed after that boundary.
// Only the engine receives the paired random stream, after the choice.
import assert from 'node:assert/strict'
import {open,play} from './mistvale-v138-ffa.mjs'
import {digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {action,decide} from './mistvale-evolution-inlet-watchtower-policy.mjs'

const eq=assert.deepEqual
export function stream(terrain,seat,offset,trial){
  assert.ok(Number.isSafeInteger(trial)&&trial>0)
  return parseInt(digest(['paired combat 1',terrain,seat,offset,trial]).slice(0,8),16)
}
function checked(g,m,d,M){
  assert.ok(m.config.seed>0&&m.config.seed<0x80000000)
  g.s.rng>>>=0
  const view=g.view
  eq([g.s.rng,digest(M.mapOf(view()).tiles),d.terrain,d.repairs],[d.combat,m.terrain,m.terrain,[]])
  g.view=()=>{const v=view();v.config.seed=0;return v}
}
function replay(g,trace,end,remember){
  let orphan=false
  for(let j=0;j<end;j++){
    const [side,r,a]=trace[j],prev=trace[j-1],start=!prev||side!==prev[0]||r!==prev[1]
    eq([g.side,g.s.round],[side,r])
    if(start)orphan=false
    if(!orphan&&!g.s.units.some(t=>!t.side&&t.type==='leader')){
      orphan=true
      g.remnantTurns[side]++
    }
    if(!orphan&&start&&remember)remember(g.view(),side)
    assert.ok(g.act(a))
  }
}
export function prepare(M,mask,m,parent,job){
  const {seat,offset,k,event}=job,g=open(m.config),{trace}=parent
  try{
    checked(g,m,parent,M)
    eq(trace[offset],[seat,event.round,event.prior])
    eq(terminal(parent,seat),job.b)
    let start=offset
    while(start&&trace[start-1][0]===seat&&trace[start-1][1]===event.round)start--
    const initial=m.seats.map(()=>({}))
    replay(g,trace,start,(v,i)=>mask.wrap(s=>{
      assert.ok(M.v138Turn(s,{...M.v138Model,memory:initial[i]}))
      return {next:()=>null}
    })(v))
    const root=g.snapshot(),original=g.act
    function run(trial,change){
      g.restore(root)
      const memories=structuredClone(initial),moves=trace.slice(0,start)
      let natural=null,seed=null,seen=false
      const players=m.seats.map(i=>{
        const model={...M.v1312Model,memory:memories[i]},base=v=>M.v1312Turn(v,model)
        if(i!==seat)return mask.wrap(base)
        return mask.wrap(first=>{
          let turn=base(first)
          return {next(v=first){
            turn??=base(v)
            const a=turn.next(v)
            if(moves.length!==offset)return a
            eq(a,event.prior)
            const live=decide(M,v,a)
            eq(live,event)
            seen=true
            if(!change)return a
            turn=null
            const next=action(live,k)
            eq(next,job.a)
            return next
          }}
        })
      })
      g.act=a=>{const ok=original(a);assert.ok(ok);return ok}
      try{
        const result=play(g,players,undefined,(v,i,a)=>{
          const j=moves.length
          if(j<offset)eq([i,v.round,a],trace[j])
          if(j===offset){
            eq([seen,i,v.round,a],[true,seat,event.round,change?job.a:event.prior])
            natural=g.s.rng>>>0
            seed=trial?stream(m.terrain,seat,offset,trial):natural
            if(trial)assert.notEqual(seed,natural)
            g.s.rng=seed
          }
          moves.push([i,v.round,a])
        })
        assert.ok(seen&&natural!==null)
        const data={trace:moves,result,hash:traceHash(moves)},y=terminal(data,seat)
        if(!trial)eq(y,change?job.y:job.b)
        return {trial,change,natural,seed,y,result,suffix:moves.slice(offset)}
      }finally{g.act=original}
    }
    // Re-apply every command against the engine independent of turn drivers.
    // The full prefix can also be checked using a fresh game from opening.
    function verify(t,fresh=false){
      const z=fresh?open(m.config):g
      try{
        if(fresh)checked(z,m,parent,M)
        else z.restore(root)
        const begin=fresh?0:start
        const trail=trace.slice(begin,offset).concat(t.suffix)
        eq(t.suffix[0],[seat,event.round,t.change?job.a:event.prior])
        eq(t.seed,t.trial?stream(m.terrain,seat,offset,t.trial):t.natural)
        let step=begin
        const act=z.act
        z.act=a=>{
          if(step++===offset){eq(z.s.rng>>>0,t.natural);z.s.rng=t.seed}
          return act(a)
        }
        try{replay(z,trail,trail.length)}finally{z.act=act}
        eq(z.result(),t.result)
        const all=trace.slice(0,begin).concat(trail)
        eq(terminal({trace:all,result:z.result(),hash:traceHash(all)},seat),t.y)
        assert.notEqual(z.s.phase,'playing')
        if(!t.trial)eq(t.y,t.change?job.y:job.b)
      }finally{if(fresh)z.dispose()}
    }
    return {run,verify,close:()=>g.dispose()}
  }catch(e){g.dispose();throw e}
}
