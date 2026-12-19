// A branch starts before construction of the acting side's turn driver.
// The only inputs from a recorded game are map, physical seat and offset.
import assert from 'node:assert/strict'
import {open} from './mistvale-v138-ffa.mjs'
import {remnant} from './mistvale-v136-forks.mjs'
import {digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {arms,controller} from './mistvale-evolution-inlet-contact-policy.mjs'

const lord=s=>s.units.some(u=>!u.side&&u.type==='leader')
const noop=()=>{}
function drivers(M,mask,memories,seat,arm){
  return memories.map((memory,k)=>{
    const model={...M.v1312Model,memory},base=v=>M.v1312Turn(v,model)
    if(k!==seat||arm==='base')return mask.wrap(base)
    const ctx={fallback:base,notify:noop}
    const turn=controller(arm)(M,ctx,base,noop)
    return mask.wrap(checked(M,ctx,turn,()=>assert.fail('Invalid order')))
  })
}

// Mirror v138-ffa.play while allowing the paid suffix to end mid-turn.
// Never create a driver or ask for the next action after the budget runs out.
function advance(game,players,budget,wholeTurns=false){
  const {s}=game,trace=[]
  while(s.phase==='playing'&&trace.length<budget){
    const k=game.side,initial=game.view()
    let orphan=!lord(initial),driver=orphan?remnant():players[k](initial)
    if(orphan)game.remnantTurns[k]++
    for(let j=0;;j++){
      if(j>=512)throw Error('Unbounded FFA turn')
      const v=j?game.view():initial,a=driver.next(v)
      trace.push([k,v.round,a])
      assert.ok(game.act(a))
      if(s.phase!=='playing'||k!==game.side||a.kind==='end')break
      if(trace.length===budget){
        assert.ok(!wholeTurns,'Offset inside a turn')
        break
      }
      if(!orphan&&!lord(s)){
        orphan=true
        game.remnantTurns[k]++
        driver=remnant()
      }
    }
  }
  return trace
}

// One V13.12-vs-V13.12 history for all the requested physical seats.
// The private synchronous turn helpers above mirror the sealed Ford fork.
// Only unstarted turn boundaries are safe: pending intraturn plans are
// intentionally not checkpointed. prefix.slice(0,offset) belongs to a seat.
export function prepareMany(M,mask,map,points){
  assert.deepEqual(map.seats,map.config.races.map((_,j)=>j))
  assert.ok(Array.isArray(points)&&points.length>0,'Expected at least one contact')
  const ordered=points.map(({seat,offset})=>{
    assert.ok(map.seats.includes(seat),'Invalid physical seat')
    assert.ok(Number.isSafeInteger(offset)&&offset>=0,'Invalid offset')
    return {seat,offset}
  }).sort((a,b)=>a.offset-b.offset)
  assert.equal(new Set(ordered.map(p=>p.seat)).size,ordered.length,'Duplicate seat')
  assert.equal(new Set(ordered.map(p=>p.offset)).size,ordered.length,'Conflicting contact offsets')
  const game=open(map.config),cuts=new Map(),prefix=[]
  let closed=false
  function close(){
    if(closed)return
    closed=true
    cuts.clear()
    game.dispose()
  }
  try{
    game.s.rng=game.s.rng>>>0
    const view=game.view
    assert.equal(digest(M.mapOf(view()).tiles),map.terrain)
    game.view=()=>{const v=view();v.config.seed=0;return v}
    const memories=map.seats.map(()=>({}))
    const original=drivers(M,mask,memories,null,'base')
    for(const {seat,offset} of ordered){
      const part=advance(game,original,offset-prefix.length,true)
      for(const order of part)prefix.push(order)
      assert.deepEqual([prefix.length,game.s.phase,game.side,lord(game.s)],[offset,'playing',seat,true])
      // snapshot() clones the complete arena including RNG, active config,
      // seat vaults, private fog, casualties, inventory and remnant turns.
      cuts.set(seat,{point:game.snapshot(),saved:structuredClone(memories)})
    }
    function run(seat,arm,n=Infinity){
      assert.ok(!closed,'Closed fork')
      assert.ok(cuts.has(seat),'No contact for this seat')
      assert.ok(arm==='base'||arms.includes(arm),'Unknown arm')
      assert.ok(n===Infinity||Number.isSafeInteger(n)&&n>=0,'Invalid budget')
      const {point,saved}=cuts.get(seat)
      game.restore(point)
      const players=drivers(M,mask,structuredClone(saved),seat,arm)
      const trace=advance(game,players,n)
      const out={paid:trace.length,trace}
      if(game.s.phase!=='playing')out.result=game.result()
      return out
    }
    return {prefix,run,close}
  }catch(error){close();throw error}
}
