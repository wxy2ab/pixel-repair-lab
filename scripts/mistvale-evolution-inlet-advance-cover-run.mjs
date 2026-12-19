// Evaluate both successful and failed starting games. Seal each policy
// and retry ranking model before that block's paired interventions.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {opponent} from './mistvale-evolution-tideline-base.mjs'
import {game} from './mistvale-evolution-estuary-series.mjs'
import {queue} from './mistvale-evolution-inlet-advance-bank.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {root as previous} from './mistvale-evolution-inlet-advance-flow.mjs'
import {summary as original} from './mistvale-evolution-inlet-advance-roll.mjs'
import {arms as waves} from './mistvale-evolution-inlet-advance-learn.mjs'
import {rollout} from './mistvale-evolution-inlet-advance-pilot.mjs'
import {arms,fixed,policy,search,train,actor,report as summary} from './mistvale-evolution-inlet-advance-cover.mjs'
const revision=version([...sources('mistvale-evolution-inlet-advance-cover-run.mjs')])
export const root=join(home,'advance-cover',revision)
const exists=(d,k)=>existsSync(join(d,k+'.json')),eq=assert.deepEqual
function history(maps,bank){
  const p=get(previous,'plan'),seal=get(previous,'summary')
  eq([p.split,p.opponent,p.engine,p.bank,seal.plan],['search',opponent,environment(),bank,digest(p)])
  let chain=seal.plan
  const data=new Map()
  for(let b=1;b<=6;b++){
    const d=join(previous,'block-'+b),ticket=get(d,'plan'),key=digest(ticket)
    const scheduled=maps.slice(8*b-8,8*b).map((m,slot)=>({...m,slot}))
    eq([ticket.b,ticket.chain,ticket.scheduled],[b,chain,scheduled])
    for(const m of scheduled){
      const folder=join(d,String(m.i)),row=get(folder,'rows'),j=8*b-7+m.slot
      const page=get(previous,'map-'+j)
      eq(page,{chain,key,j,i:m.i,rows:digest(row),stats:original(row.rows)})
      chain=digest(page)
      data.set(m.i,{...row,folder,key})
    }
    const close=get(previous,'closed-'+b)
    eq([close.chain,close.key],[chain,key]);chain=digest(close)
  }
  eq([chain,data.size],[seal.chain,48])
  return {key:digest(seal),data}
}
function match(M,mask,m,folder,key,source,model,verify){
  const input=source.data.get(m.i),ref=verified(input.folder,input.key,m,null,'base')
  const rows=[]
  for(const seat of m.seats){
    const dir=join(folder,'seat-'+seat),t=input.rows[seat]
    const {x,offset}=input.points.points.find(a=>a.seat===seat&&a.round===4)
    const base=t.base,prior=t.control.y
    const before=[base,prior,...waves.flatMap(k=>t[k]?[t[k].y]:[])]
    const picks={live:policy(model,x),order:search(model,x,base)}
    const row={i:m.i,seat,x,base,prior,before,picks}
    save(dir,'choices',{key,origin:ref.link,...row},verify)
    for(const arm of new Set([...picks.order,...arms])){
      const r=rollout(M,mask,m,seat,arm,dir,key,actor(model,arm),ref,null,verify)
      const {one}=verified(dir,key,m,seat,arm)
      const marks=one.observations.filter(e=>e.value.stage==='cover')
      eq(marks.map(e=>[e.offset,e.value.arm,e.value.x]),[[offset,arm,x]])
      eq(one.data.trace.slice(0,offset),ref.one.data.trace.slice(0,offset))
      if(r.diff)assert.ok(r.diff.now[1]>=5+x.large+(arm.endsWith('late')?2:0))
      row[arm]=r
    }
    if(picks.live!=='base'||m.slot===0){
      const y=game(M,mask,m,seat,actor(model))
      eq([y.data.repairs,y.data.hash],[[],(row[picks.live]?.y??base).hash])
    }
    rows.push(row)
  }
  return {rows}
}
export function run(limit,mode){
  assert.ok(Number.isSafeInteger(limit)&&limit>=1&&limit<=48)
  assert.ok(['--verify','--run'].includes(mode))
  const verify=mode==='--verify',release=verify?()=>{}:lock(root)
  let undo,mask
  try{
    const {duels:maps,key:bank}=queue(),source=history(maps,bank)
    const spec={revision,split:'search',source:source.key,bank,arms,fixed,
      engine:environment(),opponent,block:8,n:48,seats:96}
    console.log(root)
    save(root,'plan',spec,verify)
    const M=native()
    undo=installKnownForts(M);mask=protectedView(M)
    let chain=digest(spec)
    const blocks=[],all=[]
    for(let start=0;start<limit;start+=spec.block){
      const b=1+start/spec.block,dir=join(root,'block-'+b)
      const models=train(all,blocks)
      const scheduled=maps.slice(start,start+spec.block).map((m,slot)=>({...m,slot}))
      const ticket={b,chain,scheduled,models:digest(models)},key=digest(ticket)
      const frozen=verify||exists(dir,'plan')
      save(dir,'models',models,frozen);save(dir,'plan',ticket,frozen)
      if(!frozen)console.log(JSON.stringify({b,key,seen:models.past.length,hold:models.pause,reset:models.reset}))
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
      const next=train(all,blocks)
      save(root,'next',next,verify)
      save(root,'summary',{plan:digest(spec),chain,blocks,totals:summary(all),next:digest(next)},verify)
    }
  }finally{mask?.close();undo?.();release()}
}
if(import.meta.main)run(Number(process.argv[2]),process.argv[3])
