// Downstream only. Reopen every unique winning trajectory of each closed
// SEARCH block. The search prior advances after each tested alternative.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {setTimeout as wait} from 'node:timers/promises'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {runOne,opponent} from './mistvale-evolution-tideline-base.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {home,get,digest,save,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as polish} from './mistvale-evolution-inlet-polish.mjs'
import {options,revised} from './mistvale-evolution-inlet-polish-play.mjs'
import {suggest,update} from './mistvale-evolution-inlet-polish-rank.mjs'
import {improves,amend} from './mistvale-evolution-inlet-revisit-rank.mjs'
import {pool} from './mistvale-evolution-inlet-outlook-revisit.mjs'
import {root as upstream} from './mistvale-evolution-inlet-advance-flow.mjs'
import {load} from './mistvale-evolution-inlet-advance-fit.mjs'
import {queue} from './mistvale-evolution-inlet-advance-bank.mjs'
import {arms,reference} from './mistvale-evolution-inlet-advance-learn.mjs'
import {update as rolling,assign,summary} from './mistvale-evolution-inlet-advance-roll.mjs'
import {first} from './mistvale-evolution-inlet-advance-policy.mjs'
import {pursue} from './mistvale-evolution-inlet-advance-delay.mjs'
import {launch,decide} from './mistvale-evolution-inlet-outlook-rank.mjs'
import {jobs as alarms} from './mistvale-evolution-inlet-outlook-play.mjs'
import {verifyTrace} from './mistvale-evolution-inlet-archive-source.mjs'
import {audit,budget,winners,verifyPrefix} from './mistvale-evolution-inlet-advance-revisit-model.mjs'

const revision=version([...sources('mistvale-evolution-inlet-advance-revisit.mjs')])
export const root=join(home,'../inlet-advance-revisit',revision)
const eq=assert.deepEqual,exists=(d,k)=>existsSync(join(d,k+'.json'))
const group='leaders/limited/2'

export function controller(heads,arm){
  if(arm==='base')return (M,ctx,base)=>base
  if(arm==='previous')return launch(heads)
  assert.ok(arms.includes(arm))
  return pursue(heads,()=>arm)
}
function verifyItem(item){
  const {data}=item.one
  eq([item.receipt.n,item.receipt.repairs,item.receipt.hash],[data.trace.length,0,data.hash])
  verifyTrace(data)
  return item
}
export function block(b,maps,chain,source,all,blocks){
  const dir=join(upstream,'block-'+b),ticket=get(dir,'plan'),heads=source.heads
  const models=rolling(source,all,blocks)
  eq(get(dir,'models'),models)
  const scheduled=maps.slice(8*b-8,8*b).map((m,slot)=>({...m,slot}))
  eq(ticket,{b,chain,scheduled,models:digest(models)})
  const key=digest(ticket),jobs=[],batch=[]
  for(const m of scheduled){
    const j=(b-1)*8+m.slot+1,folder=join(dir,String(m.i))
    const data=get(folder,'rows'),{rows,points}=data,page=get(upstream,'map-'+j)
    eq(page,{chain,key,j,i:m.i,rows:digest(data),stats:summary(rows)})
    const ref=verifyItem(verified(folder,key,m,null,'base'))
    eq([points.i,points.terrain,points.base,rows.length],[m.i,m.terrain,m.seats.map(s=>terminal(ref.one.data,s)),2])
    const alerts=alarms([points],heads.hazard)
    for(const seat of m.seats){
      const t=rows[seat],seatDir=join(folder,'seat-'+seat)
      const trigger=first(heads,points.points,seat),base=points.base[seat],control=t.control
      const prior=decide(heads.player,alerts[seat].trip?.x)
      eq(control.arm,prior==='base'?'base':'previous')
      const picks=assign(source,models,trigger,control)
      const fixed={i:m.i,seat,base,control,trigger,picks}
      eq(get(seatDir,'choices'),{key,...fixed})
      eq(Object.fromEntries(Object.keys(fixed).map(k=>[k,t[k]])),fixed)
      const waves=trigger?.kind==='wave'?arms:[]
      eq(Object.keys(t).sort(),[...Object.keys(fixed),...waves].sort())
      const check=(r,arm)=>{
        const item=verifyItem(verified(seatDir,key,m,seat,arm)),{one}=item
        eq([item.link,r.arm,terminal(one.data,seat),one.data.combat],[r.link,arm,r.y,ref.one.data.combat])
        for(const e of one.orders[seat])eq(one.data.trace[e.offset],[seat,e.round,e.action])
        if(arm!=='previous'){
          const marks=one.observations.filter(e=>e.value.stage==='advance')
          eq(marks.map(e=>[e.offset,e.value.arm,e.value.x]),[[trigger.offset,arm,trigger.x]])
          eq(one.data.trace.slice(0,trigger.offset),ref.one.data.trace.slice(0,trigger.offset))
        }
      }
      if(control.arm==='previous')check(control,'previous')
      for(const arm of waves)check(t[arm],arm)
      jobs.push(...winners(t,ref.link,arms))
    }
    batch.push(...rows);chain=digest(page)
  }
  const close=get(upstream,'closed-'+b),report=summary(batch)
  all.push(...batch);blocks.push(report)
  eq(close,{b,chain,key,report,totals:summary(all)})
  return {chain:digest(close),heads,jobs,key,dir,scheduled}
}

function parent(source,job){
  const {i,seat,arm}=job,map=source.scheduled.find(t=>t.i===i)
  const origin=join(source.dir,String(i)),raw=arm==='base'
  const item=verifyItem(verified(raw?origin:join(origin,'seat-'+seat),source.key,map,raw?null:seat,arm))
  eq([item.link,terminal(item.one.data,seat)],[job.link,job.y])
  return {map,item}
}
function improve(M,mask,source,folder,key,job,model,verify){
  const {seat,arm}=job,build=controller(source.heads,arm)
  let {map,item}=parent(source,job)
  let edits=[],best=job.y,points,remaining=3
  const attempts=[]
  while(remaining>0){
    points??=options(M,mask,map,seat,item.one.data,edits)
    const a=suggest(model,group,best,pool(points,attempts,best),attempts)
    if(!a)break
    const label='try-'+(attempts.length+1),next=amend(edits,{round:a.point.round,method:a.method})
    const driver=revised(build,next)
    const play=(check,recompute)=>runOne(M,mask,map,seat,label,folder,key,driver,check,recompute)
    const test=verifyItem(play(verify,verify))
    verifyPrefix(item.one,test.one,seat,a)
    const after=terminal(test.one.data,seat),accepted=improves(best,after)
    assert.notEqual(after.hash,best.hash)
    if(accepted&&!verify)eq(play(true,true).link,test.link)
    const row={label,from:item.link,link:test.link,...a,before:best,after,edits:next,accepted,
      confirmed:accepted,prior:digest(model)}
    save(folder,label,row,verify)
    attempts.push(row)
    update(model,group,row)
    remaining=budget(remaining,accepted)
    if(accepted){item=test;best=after;edits=next;points=null}
  }
  return {job,attempts,best,link:item.link}
}
function recover(source,folder,key,row,model){
  const {job}=row
  let {map,item}=parent(source,job)
  for(const a of row.attempts){
    eq([get(folder,a.label),a.prior,a.confirmed],[a,digest(model),a.accepted])
    const trial=verifyItem(verified(folder,key,map,job.seat,a.label))
    eq([trial.link,terminal(trial.one.data,job.seat)],[a.link,a.after])
    verifyPrefix(item.one,trial.one,job.seat,a)
    update(model,group,a)
    if(a.accepted)item=trial
  }
}
export async function run(last,mode){
  const verify=mode==='--verify'
  assert.ok(['--verify','--run','--follow'].includes(mode)&&Number.isInteger(last)&&last>=1&&last<=6)
  const {duels:maps,key:bank}=queue(),ref=get(upstream,'plan'),trained=load()
  eq(ref,{revision:'3c93f83631098a8131f3455a865642ccb1f5e74025c36c0fce166d84ce2cb87b',split:'search',
    source:digest(trained.result),bank,arms,reference,engine:environment(),opponent,block:8,n:48,seats:96})
  const all=[],blocks=[]
  const prior=get(polish,'visit-530'),original=digest(prior),model=prior.model
  eq(original,'ece2e9ee82bde82a23d06fa57206244f36ce1016ae44e77645bfeebd0ebb5969')
  const ticket={revision,split:'search',source:digest(ref),original,group}
  const release=verify?()=>{}:lock(root)
  let undo,mask
  try{
    console.log(root)
    save(root,'plan',ticket,verify)
    let chain=digest(ticket),previous=ticket.source
    const totals={aliases:0,routes:0,tried:0,attempts:0,wins:0,accepted:0,changed:0,multiple:0,rounds:0,losses:0}
    const M=native()
    undo=installKnownForts(M);mask=protectedView(M)
    for(let b=1;b<=last;b++){
      while(!exists(upstream,'closed-'+b)){
        assert.ok(!verify)
        if(mode!=='--follow'||!alive(upstream)||existsSync(join(root,'STOP')))return
        await wait(15000)
      }
      const source=block(b,maps,previous,trained,all,blocks)
      previous=source.chain
      const dir=join(root,'block-'+b),spec={chain,previous,jobs:source.jobs,prior:digest(model)},key=digest(spec)
      save(dir,'plan',spec,verify)
      for(const [id,job] of source.jobs.entries()){
        const name='route-'+(id+1),folder=join(dir,name),closed=exists(folder,'done')
        if(!closed&&!verify&&existsSync(join(root,'STOP')))return
        const old=closed&&!verify,prior=digest(model)
        const row=old?get(folder,'done').row:improve(M,mask,source,folder,key,job,model,verify)
        eq(job,row.job)
        const hits=audit(row),best=row.best
        if(old)recover(source,folder,key,row,model)
        totals.aliases+=job.aliases.length
        totals.attempts+=row.attempts.length
        totals.wins+=row.attempts.filter(t=>t.after.win).length
        totals.routes++;totals.tried+=Number(row.attempts.length>0)
        totals.accepted+=hits;totals.changed+=Number(hits>0);totals.multiple+=Number(hits>1)
        totals.rounds+=job.y.rounds-best.rounds;totals.losses+=job.y.losses-best.losses
        const page={key,chain,prior,row,after:digest(model),totals}
        save(folder,'done',page,verify||closed)
        chain=digest(page)
        if(!old)console.log(JSON.stringify({b,route:id+1,i:job.i,seat:job.seat,arm:job.arm,hits,totals}))
      }
      const report={chain,key,previous,totals,model}
      save(root,'closed-'+b,report,verify)
      chain=digest(report)
    }
    if(last===6)save(root,'summary',{chain,totals,model},verify)
  }finally{mask?.close();undo?.();release()}
}
if(import.meta.main)await run(Number(process.argv[2]??6),process.argv[3]??'--follow')
