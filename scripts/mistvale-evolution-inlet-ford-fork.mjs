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

export function prepare(M,mask,map,seat,offset){
  assert.ok(Number.isSafeInteger(offset)&&offset>=0)
  assert.deepEqual(map.seats,map.config.races.map((_,j)=>j))
  assert.ok(map.seats.includes(seat))
  const game=open(map.config)
  let closed=false
  function close(){
    if(!closed){closed=true;game.dispose()}
  }
  try{
    game.s.rng=game.s.rng>>>0
    const view=game.view
    assert.equal(digest(M.mapOf(view()).tiles),map.terrain)
    game.view=()=>{const v=view();v.config.seed=0;return v}
    const memories=map.seats.map(()=>({}))
    const prefix=advance(game,drivers(M,mask,memories,seat,'base'),offset,true)
    assert.deepEqual([prefix.length,game.s.phase,game.side,lord(game.s)],[offset,'playing',seat,true])
    const point=game.snapshot(),saved=structuredClone(memories)
    function run(arm,n=Infinity){
      assert.ok(!closed,'Closed fork')
      assert.ok(arm==='base'||arms.includes(arm),'Unknown arm')
      assert.ok(n===Infinity||Number.isSafeInteger(n)&&n>=0,'Invalid budget')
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
