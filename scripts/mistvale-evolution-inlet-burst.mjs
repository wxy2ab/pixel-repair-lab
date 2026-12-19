// Follow-up experiment on short battles. Apply the live capital gate
// to both the unaided marksman and hero / group approaches. Do not force
// the fighting controller to keep consuming resources after its window.
import {isMainThread} from 'node:worker_threads'
import {drive} from './mistvale-evolution-inlet-retry-capital.mjs'
import {ref,sample} from './mistvale-evolution-inlet-panel.mjs'
import {incumbent} from './mistvale-evolution-tideline-race.mjs'
import {comparison} from './mistvale-evolution-tideline-bench.mjs'
import {duel} from './mistvale-evolution-inlet-duel.mjs'

export const plans={
  prior:{},
  rapid:{start:3,fire:5,budget:1,kind:'bow',after:'counter'},
  rider:{start:3,fire:5,budget:1,kind:'rider',hero:'kiri',after:'wings'},
  band:{start:3,fire:5,budget:2,kind:'team',after:'wings'},
  short:{start:3,fire:5,budget:1,kind:'bow',after:'counter',stop:6}
}
export function burst(M,ctx,base,record,q,player){
  const prior=duel(M,ctx,base,record,{},player)
  if(!q.fire)return prior
  const strike=drive(M,ctx,base,record,player.risk,q)
  return v=>q.stop&&v.round>q.stop?prior(v):strike(v)
}
const run=comparison(new URL(import.meta.url),burst)
if(import.meta.main&&isMainThread){
  const {plan}=sample(+process.argv[2],+process.argv[3])
  const maps=plan.maps.filter(m=>m.players===2)
  await run({ref,maps,parameters:incumbent(),options:plans,verify:process.argv.includes('--verify'),again:process.argv.includes('--rerun')})
}
