// Equal commands alone do not prove equal future policy. Rebuild the
// original and held owner's memories side by side through the pivot turn.
// Enemy decisions and owner remnant orders are outside the intervention.
import assert from 'node:assert/strict'
import {isDeepStrictEqual as same} from 'node:util'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {adaptiveDriver} from './mistvale-evolution-adaptive-driver.mjs'
import {shared} from './mistvale-evolution-reactive-format.mjs'
import {pilot} from './mistvale-evolution-pressure-policy.mjs'
import {hold} from './mistvale-evolution-pressure-hold.mjs'

export function equivalent(M,job,model,policy,part){
  const {row:{config,seat},pool}=job.proof
  const g=open(config),view=()=>{const v=g.view();v.config.seed=0;return v}
  const first=part.events[0],seen=new Set()
  let offset=0,turn=null,steps=0
  const sides=[pilot,hold].map(create=>{
    const modelState={memory:{},weights:pool.champion},choose=shared(policy)
    const log={planning:0,released:[]},events=[]
    const fallback=v=>adaptiveDriver(M,M.v1313Turn,v,modelState,choose)
    const notify=e=>events.push({offset,...e})
    const make=create(M,{fallback,memory:modelState.memory,notify},model,create===hold?log:undefined)
    return {make,log,modelState,events}
  })
  try{
    assert.equal(g.s.rng>>>0,part.combat)
    assert.equal(digest(M.mapOf(view()).tiles),part.terrain)
    for(const [j,[k,r,a]] of part.trace.entries()){
      if(r>first.round||j>first.offset&&k!==seat)break
      offset=j
      assert.deepEqual([g.side,g.s.round],[k,r])
      if(!seen.has(k)){
        M.wildUnits(view())
        seen.add(k)
      }
      if(k===seat&&g.s.units.some(u=>!u.side&&u.hp>0&&u.type==='leader')){
        for(const runner of sides){
          const v=view()
          if(turn!==r)runner.driver=runner.make(v)
          const actual=runner.driver.next(v)
          assert.equal(digest(actual),digest(a),'Mismatch on owner command '+job.j+'/'+j)
        }
        turn=r
        steps++
      }
      g.act(structuredClone(a))
    }
    assert.ok(steps>0)
    for(const t of sides)assert.equal(digest(t.events),digest(part.events))
    assert.deepEqual(sides[1].log,part.log)
    const [left,right]=sides.map(t=>t.modelState.memory)
    return {steps,equal:same(left,right),memory:[digest(left),digest(right)]}
  }finally{g.dispose()}
}
