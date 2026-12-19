// One prospective diagnostic. No comparing candidate versions on this
// panel, no stopping on interim wins and no feedback to either learner.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync,statfsSync} from 'node:fs'
import {setPriority,constants} from 'node:os'
import {setTimeout as wait} from 'node:timers/promises'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {home,digest,get,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as training,run as reproduce} from './mistvale-evolution-inlet-ladder-loop.mjs'
import {extract,pack} from './mistvale-evolution-inlet-ladder-web.mjs'
import {root as arena,controlKey,status,freeze,descriptor,run as match} from './mistvale-evolution-inlet-ladder-arena.mjs'

const source=()=>version([...sources('mistvale-evolution-inlet-ladder-release.mjs')].sort())
const revision=source()
export const root=join(home,'ladder-release',revision)
const eq=assert.deepEqual
export const count=36
const ready=(d,k)=>existsSync(join(d,k+'.json'))
const spec=()=>({revision,count,controlKey,training:digest(get(training,'plan')),
  split:'dev',schedule:'Use the post-map 36 student once, all seats. No interim outcomes or default player changes.',
  targets:[.7,.5,.4],players:[2,3,4],maps:360,seats:1080})
export function decision(report){
  const {all,players,games}=report
  eq([games,all.n,all.maps],[1440,1080,360])
  const goals=spec().targets
  eq(players.map(p=>[p.players,p.maps,p.n]),[[2,120,240],[3,120,360],[4,120,480]])
  for(const p of [all,...players]){
    eq(p.a-p.b,p.gain-p.loss)
    assert.ok(p.changed>=p.gain+p.loss&&p.changed<=p.n)
    eq([p.candidateRate,p.shoalRate],[p.a/p.n,p.b/p.n])
  }
  for(const k of ['a','b','gain','loss','aTimeout','bTimeout','changed'])
    eq(players.reduce((s,t)=>s+t[k],0),all[k])
  const rates=players.map((p,i)=>({players:p.players,wins:p.a,seats:p.n,rate:p.candidateRate,
    goal:goals[i],met:p.candidateRate>=goals[i],interval:p.interval}))
  return {rates,reached:rates.every(r=>r.met),positive:all.interval[0]>0,
    regressed:players.filter(p=>p.interval[1]<0).map(p=>p.players),
    net:all.gain-all.loss,timeouts:all.aTimeout-all.bTimeout,promoted:false}
}
export function progress(){
  const t=ready(root,'candidate')?get(root,'candidate'):null
  let available=0
  while(available<count&&ready(training,'closed-'+available))available++
  return {root,available,count,control:status(),candidate:t?status(t.key):null,complete:ready(root,'report')}
}
export async function run(mode){
  assert.ok(['follow','verify'].includes(mode))
  const verify=mode==='verify',unlock=verify?()=>{}:lock(root)
  try{
    const plan=spec(),stop=()=>!verify&&existsSync(join(root,'STOP'))
    save(root,'plan',plan,verify)
    console.log(JSON.stringify(progress()))
    while(!ready(training,'closed-'+(count-1))){
      if(verify)throw Error('Incomplete training prefix')
      if(stop())return
      await wait(30000)
    }
    if(stop())return
    eq(source(),revision)
    const {chain,weights}=extract(count),d=descriptor({model:weights})
    const key=digest(d)
    if(!verify&&!ready(root,'candidate')){
      // Reproduce the training page chain, interventions and weight updates
      // using only its original input boundaries before authorizing the match.
      await reproduce('verify',count)
      eq(source(),revision)
      eq(await freeze({model:weights}),key)
    }
    eq(get(join(arena,'candidate',key),'plan'),d)
    const web=await pack(count,verify)
    eq(web.manifest.student,digest(d.model))
    save(root,'candidate',{plan:digest(plan),key,chain,web:web.key,student:web.manifest.student},verify)
    console.log('frozen',key,web.key)
    while(!status().sealed){
      if(verify)throw Error('Unsealed control')
      if(stop())return
      await wait(30000)
    }
    if(stop())return
    eq(source(),revision)
    const space=statfsSync(root)
    assert.ok(space.bavail*space.bsize>=5*1024**3,'Insufficient space for the independent match')
    const result=await match(key,{workers:1,verify})
    const gate=decision(result)
    save(root,'report',{key,chain,gate,summary:digest(result)},verify)
    console.log(JSON.stringify(gate))
  }finally{unlock()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_LOW)
  if(process.argv[2]==='--status')console.log(JSON.stringify(progress()))
  else await run(process.argv[2]?.slice(2))
}
