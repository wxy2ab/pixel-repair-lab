// Rebuild every player's private state and the unexecuted orders from
// the start. Discard only the acting player's stale queue at the fork.
import assert from 'node:assert/strict'
import {open,play} from './mistvale-v138-ffa.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {adaptiveDriver} from './mistvale-evolution-adaptive-driver.mjs'
import {allowed} from './mistvale-evolution-fork-push.mjs'

export function rollout(M,{proof,base},point,arm){
  const {row:{config,seat,rival},pool}=proof
  const {offset,round,original,options}=point
  const actions=options[arm]
  assert.ok(actions.length)
  const game=open(config)
  try{
    const combat=game.s.rng=game.s.rng>>>0
    assert.equal(combat,base.combat)
    const terrain=digest(M.mapOf(game.view()).tiles)
    assert.equal(terrain,base.terrain)
    const view=game.view
    game.view=()=>{const v=view();v.config.seed=0;return v}
    const trace=[]
    let issued=0,attempted=false
    const players=config.races.map((_,k)=>{
      const memory={}
      if(k!==seat){
        if(rival==='champion'||rival==='previous')return v=>M.v1313Turn(v,{memory,weights:pool[rival]})
        return v=>M[rival+'Turn'](v,{...M[rival+'Model'],memory})
      }
      const model={memory,weights:pool.champion}
      function start(v){return adaptiveDriver(M,M.v1313Turn,v,model,()=>0)}
      return v=>{
        let current=start(v),active=false
        return {next(live=v){
          if(trace.length===offset){
            assert.equal(live.round,round)
            assert.deepEqual(current.next(live),original,'Original decision changed')
            assert.equal(live.gold[0],point.context.gold)
            active=attempted=true
            current=null
          }
          if(active&&issued<actions.length){
            const a=actions[issued]
            if(a.kind!=='move'||allowed(M,live,a)){issued++;return a}
            active=false
          }
          current??=start(live)
          return current.next(live)
        }}
      }
    })
    const result=play(game,players,undefined,(v,k,a)=>trace.push([k,v.round,a]))
    assert.ok(attempted&&issued>0)
    const data={combat,terrain,trace,hash:traceHash(trace),result,issued}
    validate(base,seat,point,arm,data)
    return data
  }finally{game.dispose()}
}

export function terminal(data,seat){
  const {result,trace,hash}=data
  const counts=result.commands.map(()=>0)
  for(const [k] of trace)counts[k]++
  assert.deepEqual(counts,result.commands)
  assert.equal(hash,traceHash(trace))
  return {hash,win:result.winner===seat,winner:result.winner,timeout:result.reason==='timeout',
    rounds:result.rounds,losses:result.losses[seat],actions:trace.length}
}
export function validate(base,seat,point,arm,data){
  const {offset,round,original,options}=point
  assert.deepEqual(base.trace[offset],[seat,round,original])
  assert.equal(data.combat,base.combat)
  assert.equal(data.terrain,base.terrain)
  assert.equal(traceHash(data.trace.slice(0,offset)),traceHash(base.trace.slice(0,offset)))
  const n=data.issued
  assert.ok(Number.isSafeInteger(n)&&n>0&&n<=options[arm].length)
  assert.deepEqual(data.trace.slice(offset,offset+n),options[arm].slice(0,n).map(a=>[seat,round,a]))
  return {...terminal(data,seat),issued:n,complete:n===options[arm].length}
}
