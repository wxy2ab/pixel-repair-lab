// Real, previously unplayed SEARCH branches. One model is frozen for six
// maps. Reordering work by parent size cannot expose a sibling terminal.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync,statfsSync} from 'node:fs'
import {constants,setPriority} from 'node:os'
import {setTimeout as wait} from 'node:timers/promises'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version,compress} from './mistvale-evolution-jobs.mjs'
import {sources,native,check} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {path,verified} from './mistvale-evolution-cairn-arena.mjs'
import {game} from './mistvale-evolution-estuary-series.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {verifyPrefix} from './mistvale-evolution-inlet-watchtower-trial.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {improves} from './mistvale-evolution-inlet-shoal-policy.mjs'
import {drive} from './mistvale-evolution-inlet-ladder-climb.mjs'
import {source} from './mistvale-evolution-inlet-splice-check.mjs'
import {pool} from './mistvale-evolution-inlet-splice-data.mjs'
import {prepare,dominated} from './mistvale-evolution-inlet-splice-game.mjs'
import {fit} from './mistvale-evolution-inlet-splice-rank.mjs'
import {root as input} from './mistvale-evolution-inlet-splice-budget.mjs'
import {cap,choose,schedule,result,training} from './mistvale-evolution-inlet-splice-plan.mjs'
const revision=version([...sources('mistvale-evolution-inlet-splice-lab.mjs')].sort())
export const root=join(home,'splice-lab',revision)
const eq=assert.deepEqual
const size=6
function gather(first,prev){
  const jobs=[],lessons=[],proofs=[]
  for(let j=first;j<first+size;j++){
    const a=source(j),{s,rows}=a,{m}=s,seal=get(input,'closed-'+j)
    const {parents,training}=pool(a)
    eq([seal.j,seal.parent,seal.chain,seal.labels],[j,digest(a.seal),prev,digest(training)])
    prev=digest(seal)
    lessons.push(...training)
    proofs.push(prev)
    for(const row of rows){
      const job=choose(s,row)
      if(!job)continue
      const {seat,link}=job
      const one=job.mode==='extend'?parents.find(t=>t.link===link).one:
        job.mode==='second'?s.traces[seat].find(t=>t.q.link===link).q.one:s.ref.one
      eq(terminal(one.data,seat),job.b)
      jobs.push({job,m,one})
    }
  }
  jobs.sort((a,b)=>a.job.b.actions-b.job.b.actions||a.m.i-b.m.i||a.job.seat-b.job.seat)
  return {jobs,lessons,proofs,prev}
}
function attempt(rt,dir,key,parent,fork,pick,limit,index,mode){
  const {job,m,one:before}=parent,{seat}=job,arm='new-'+index
  const file=path(dir,m,seat,arm),code='partial-'+index
  const verify=['verify','replay'].includes(mode),fresh=!existsSync(file)&&!existsSync(join(dir,code+'.json'))
  const {edit}=pick,request=digest([key,m.i,m.terrain,seat,arm])
  const run=()=>fork.branch(edit,limit)
  if(fresh){
    assert.ok(!verify)
    const p=run()
    if(p.one){
      const one=p.one,receipt=check(rt.M,m,one,seat)
      eq(receipt.repairs,0)
      compress(file,{request,one,receipt,link:digest([request,one,receipt])})
    }else save(dir,code,{request,p})
  }
  if(!existsSync(file)){
    const stored=get(dir,code),{p}=stored
    eq([stored.request,p.cost,p.partial[0]],[request,p.partial.length,[seat,edit.round,edit.action]])
    assert.ok(p.cost>0&&p.cost<=limit&&['dominated','budget'].includes(p.reason))
    if(p.reason==='budget')eq(p.cost,limit)
    else assert.ok(dominated(job.b,p.state.round,p.state.losses))
    if(!fresh)eq(run(),p)
    return {arm,pick,cost:p.cost,reason:p.reason,state:p.state,link:digest(stored)}
  }
  assert.ok(!existsSync(join(dir,code+'.json')))
  const q=verified(dir,key,m,seat,arm),{one,receipt}=q,y=terminal(one.data,seat)
  verifyPrefix(before.data,one.data,seat,edit,edit.action)
  eq([receipt.repairs,y.hash],[0,receipt.hash])
  const cost=y.actions-edit.offset
  assert.ok(cost>0&&cost<=limit)
  if(!fresh)eq(check(rt.M,m,one,seat),receipt)
  if(mode==='replay')eq(digest(run().one),digest(one))
  // No improvement can be accepted until it also reproduces from the
  // original opening, with each player regenerating every command.
  const accepted=improves(job.b,y)
  if(accepted||mode==='replay'){
    const full=game(rt.M,rt.mask,m,seat,drive(job.plan.concat(edit)))
    eq(full.data.hash,y.hash)
    eq(digest(full),digest(one))
  }
  return {arm,pick,cost,y,link:q.link,accepted}
}
function work(rt,base,parent,model,chain,mode,stop){
  const {m,job,one}=parent,dir=join(base,m.i+'-'+job.seat),file=join(dir,'row.json')
  const verify=['verify','replay'].includes(mode),closed=existsSync(file)
  const ticket={m,job,model:digest(model),chain,limit:cap(model,job.b)},key=digest(ticket)
  save(dir,'ticket',ticket,closed||verify)
  if(closed&&!verify){
    const row=get(dir,'row')
    eq([row.key,row.i,row.seat,row.end],[key,m.i,job.seat,result(job,row.attempts)])
    return row
  }
  const time=performance.now(),fork=prepare(rt.M,rt.mask,m,one,job.seat,job.plan)
  try{
    const scheduleStart=performance.now(),queue=schedule(model,job,fork.options)
    save(dir,'queue',queue,verify)
    const attempts=[]
    let cost=job.b.actions
    for(const [index,pick] of queue.entries()){
      if(stop())return null
      if(cost>=ticket.limit)break
      const t=attempt(rt,dir,key,parent,fork,pick,ticket.limit-cost,index,mode)
      attempts.push(t);cost+=t.cost
      console.log('trial',m.i,job.seat,index,t.cost,t.reason??(t.accepted?'improved':'complete'))
      if(t.accepted)break
    }
    const end=result(job,attempts)
    const row={key,i:m.i,seat:job.seat,mode:job.mode,b:job.b,options:queue.length,menu:digest(queue),
      attempts,end,limit:ticket.limit,cost,confirmation:end.changed?end.y.actions:0}
    save(dir,'row',row,verify)
    console.log('seat',m.i,job.seat,job.mode,cost,end.changed,Math.round(scheduleStart-time),Math.round(performance.now()-scheduleStart))
    return row
  }finally{fork.close()}
}
function stats(rows){
  const s={seats:rows.length,possible:0,trials:0,complete:0,cut:0,partial:0,orders:0,confirmation:0,
    saved:0,improved:0,rounds:0,losses:0}
  for(const r of rows){
    s.possible+=+(r.options>0);s.orders+=r.cost;s.confirmation+=r.confirmation
    for(const t of r.attempts){
      s.trials++;s.complete+=+!!t.y;s.cut+=+(t.reason==='dominated');s.partial+=+(t.reason==='budget')
    }
    if(r.end.changed){
      if(!r.b.win)s.saved++
      else{s.improved++;s.rounds+=r.b.rounds-r.end.y.rounds;s.losses+=r.b.losses-r.end.y.losses}
    }
  }
  return s
}
export async function run(mode,n){
  const verify=['verify','replay'].includes(mode),p=get(input,'plan')
  eq(p.split,'search')
  assert.ok(['run','verify','replay','follow'].includes(mode)&&Number.isSafeInteger(n)&&n>0&&n<=p.limit&&n%size===0)
  const plan={revision,split:p.split,source:digest(p),limit:p.limit,size,
    rule:'Rebuild once per parent. Two lengths on wins. Three on losses, four after two flat blocks. Replay improved branches from opening before acceptance.'}
  const unlock=verify?()=>{}:lock(root)
  let mask,undo
  try{
    save(root,'plan',plan,verify)
    console.log(root)
    const M=native()
    undo=installKnownForts(M);mask=protectedView(M)
    let chain=digest(plan),prev=plan.source,history=[],dry=0
    const total=stats([]),stop=()=>!verify&&existsSync(join(root,'STOP'))
    for(let first=0;first<n;first+=size){
      if(stop())return
      while(!existsSync(join(input,'closed-'+(first+size-1)+'.json'))){
        if(mode!=='follow')throw Error('Waiting for SEARCH block '+first)
        if(stop())return
        await wait(30000)
      }
      const dir=join(root,'block-'+first),file='closed-'+(first+size-1),closed=existsSync(join(root,file+'.json'))
      const old=first?get(input,'closed-'+(first-1)).full:null
      const model={weights:fit(history),dry,learnedFirst:!!old&&old.qualityCached?.hit>old.fixedCached?.hit}
      const {jobs,lessons,proofs,prev:cursor}=gather(first,prev)
      const ticket={chain,first,model,prior:digest(history),proofs,jobs:jobs.map(({job,m})=>[m.i,job])}
      save(dir,'ticket',ticket,closed||verify)
      const rows=[],labels=[]
      for(const parent of jobs){
        if(stop())return
        if(!verify){
          const fs=statfsSync(root)
          assert.ok(fs.bavail*fs.bsize>5*1024**3,'Insufficient free disk')
        }
        const row=work({M,mask},dir,parent,model,digest(ticket),mode,stop)
        if(!row)return
        rows.push(row)
        labels.push(...training(parent.job,row.attempts,parent.m.players))
      }
      save(dir,'rows',rows,closed||verify);save(dir,'labels',labels,closed||verify)
      const delta=stats(rows)
      for(const k of Object.keys(total))total[k]+=delta[k]
      dry=delta.saved+delta.improved?0:dry+1
      history=history.concat(lessons,labels).slice(-4096)
      const receipt={first,chain,ticket:digest(ticket),rows:digest(rows),labels:digest(labels),
        upstream:digest(lessons),history:digest(history),delta,total,dry}
      save(root,file,receipt,closed||verify)
      chain=digest(receipt);prev=cursor
      console.log('closed',first,JSON.stringify(total))
    }
    if(n===p.limit)save(root,'summary',{chain,total},verify)
  }finally{mask?.close();undo?.();unlock()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_LOW)
  const mode=process.argv[2]?.slice(2)
  await run(mode,Number(process.argv[3]??(mode==='follow'?get(input,'plan').limit:6)))
}
