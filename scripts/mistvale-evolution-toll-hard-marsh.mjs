// Apply the same fixed assignments to a short front where the enemy
// can cross in two moves. Stop before signalling a detached vanguard.
import {version} from './mistvale-evolution-jobs.mjs'
import {campaign,options} from './mistvale-evolution-toll-hard-games.mjs'
import {raid,pair,compass} from './mistvale-evolution-toll-hard-column.mjs'
const revision=version([import.meta.url,...['toll-hard-column','toll-hard-games','truce-hard-wing','muster-policy',
 'rally-field-policy','concert-hard-wind','crossfire-hard-policy','outrider-wing','sequence-volley']
 .map(t=>'mistvale-evolution-'+t+'.mjs')])
export const groups={
 marsh:['4-65',18,[...compass(4,11,8,4,10),...compass(4,12,8,4,10)]],
 bog:['4-65',21,[...compass(5,13,8,5,10),...compass(5,14,8,5,10)]],
 frost:['2-103',16,[...compass(4,16,7,8,9),...compass(4,17,7,8,9)]],
 lake:['2-103',16,[...compass(6,16,7,10,9),...compass(6,17,7,10,9)]]
}
export function run({group='marsh',...opts}={}){
 const [id,standoff,rows]=groups[group]
 return campaign(raid,rows.map((r,i)=>{
  const t=pair(r,i,group,id)
  Object.assign(t.spec,{standoff,bind:true,wind:10})
  return t
 }),revision,opts)
}
if(import.meta.main)run(options())
