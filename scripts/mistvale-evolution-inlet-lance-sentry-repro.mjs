// Minimal native regression for the unsealed reserve game that attempted
// a Wind Dew on a full-movement defender on R6. No result is borrowed.
import assert from 'node:assert/strict'
import {setPriority,constants} from 'node:os'
import {source,control} from './mistvale-evolution-inlet-lance-control.mjs'
import {runtime,game,audit,divergence} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {veto} from './mistvale-evolution-inlet-lance-sentry-veto.mjs'
import {evidence} from './mistvale-evolution-inlet-lance-sentry-loop.mjs'

export function check(){
  const j=54,seat=0,arm='reserve',src=source(j),{m}=src
  assert.equal(m.i,468054)
  const rt=runtime()
  try{
    const base=control(src),trial=game(rt,m,seat,veto,arm)
    const receipt=audit(rt,m,trial,seat)
    const off=divergence(base.data,trial.data,seat)
    assert.notEqual(off,null)
    const events=evidence(trial.data,trial.orders,seat,arm,off,{off:0})
    assert.ok(events.some(e=>e.round===6))
    return {i:m.i,seat,arm,off,trigger:events.length,n:receipt.n,hash:receipt.hash,repairs:receipt.repairs}
  }finally{rt.close()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  console.log(JSON.stringify(check()))
}
