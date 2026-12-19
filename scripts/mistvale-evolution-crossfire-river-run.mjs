// Standalone entry. Stay outside River's fingerprint and dispatch only
// verified, non-duplicate training work. Never publish an experimental arm.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {cycle,home} from './mistvale-evolution-crossfire-river-cycle.mjs'
import {shift} from './mistvale-evolution-crossfire-river-shift.mjs'

const code=version([import.meta.url,'mistvale-evolution-crossfire-river-cycle.mjs',
  'mistvale-evolution-crossfire-river-shift.mjs'])
export function stalled(screen){
  return screen.length===2&&screen.every(t=>t.net<=0)
}
export async function run({stage=31,perSide=4,threads=1,verify=false}={}){
  const initial=await cycle({stage,perSide,threads,verify,progress:(n,i,k)=>console.error(n,i+'/'+k)})
  const base=initial.summary
  // Deliberately blind to the later panel when allocating the second
  // intervention. It uses neither that panel's labels nor its chosen side.
  const fallback=stalled(base.screen)?await shift({source:initial.key,threads,verify}):null
  const s=fallback?.summary
  const plan={code,stage,perSide,cycle:initial.key,proof:digest(base),shift:s?.key??null,
    shiftProof:s?digest(s):null}
  const key=digest(plan),folder=join(home,'runs',key)
  const summary={key,...plan,history:base.duplicates,refill:base.reason,interventions:base.screen.map(t=>t.kind),
    rotation:s?.position??null,firstAction:base.action,next:s?.action??base.action,
    freshGames:base.played+(s?.batches.reduce((count,t)=>count+t.gate.games,0)??0),
    trainingOnly:true,promotion:false}
  write(folder,'summary',summary,verify)
  return {folder,summary}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{stage:{type:'string'},perSide:{type:'string'},threads:{type:'string'},
    run:{type:'boolean'},verify:{type:'boolean'}}})
  assert.ok(!!v.run!==!!v.verify)
  console.log(JSON.stringify(await run({stage:Number(v.stage??31),perSide:Number(v.perSide??4),
    threads:Number(v.threads??1),verify:!!v.verify})))
}
