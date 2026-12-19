// A pause owns only this FFA instance and its drivers. The caller owns the
// shared engine and sight wrappers. Always close a suspended iterator on abort.
import assert from 'node:assert/strict'
import {open} from './mistvale-v138-ffa.mjs'
import {remnant} from './mistvale-v136-forks.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {gates,observe,trajectory} from './mistvale-evolution-inlet-lookout-state.mjs'

export function* stream(M,mask,map,seat,driver){
  assert.ok(map.seats.includes(seat)&&typeof driver==='function')
  const g=open(map.config)
  let last
  try{
    const s=g.s,combat=s.rng=s.rng>>>0,trace=[],history=trajectory()
    assert.equal(digest(M.mapOf(g.view()).tiles),map.terrain)
    function view(){
      const v=g.view()
      v.config.seed=0
      return v
    }
    const sample=mask.wrap(v=>({next:()=>history(observe(M,v))}))
    const players=map.seats.map(k=>{
      const model={...M.v1312Model,memory:{}}
      const base=v=>M.v1312Turn(v,model)
      if(k!==seat)return mask.wrap(base)
      const ctx={fallback:base,notify:e=>{assert.ok(e&&typeof e.stage==='string'&&e.action)}}
      let records=0
      const turn=driver(M,ctx,base,()=>++records)
      return mask.wrap(checked(M,ctx,turn,()=>assert.fail('Invalid order')))
    })
    // Match v138-ffa.play, including leaderless turns in elimination games.
    while(s.phase==='playing'){
      const k=g.side,initial=view(),round=initial.round
      let orphan=!initial.units.some(u=>!u.side&&u.type==='leader')
      let point=null
      if(k===seat&&gates.includes(round)){
        const x=sample(initial).next(initial)
        assert.equal(x.round,round)
        // The observation precedes the action. Release it only after billing
        // the same first action as lookout-branches (zero-based offset + 1).
        point={spent:trace.length+1,round,x}
      }
      let active=orphan?remnant():players[k](initial)
      if(orphan)g.remnantTurns[k]++
      for(let i=0;;i++){
        if(i>=512)throw Error('Unbounded FFA turn')
        const v=i?view():initial,a=active.next(v)
        trace.push([k,v.round,a])
        assert.ok(g.act(a))
        const command=[k,v.round,structuredClone(a)]
        if(s.phase!=='playing'){
          const data={terrain:map.terrain,combat,trace,hash:traceHash(trace),result:g.result(),repairs:[]}
          last={command,point,y:terminal(data,seat)}
          break
        }
        // Yield outside all mask callbacks. Another iterator can act here.
        yield {command,point,y:null}
        point=null
        if(k!==g.side||a.kind==='end')break
        if(!orphan&&!s.units.some(u=>!u.side&&u.type==='leader')){
          orphan=true
          g.remnantTurns[k]++
          active=remnant()
        }
      }
    }
  }finally{g.dispose()}
  // Release the native map even if the caller never asks for done:true.
  if(last)yield last
}
