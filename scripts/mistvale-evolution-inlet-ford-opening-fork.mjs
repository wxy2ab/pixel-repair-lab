// Start the real economic controller first. The first public proposal on
// that route, and not the contact time of the baseline, determines the fork.
import assert from 'node:assert/strict'
import {open} from './mistvale-v138-ffa.mjs'
import {remnant} from './mistvale-v136-forks.mjs'
import {digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {actor,menu} from './mistvale-evolution-inlet-grid.mjs'
import {domain} from './mistvale-evolution-inlet-flow.mjs'
import {arms,controller,observer} from './mistvale-evolution-inlet-contact-policy.mjs'
import {encode} from './mistvale-evolution-inlet-ford-view.mjs'

const lord=s=>s.units.some(u=>!u.side&&u.type==='leader')
const noop=()=>{}

// Match v138-ffa.play. At the fork no turn has been constructed and no
// action has been charged. A limited suffix may stop inside any turn.
function play(game,players,budget,probe){
  const {s}=game,trace=[]
  while(s.phase==='playing'&&trace.length<budget){
    const k=game.side,initial=game.view()
    let orphan=!lord(initial)
    if(!orphan&&probe){
      const contact=probe(k,initial)
      if(contact)return {trace,contact}
    }
    let driver=orphan?remnant():players[k](initial)
    if(orphan)game.remnantTurns[k]++
    for(let j=0;;j++){
      if(j>=512)throw Error('Unbounded FFA turn')
      const v=j?game.view():initial,a=driver.next(v)
      trace.push([k,v.round,a])
      assert.ok(game.act(a))
      if(s.phase!=='playing'||trace.length===budget||k!==game.side||a.kind==='end')break
      if(!orphan&&!lord(s)){
        orphan=true
        game.remnantTurns[k]++
        driver=remnant()
      }
    }
  }
  const out={trace,paid:trace.length}
  if(s.phase!=='playing')out.result=game.result()
  return out
}

export function start(M,mask,map,seat,opening,config={}){
  const group=domain(map.config)
  assert.ok(group.startsWith('leaders/limited/')&&menu(group).includes(opening),'Expected limited leaders opening')
  assert.deepEqual(map.seats,map.config.races.map((_,j)=>j))
  assert.ok(map.seats.includes(seat))
  // release/enlist and grow only retain per-turn state. Recreate them on
  // every restore. The V13.12 memories, including the acting side, persist.
  function players(memories,arm){
    return memories.map((memory,k)=>{
      const model={...M.v1312Model,memory},base=v=>M.v1312Turn(v,model)
      if(k!==seat)return mask.wrap(base)
      const ctx={fallback:base,notify:noop}
      const economy=actor(group,opening,config)(M,ctx,base,noop)
      const turn=arm==='base'?economy:controller(arm)(M,ctx,economy,noop)
      return mask.wrap(checked(M,ctx,turn,()=>assert.fail('Invalid order')))
    })
  }
  const game=open(map.config)
  let closed=false
  function close(){if(!closed){closed=true;game.dispose()}}
  try{
    game.s.rng=game.s.rng>>>0
    const view=game.view
    assert.equal(digest(M.mapOf(view()).tiles),map.terrain)
    game.view=()=>{const v=view();v.config.seed=0;return v}
    const memories=map.seats.map(()=>({})),see=observer(M)
    const look=mask.wrap(v=>({next(){
      const c=see(v)
      return c?{x:c.x,z:encode(M,v,c)}:null
    }}))
    const probe=(k,v)=>k===seat?look(v).next(v):null
    const {trace:prefix,contact,result}=play(game,players(memories,'base'),Infinity,probe)
    if(!contact)return {prefix,contact:null,result,close}
    assert.equal(game.side,seat)
    const point=game.snapshot(),saved=structuredClone(memories)
    function run(arm,n=Infinity){
      assert.ok(!closed,'Closed fork')
      assert.ok(arm==='base'||arms.includes(arm),'Unknown arm')
      assert.ok(n===Infinity||Number.isSafeInteger(n)&&n>=0,'Invalid budget')
      game.restore(point)
      return play(game,players(structuredClone(saved),arm),n)
    }
    return {prefix,contact,run,close}
  }catch(error){close();throw error}
}
