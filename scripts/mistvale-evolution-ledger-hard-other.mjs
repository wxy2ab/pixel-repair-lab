// Start from the same opening as the failed full elimination trial.
// Switch to the supply-building controller as soon as we have the move.
// Only the timing and the number of actors in a wave are trained here.
import {version} from './mistvale-evolution-jobs.mjs'
import {campaign,options} from './mistvale-evolution-ledger-hard-games.mjs'
import {proposals} from './mistvale-evolution-ledger-hard-transfer.mjs'
import {raid} from './mistvale-evolution-ledger-hard-duo.mjs'
const revision=version([import.meta.url,...['ledger-hard-games','ledger-hard-duo','ledger-hard-transfer',
 'crossfire-hard-policy','sequence-volley','muster-policy'].map(s=>'mistvale-evolution-'+s+'.mjs')])
export const groups={
 thicket:['4-65',9,[3,4],7],
 gorge:['4-65',8,[3,4],5],
 wetland:['1-119',9,[3,4],7],
 early:['2-103',9,[3,4],7]
}
function plan(M,ctx,model,t,log){
 const controller={kind:'muster'}
 return raid(M,ctx,model,{...t,start:t.spec.supply,controller},log)
}
export function choices(group){
 return proposals(groups[group],group).map(t=>{
   t.spec.supply=t.start
   if(t.id==='4-65')t.start=1
   return t
 })
}
export function run({group='thicket',...opts}={}){
 return campaign(plan,choices(group),revision,opts)
}
if(import.meta.main)run(options())
