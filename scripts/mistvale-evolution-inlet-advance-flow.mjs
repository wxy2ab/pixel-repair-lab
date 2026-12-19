// Different execution times on both seats of every new SEARCH map.
// Freeze a whole block before play. Only closed blocks can change a model.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {runOne,opponent} from './mistvale-evolution-tideline-base.mjs'
import {game} from './mistvale-evolution-estuary-series.mjs'
import {queue} from './mistvale-evolution-inlet-advance-bank.mjs'
import {replay} from './mistvale-evolution-inlet-outlook-data.mjs'
import {jobs} from './mistvale-evolution-inlet-outlook-play.mjs'
import {launch,decide as alarm} from './mistvale-evolution-inlet-outlook-rank.mjs'
import {first,player} from './mistvale-evolution-inlet-advance-policy.mjs'
import {rollout} from './mistvale-evolution-inlet-advance-pilot.mjs'
import {load} from './mistvale-evolution-inlet-advance-fit.mjs'
import {arms,reference} from './mistvale-evolution-inlet-advance-learn.mjs'
import {choose} from './mistvale-evolution-inlet-advance-value.mjs'
import {decide,pursue} from './mistvale-evolution-inlet-advance-delay.mjs'
import {update,assign,summary} from './mistvale-evolution-inlet-advance-roll.mjs'

const revision=version([...sources('mistvale-evolution-inlet-advance-flow.mjs')])
export const root=join(home,'advance-flow',revision)
const exists=(d,k)=>existsSync(join(d,k+'.json'))

function match(M,mask,m,folder,key,source,models,verify){
  const ref=runOne(M,mask,m,null,'base',folder,key,null,verify,verify)
  const points=replay(M,mask,m,ref.one.data),{heads}=source
  const tasks=jobs([points],heads.hazard),rows=[]
  for(const seat of m.seats){
    const base=points.base[seat],dir=join(folder,'seat-'+seat)
    const trigger=first(heads,points.points,seat)
    const prior=alarm(heads.player,tasks[seat].trip?.x)
    const play=(arm,driver,t)=>rollout(M,mask,m,seat,arm,dir,key,driver,ref,t,verify)
    const control=prior==='base'?{arm:'base',link:ref.link,y:base}:play('previous',launch(heads))
    const picks=assign(source,models,trigger,control)
    const t={i:m.i,seat,base,control,trigger,picks}
    save(dir,'choices',{key,...t},verify)
    if(trigger?.kind==='wave'){
      for(const k of new Set([...picks.order,...arms]))t[k]=play(k,pursue(heads,()=>k),trigger)
    }
    // Replay the public controllers independently of offline selection.
    for(const [kind,driver] of [
      ['rolling',pursue(heads,x=>decide(models.fit,x))],
      ['frozen',player(heads,x=>choose(source.model,x))]
    ]){
      const k=picks[kind]
      if(k==='base'&&m.slot!==0)continue
      const run=game(M,mask,m,seat,driver),target=k==='base'?control:t[k]
      assert.deepEqual([run.data.hash,run.data.repairs],[target.y.hash,[]])
      const mark=run.observations.find(e=>e.value.stage==='advance')
      assert.equal(mark?.value.arm??'base',k)
    }
    rows.push(t)
  }
  return {points,rows}
}
export function run(limit,mode){
  assert.ok(Number.isSafeInteger(limit)&&limit>=1&&limit<=48)
  assert.ok(['--verify','--run'].includes(mode))
  const verify=mode==='--verify',release=verify?()=>{}:lock(root)
  let undo,mask
  try{
    const {duels:maps,key:bank}=queue(),source=load()
    const spec={revision,split:'search',source:digest(source.result),bank,arms,reference,
      engine:environment(),opponent,block:8,n:48,seats:96}
    console.log(root)
    save(root,'plan',spec,verify)
    const M=native()
    undo=installKnownForts(M);mask=protectedView(M)
    let chain=digest(spec)
    const blocks=[],all=[]
    for(let start=0;start<limit;start+=spec.block){
      const b=1+start/spec.block,dir=join(root,'block-'+b)
      const models=update(source,all,blocks)
      const scheduled=maps.slice(start,start+spec.block).map((m,slot)=>({...m,slot}))
      const ticket={b,chain,scheduled,models:digest(models)},key=digest(ticket)
      const frozen=verify||exists(dir,'plan')
      save(dir,'models',models,frozen);save(dir,'plan',ticket,frozen)
      if(!frozen)console.log(JSON.stringify({b,key,seen:models.extra,hold:models.fit.hold,reset:models.search.hold}))
      const batch=[]
      for(const m of scheduled){
        const j=start+m.slot+1
        if(j>limit)return
        const folder=join(dir,String(m.i)),name='map-'+j,done=exists(root,name)
        if(!verify&&!done&&existsSync(join(root,'STOP')))return
        const data=done&&!verify?get(folder,'rows'):match(M,mask,m,folder,key,source,models,verify)
        save(folder,'rows',data,verify||done)
        const page={chain,key,j,i:m.i,rows:digest(data),stats:summary(data.rows)}
        save(root,name,page,verify||done)
        chain=digest(page);batch.push(...data.rows)
        if(!done||j===limit)console.log(JSON.stringify({j,i:m.i,stats:page.stats}))
      }
      all.push(...batch)
      const report=summary(batch),totals=summary(all)
      const footer={b,chain,key,report,totals}
      save(root,'closed-'+b,footer,verify)
      chain=digest(footer);blocks.push(report)
    }
    if(limit===48){
      const next=update(source,all,blocks)
      save(root,'next',next,verify)
      save(root,'summary',{plan:digest(spec),chain,blocks,totals:summary(all),next:digest(next)},verify)
    }
  }finally{mask?.close();undo?.();release()}
}
if(import.meta.main)run(Number(process.argv[2]),process.argv[3])
