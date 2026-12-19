// Same attack, six independently replayed answers to a long-range raid.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {isMainThread,workerData} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {table} from './mistvale-evolution-toll-archive.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {observer} from './mistvale-evolution-cairn-public.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {get,verified} from './mistvale-evolution-cairn-arena.mjs'
import {game} from './mistvale-evolution-estuary-series.mjs'
import {home,opponent,runOne} from './mistvale-evolution-tideline-base.mjs'
import {metrics} from './mistvale-evolution-delta-hard-observe.mjs'
import {improves} from './mistvale-evolution-estuary-learn.mjs'
import {original,read,root as parent,id} from './mistvale-evolution-inlet-retry.mjs'
import {drive as brief,source} from './mistvale-evolution-inlet-retry-brief.mjs'
import {drive as school,previous as five} from './mistvale-evolution-inlet-retry-school.mjs'
import {drive as town,previous as six} from './mistvale-evolution-inlet-retry-town.mjs'
import {block,modes} from './mistvale-evolution-inlet-block-policy.mjs'

export const last='8e441ac0b085cb41d816bc1a802f9fe9c182cfec1f6b61c5c84af10105b4561d'
export const prior='dfb39e0665ea2071a7e70323f525ad8f9cbcb73e489b3979a2c2a7c9f46f7dfa'
export const root=join(home,'../inlet-block')
const drivers=new Map([...source,[five,brief],[six,school],[last,town]])
const url=new URL(import.meta.url),revision=version([...sources('mistvale-evolution-inlet-block.mjs')])
const tag='inlet-block/'+revision
const count=(g,f)=>g.filter(f).length
export function choose(paid){
  const score=a=>{
    const r=a.report
    const vulnerable=Math.min(80,...r.own.filter(e=>!e.removed).map(e=>e.left))
    return 1000*r.kills+80-vulnerable+Math.min(16,r.alive)-a.result.losses
  }
  return paid.filter(t=>!t.duplicate&&t.report.early&&t.report.hit).sort((a,b)=>score(b)-score(a))[0]
}
export function split(d,seat,r){
  const own=d.trace.map(([k,round,a],offset)=>({k,round,a,offset})).filter(t=>t.k===seat&&t.offset<r.incoming[0].offset)
  const at=Math.max(1,own.at(-1).round-1)
  const intended=own.find(t=>t.round>=at)
  const finished=r.own.filter(e=>e.removed&&e.offset<r.incoming[0].offset).at(-1)
  const attack=finished??r.own.find(e=>e.offset<r.incoming[0].offset)
  const n=attack&&attack.offset>=intended.offset?attack.offset+1:intended.offset
  const shots=n===intended.offset?0:r.own.filter(e=>e.offset<n).length
  return {at,shots,n,prefix:digest(d.trace.slice(0,n))}
}
export function setup(){
  const dir0=join(parent,'index',prior),proof=get(dir0,'plan'),summary=get(dir0,'summary')
  const {tasks:panels,risk}=original(),{rows,s}=read(last)
  assert.deepEqual([digest(proof),proof.last,summary.rows],[prior,last,s.hash])
  const tasks=[]
  for(const [j,t] of rows.entries()){
    if(t.best)continue
    const {map,seat,combat,seen}=panels[j]
    const a=choose(t.paid)
    assert.ok(a&&drivers.has(a.key))
    const {one,link}=verified(join(parent,a.key),a.key,map,seat,a.arm)
    assert.deepEqual([link,one.data.combat,terminal(one.data,seat),one.data.repairs],[a.link,combat,a.result,[]])
    const pivot=split(one.data,seat,a.report)
    tasks.push({map,seat,combat,old:a,seen:[...new Set([...seen,...t.paid.map(x=>x.result.hash)])],pivot})
  }
  assert.deepEqual(tasks.map(t=>t.map.i+'/'+t.seat),summary.pending)
  assert.equal(tasks.length*modes.length,90)
  const plan={prior,last,source:s.hash,engine:environment(),revision,risk,opponent,split:'search',modes,tasks}
  const key=digest(plan),dir=join(root,key)
  return {plan,dir,key}
}
if(!isMainThread&&workerData===tag){
  const M=native()
  installKnownForts(M)
  const mask=observer(M)
  let plan,risk
  await batch(url,tag,null,({idx,dir,key,verify})=>{
    if(!plan){
      plan=get(dir,'plan')
      const src=join(home,'../cairn/fit',plan.risk)
      risk=get(src,'model')
      assert.deepEqual([digest(plan),plan.revision,digest(risk),plan.opponent],[key,revision,get(src,'summary').model,opponent])
    }
    const {map,seat,combat,old,seen,pivot}=plan.tasks[idx],{index,i,players}=map
    const known=new Set(seen),paid=[]
    const ancestor=verified(join(parent,old.key),old.key,map,seat,old.arm).one.data
    for(const mode of modes){
      const q={mode,at:pivot.at,shots:pivot.shots},arm='guard-'+mode
      const driver=(P,ctx,base,record)=>{
        const initial=drivers.get(old.key)(P,ctx,base,record,risk,old.q)
        return block(P,ctx,initial,q)
      }
      const {one,receipt,link}=runOne(M,mask,map,seat,arm,dir,key,driver,verify,false)
      const d=one.data,report=metrics(M,map,d,seat,arm),result=terminal(d,seat)
      assert.deepEqual([d.combat,d.repairs,receipt.n,receipt.hash,report.hash],[combat,[],d.trace.length,d.hash,result.hash])
      assert.deepEqual(d.trace.slice(0,pivot.n),ancestor.trace.slice(0,pivot.n))
      const interventions=one.orders[seat].filter(t=>t.stage==='command/block')
      for(const {offset,round,action} of interventions){
        assert.ok(offset>=pivot.n)
        assert.deepEqual(d.trace[offset],[seat,round,action])
      }
      if(result.win){
        assert.equal(digest(game(M,mask,map,seat,driver)),digest(one))
        console.log('won',i,seat,mode,result.rounds)
      }
      paid.push({key,index,i,players,seat,arm,q,link,prior:old.link,report,result,prefix:pivot.prefix,cut:pivot.n,
        duplicate:known.has(result.hash),changed:result.hash!==old.result.hash,interventions,
        file:key+'/games/'+[i,seat,arm].join('-')+'.json.gz'})
      known.add(result.hash)
    }
    let best=null
    for(const a of paid)if(a.result.win&&(!best||improves(best.result,a.result)))best=a
    return {index,i,players,seat,fog:map.config.fog,old,pivot,paid,best}
  })
}
export function summarize(rows){
  const g=rows.flatMap(t=>t.paid.map(a=>({...a,control:t.old.report})))
  return {n:g.length,unique:count(g,t=>!t.duplicate),wins:count(g,t=>t.result.win),ordered:count(g,t=>t.interventions.length),
    changed:count(g,t=>t.changed),timeout:count(g,t=>t.result.timeout),kills:count(g,t=>t.report.kills),
    later:count(g,t=>t.report.alive>t.control.alive),sooner:count(g,t=>t.report.alive<t.control.alive),
    survived:count(g,t=>t.result.win||t.report.alive>t.control.early),moreKills:count(g,t=>t.report.kills>t.control.kills),
    commands:g.reduce((n,t)=>n+t.result.actions,0)}
}
if(import.meta.main&&isMainThread){
  const {dir,key,plan}=setup()
  const closed=process.argv.includes('--verify')||existsSync(join(dir,'summary.json')),release=closed?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,closed)
    console.log({key,n:plan.tasks.length,pid:process.pid})
    const rows=await batch(url,tag,plan.tasks.map((_,idx)=>({idx,dir,key,verify:closed})),null,3)
    const pending=rows.filter(t=>!t.best),winners=rows.filter(t=>t.best)
    const csv=[['batch','map','seat','players','pivot','prefix','mode','orders','unique','oldAlive','newAlive','oldKills','newKills','won','link','file']]
    for(const t of rows)for(const a of t.paid)csv.push([t.index,t.i,t.seat,t.players,t.pivot.at,t.pivot.n,a.q.mode,a.interventions.length,+!a.duplicate,t.old.report.alive,a.report.alive,t.old.report.kills,a.report.kills,+a.result.win,a.link,a.file])
    const summary={key,last,prior,hash:digest(rows),...summarize(rows),pending:pending.map(id),added:winners.map(id),
      solved:winners.length,repairs:0,csv:table(dir,'trials',csv,closed),
      byPlan:Object.fromEntries(modes.map(mode=>[mode,summarize(rows.map(t=>({...t,paid:t.paid.filter(a=>a.q.mode===mode)})))]))}
    for(const [k,v] of Object.entries({rows,pending,winners,summary}))write(dir,k,v,closed)
    console.log(JSON.stringify(summary))
  }finally{release()}
}
