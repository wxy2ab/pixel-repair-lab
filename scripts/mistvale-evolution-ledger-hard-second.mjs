// Retain the last successful first objective before replanning the second.
import {version} from './mistvale-evolution-jobs.mjs'
import {campaign,options} from './mistvale-evolution-ledger-hard-games.mjs'
import {raid,proposal,groups as wave} from './mistvale-evolution-ledger-hard-wave.mjs'
const revision=version([import.meta.url,...['ledger-hard-games','ledger-hard-wave',
 'crossfire-hard-policy','sequence-volley','muster-policy'].map(s=>'mistvale-evolution-'+s+'.mjs')])
export function hold(M,ctx,model,t,log){
  const first=raid(M,ctx,model,t,log)
  const second=raid(M,ctx,model,{...t,start:t.start+t.spec.delay,spec:t.spec.next},log)
  return live=>live.round<t.start+t.spec.delay?first(live):second(live)
}
const pair=rows=>rows.flatMap(([a,b,...rest])=>[[a,b,1,...rest],[a,b,-1,...rest]])
export const groups={
 spring:pair([[5,1],[5,2],[5,3]]),
 bolt:pair([[4,1],[4,2],[4,3]]),
}
export function make([index,n,sign,width=10,delay=4],i,group){
 const [id,rows]=wave.rush
 const t=proposal(rows[index],i,group,id)
 t.spec.delay=delay
 t.spec.next=proposal([t.start+delay,n,width,sign],0,group,id).spec
 t.spec.origin='rush-'+index
 return t
}
export function run({group='spring',...opts}={}){
 return campaign(hold,groups[group].map((r,i)=>make(r,i,group)),revision,opts)
}
if(import.meta.main)run(options())
