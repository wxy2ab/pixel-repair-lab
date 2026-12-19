// Apply the same fixed assignments to a short front where the enemy
// can cross in two moves. Stop before signalling a detached vanguard.
import {version} from './mistvale-evolution-jobs.mjs'
import {campaign,options} from './mistvale-evolution-toll-hard-games.mjs'
import {raid,pair,compass} from './mistvale-evolution-toll-hard-quarry.mjs'
const revision=version([import.meta.url,...['toll-hard-column','toll-hard-quarry','toll-hard-games','truce-hard-wing','muster-policy',
 'rally-field-policy','concert-hard-wind','crossfire-hard-policy','outrider-wing','sequence-volley']
 .map(t=>'mistvale-evolution-'+t+'.mjs')])

export const groups={
 first:[18,17,2,true,[...compass(4,9,8,4,9),...compass(4,10,8,4,9)]],
 rise:[21,18,2,true,[...compass(4,10,8,4,9),...compass(4,11,8,4,9)]],
 shade:[19,19,1,true,[...compass(4,10,8,4,9),...compass(4,11,8,4,9)]],
 dawn:[16,15,2,true,[...compass(4,9,8,4,9),...compass(4,10,8,4,9)]]
}
export function run({group='first',...opts}={}){
 const [standoff,wall,market,finance,rows]=groups[group]
 return campaign(raid,rows.map((r,i)=>{
  const t=pair(r,i,group,'4-65')
  Object.assign(t.spec,{standoff,wall,bind:true,wind:10,market,finance,develop:true,quorum:1})
  return t
 }),revision,opts)
}
if(import.meta.main)run(options())
