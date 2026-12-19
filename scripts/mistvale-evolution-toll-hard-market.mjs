// Apply the same fixed assignments to a short front where the enemy
// can cross in two moves. Stop before signalling a detached vanguard.
import {send} from './mistvale-evolution-crossfire-hard-policy.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {campaign,options} from './mistvale-evolution-toll-hard-games.mjs'
import {raid,pair,compass} from './mistvale-evolution-toll-hard-column.mjs'
const revision=version([import.meta.url,...['toll-hard-column','toll-hard-games','truce-hard-wing','muster-policy',
 'rally-field-policy','concert-hard-wind','crossfire-hard-policy','outrider-wing','sequence-volley']
 .map(t=>'mistvale-evolution-'+t+'.mjs')])

export function trade(M,ctx,model,task,log){
 const {spec,start}=task,prior=raid(M,ctx,model,{...task,start:spec.begins},log)
 return live=>{
   if(live.round<start||live.round>=spec.begins)return prior(live)
   let driver,n=0
   return {next(v=live){
     if(!driver&&n++<5){
       const s=M.v4Visible(v)
       const a=M.v11Orders.build(s,spec.industry,spec.level,spec.branch,0)
       if(a)return send(ctx,log,v.round,a,'income',{stock:M.ecoStock(s,0)})
     }
     driver??=prior(v)
     return driver.next(v)
   }}
 }
}
export const groups={
 gem:['2-103',15,'market',2,2,[...compass(6,15,7,9,9),...compass(6,16,7,9,9)]],
 coin:['2-103',16,'market',2,1,[...compass(6,15,7,10,9),...compass(6,16,7,10,9)]],
 peak:['2-103',18,'academy',2,1,[...compass(6,16,7,9,9),...compass(6,17,7,9,9)]],
 jade:['2-103',16,'market',3,2,[...compass(6,16,7,9,9),...compass(6,17,7,9,9)]],
 cedar:['4-65',18,'market',2,2,[...compass(5,12,8,5,10),...compass(5,13,8,5,10)]]
}
export function run({group='gem',...opts}={}){
 const [id,standoff,industry,level,branch,rows]=groups[group]
 return campaign(trade,rows.map((r,i)=>{
  const t=pair(r,i,group,id)
  Object.assign(t.spec,{begins:t.start,standoff,industry,level,branch,bind:true,wind:10})
  t.start=3
  return t
 }),revision,opts)
}
if(import.meta.main)run(options())
