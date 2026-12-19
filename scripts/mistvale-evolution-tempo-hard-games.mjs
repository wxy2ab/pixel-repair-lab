import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {version,root} from './mistvale-evolution-jobs.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {load} from './mistvale-evolution-bastion-garrison.mjs'
import {hard} from './mistvale-evolution-duty-hard.mjs'
import {pick,sources,previous as anchor} from './mistvale-evolution-circuit-relief-origin.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {experiment} from './mistvale-evolution-sentry-hard-games.mjs'
import {recruit} from './mistvale-evolution-tempo-hard-policy.mjs'
export const previous='7e1053d4468feb3c66e114fefa37c24fa27c3ba227cc6135a241275c21a514b9'
export const home=join(root,'training/mistvale/evolution/tempo-hard')
export const revision=version([import.meta.url,...['tempo-hard-policy','sentry-hard-games','circuit-relief-origin',
  'beacon-hard-arsenal','rally-field-origin','rendezvous-play','rank-cache','known-forts'].map(a=>'mistvale-evolution-'+a+'.mjs')])
const times=[['7-26',16],['2-80',23],['4-65',16],['1-20',10]]
export function parents(){
  const prior=load(previous),book=sources(load(anchor)),db=hard()
  assert.equal(prior.remaining.length,12)
  return Object.fromEntries(times.map(([id])=>{
    assert.ok(prior.remaining.includes(id))
    const job=db.rows.find(t=>t.id===id)
    const t=pick(job,book)
    return [id,{...t,job}]
  }))
}
export function design(roots,choices,driver){
  const targets=choices.map(({id,start,arm,spec})=>{
    const src=roots[id],{job,controller,data}=src
    const n=data.trace.findIndex(t=>t[0]===job.proof.row.seat&&t[1]===start)
    assert.ok(n>0)
    return {id,start,arm,spec,controller,parent:src.link,prefix:{n,hash:digest(data.trace.slice(0,n))}}
  })
  const plan={revision,previous,driver,fit:frozen().seal.key,targets}
  const key=digest(plan),dir=join(home,key)
  const all=targets.map(task=>({task,job:roots[task.id].job,key:digest([key,task]),
    file:join(dir,task.arm,task.id+'.json.gz')}))
  assert.equal(new Set(all.map(t=>t.file)).size,all.length)
  return {plan,key,dir,all,roots}
}
export function run(opts={}){
  const choices=times.flatMap(([id,start])=>['balance','archers'].map(arm=>({
    id,start,arm,spec:{span:14,count:3,sales:2,style:arm}
  })))
  return experiment(design(parents(),choices,revision),recruit,opts)
}
if(import.meta.main)run(parseArgs({options:{verify:{type:'boolean'},repeat:{type:'boolean'}}}).values)
