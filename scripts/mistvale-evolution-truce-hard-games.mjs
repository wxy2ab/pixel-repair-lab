import assert from 'node:assert/strict'
import {join} from 'node:path'
import {root,version} from './mistvale-evolution-jobs.mjs'
import {design,experiment} from './mistvale-evolution-sentry-hard-games.mjs'
import {load} from './mistvale-evolution-bastion-garrison.mjs'
import {key as source,sources,options} from './mistvale-evolution-sequence-hard-games.mjs'
import {strategy} from './mistvale-evolution-truce-hard-policy.mjs'
export {source,sources,options}
export const home=join(root,'training/mistvale/evolution/truce-hard')
export const previous='6546ef35bffe2f9d1a4ba4716f0d1bcb05cd47b20e6b3773675f517a346c4439'
const revision=version([import.meta.url,...['truce-hard-policy','sequence-hard-menu','sequence-hard-games',
  'concert-hard-policy','crossfire-hard-policy','rally-field-policy','sentry-hard-games','rendezvous-play']
  .map(t=>'mistvale-evolution-'+t+'.mjs')])
export function campaign(play,proposals,code,opts){
  const prior=load(previous),{roots}=sources()
  const tasks=proposals.map(({arm,spec,start=18,id='1-125'})=>{
    assert.ok(prior.remaining.includes(id))
    return {id,arm,start,spec}
  })
  const db=design(roots,tasks,{revision,previous,source,code})
  db.dir=join(home,db.key)
  for(const t of db.all)t.file=join(db.dir,t.task.arm,t.job.id+'.json.gz')
  return experiment(db,play,opts)
}
export function plan([begin,hold,size,raid,all=false,radius=5,fire=false,span=3]){
  return {span,begin:begin-18,hold,size,raid:raid-18,all,radius,fire}
}
export const sets={
 return:[21,22,23].flatMap(r=>[24,25,0].map(raid=>[r,5,3,raid])),
 wait:[[24,0,0,25],[24,1,3,25,true],[23,2,4,25,true],[23,4,6,0,true],[22,6,5,0,true],
   [21,8,8,0,true],[19,5,4,0,true,5,false,0],[21,5,4,0,true,5,true,0],[23,5,4,0,true,5,false,0]]}
export function run({group='return',...opts}={}){
  return campaign(strategy,sets[group].map((row,i)=>({arm:group+'-'+i,spec:plan(row)})),revision,opts)
}
if(import.meta.main)run(options())
