// Transfer the same two-column rule around the archived launch windows
// without replaying any prefix commands as policy input.
import {version} from './mistvale-evolution-jobs.mjs'
import {campaign,options} from './mistvale-evolution-ledger-hard-games.mjs'
import {make,raid} from './mistvale-evolution-ledger-hard-duo.mjs'
const revision=version([import.meta.url,...['ledger-hard-games','ledger-hard-duo','ledger-hard-wave',
 'crossfire-hard-policy','sequence-volley','muster-policy'].map(s=>'mistvale-evolution-'+s+'.mjs')])
export const groups={
 stone:['1-20',10,[4,5],9],
 forest:['1-119',10,[3,4],9],
 rain:['2-103',10,[4,5],9],
}
export function proposals([id,start,wait,count],group){
 const out=[]
 for(const hold of wait)for(const flank of [1,-1])for(const axis of [1,-1]){
   const t=make([axis,flank,count],out.length,group)
   t.id=id;t.start=start
   Object.assign(t.spec,{hold,span:hold+4})
   out.push(t)
 }
 return out
}
export function run({group='stone',...opts}={}){
 return campaign(raid,proposals(groups[group],group),revision,opts)
}
if(import.meta.main)run(options())
