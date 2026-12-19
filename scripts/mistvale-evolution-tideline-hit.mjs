// Four paired trials for the unresolved no-kill stratum, on training seats only.
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import assert from 'node:assert/strict'
import {isMainThread,workerData} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,compress} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {table} from './mistvale-evolution-toll-archive.mjs'
import {native,check,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {observer} from './mistvale-evolution-cairn-public.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {get,path,verified} from './mistvale-evolution-cairn-arena.mjs'

import {home,game} from './mistvale-evolution-estuary-series.mjs'
import {improves} from './mistvale-evolution-estuary-learn.mjs'
import {diagnosis} from './mistvale-evolution-estuary-failures.mjs'
import {setup as previous} from './mistvale-evolution-estuary-rescue.mjs'
import {metrics} from './mistvale-evolution-delta-hard-observe.mjs'
import {strategy,methods} from './mistvale-evolution-tideline-hit-policy.mjs'

const url=new URL(import.meta.url),revision=version([...sources('mistvale-evolution-tideline-hit.mjs')])
const tag='tideline-hit/'+revision
const fault='1a93f970dac2837a2c1f871b1d332ffdba534d8035cef4e711299251ab65c7c4'
const audit='8a9a25be43c3dfbc2a07d918e1fedf92f117a5a0396da5b6d25f47e552d4686b'
const lowest=xs=>xs.length?Math.min(...xs.map(e=>e.left)):null
export function setup(){
  const old=previous(),a=join(old.dir,'audit',audit),f=join(old.dir,'failures',fault),p=get(f,'plan')
  const b=join(old.dir,'budget-8'),rows=get(b,'rows'),fs=get(f,'rows'),s=get(f,'summary'),stage=get(a,'plan')
  assert.deepEqual([digest(stage),stage.key,stage.rows,stage.max,get(a,'summary').pending],
    [audit,old.key,digest(rows),8,118])
  assert.deepEqual([digest(p),p.key,p.max,p.source,s.hash,s.id,fs.length],[fault,old.key,8,digest(rows),digest(fs),fault,118])
  const tasks=fs.filter(t=>['hit','no-hit'].includes(t.reason)).map(t=>{
    const r=rows.find(u=>u.i===t.i&&u.seat===t.seat),{map,seat,seen}=old.plan.tasks[r.idx]
    assert.deepEqual([r.best,r.paid.length,diagnosis(t.attempts),map.i,seat],[0,8,t.reason,t.i,t.seat])
    assert.ok(map.config.seed>0&&map.config.seed<0x80000000&&map.seats.includes(seat))
    const hashes=r.paid.map(x=>x.result.hash)
    assert.deepEqual([...new Set(hashes)],t.attempts.map(x=>x.hash))
    const prior=r.paid[0],{one,link}=verified(old.dir,old.key,map,seat,prior.arm)
    assert.equal(prior.link,link)
    return {map,seat,seen:[...new Set([...seen,...hashes])],reason:t.reason,combat:one.data.combat,
      prior:lowest(t.attempts.flatMap(x=>x.own))}
  })
  assert.deepEqual([tasks.length,new Set(tasks.map(t=>t.map.i+'/'+t.seat)).size,tasks.filter(t=>t.reason==='hit').length],[70,70,69])
  const plan={revision,source:old.key,engine:old.plan.engine,risk:old.plan.risk,split:'search',audit,fault,methods,tasks}
  const key=digest(plan),dir=join(home,'../tideline-hit',key)
  return {plan,key,dir,risk:old.risk}
}
if(!isMainThread&&workerData===tag){
  const M=native()
  installKnownForts(M)
  const mask=observer(M),{dir,key,plan,risk}=setup()
  batch(url,tag,null,({idx,max,verify,rerun})=>{
    const {map,seat,combat,seen,prior,reason}=plan.tasks[idx],{index,i,players}=map
    const known=new Set(seen),paid=[]
    let first=0,best
    for(let n=1;n<=max;n++){
      const q=methods[n-1],arm=q.name,file=path(dir,map,seat,arm)
      const start=()=>game(M,mask,map,seat,(P,ctx,base,record)=>strategy(P,ctx,base,record,risk,q))
      const fresh=!existsSync(file)
      if(fresh){
        assert.ok(!verify)
        const one=start(),receipt=check(M,map,one,seat),request=digest([key,i,map.terrain,seat,arm])
        compress(file,{request,one,receipt,link:digest([request,one,receipt])})
      }
      const {one,receipt,link}=verified(dir,key,map,seat,arm)
      if(!fresh)assert.deepEqual(check(M,map,one,seat),receipt)
      const d=one.data,result=terminal(d,seat)
      assert.deepEqual([d.repairs,d.combat],[[],combat])
      const report=metrics(M,map,d,seat,arm)
      assert.deepEqual([report.hash,report.won],[result.hash,result.win])
      if(result.win||rerun)assert.equal(digest(one),digest(start()))
      const attacks=d.trace.filter(([k,,a])=>k===seat&&a.kind==='attack').length
      const horns=d.trace.filter(([side,,a])=>side===seat&&a.kind==='use'&&a.item==='skyhorn').length
      const focus=report.own.filter((e,j,xs)=>xs.slice(0,j).some(z=>z.round===e.round&&z.target===e.target))
      const item={arm,n,q,horns,focus:focus.length,lowest:lowest(report.own),report,commands:receipt.n,attacks,out:d.result.outAt[seat]??result.rounds,result,link,duplicate:known.has(result.hash)}
      known.add(result.hash);paid.push(item)
      if(result.win){
        first||=n
        if(!best||improves(best.result,result))best=item
      }
    }
    return {i,index,seat,players,idx,prior,reason,first,best:best?.n??0,paid}
  })
}

export async function search(verify=false,rerun=false){
  const max=methods.length,{plan,key,dir}=setup(),out=join(dir,'budget-'+max)
  const closed=verify||rerun||existsSync(join(out,'summary.json')),release=closed?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,closed)
    const jobs=plan.tasks.map((t,idx)=>({idx,max,verify:closed,rerun}))
    console.log(JSON.stringify({key,max,n:jobs.length}))
    const rows=await batch(url,tag,jobs,null,2)
    const attempts=rows.flatMap(t=>t.paid),pending=rows.filter(t=>!t.best).map(({i,index,seat,players})=>({index,i,seat,players}))

    const csv=[['batch','map','seat','players','n','arm','old_hp','new_hp','hit','kills','focus','horns','won','rounds','losses','duplicate','best','file','hash']]
    for(const t of rows)for(const a of t.paid){
      csv.push([t.index,t.i,t.seat,t.players,a.n,a.arm,t.prior??'',a.lowest??'',a.report.hit??'',a.report.kills,a.focus,a.horns,
        +a.result.win,a.result.rounds,a.result.losses,+a.duplicate,+(t.best===a.n),[t.i,t.seat,a.arm].join('-')+'.json.gz',a.result.hash])
    }
    const count=(ts,f)=>ts.filter(f).length
    const status={key,max,hash:digest(rows),attempts:attempts.length,unique:count(attempts,t=>!t.duplicate),
      wins:count(attempts,t=>t.result.win),restored:rows.length-pending.length,pending:pending.length,
      commands:attempts.reduce((z,a)=>z+a.commands,0),improved:count(rows,r=>r.paid.some(a=>(a.lowest??Infinity)<(r.prior??Infinity))),
      newKills:count(rows,r=>r.paid.some(a=>a.report.kills)),byArm:Object.fromEntries(methods.map(({name})=>{
        const list=attempts.filter(a=>a.arm===name)
        return [name,{n:list.length,novel:count(list,a=>!a.duplicate),hit:count(list,a=>a.report.hit),kills:count(list,a=>a.report.kills),
          focus:count(list,a=>a.focus),horn:count(list,a=>a.horns),wins:count(list,a=>a.result.win)}]
      })),
      first:Array.from({length:max},(_,i)=>count(rows,t=>t.first===i+1))}
    write(out,'rows',rows,closed);write(out,'pending',pending,closed)
    status.csv=table(out,'attempts',csv,closed)
    status.best=table(out,'best',csv.filter((row,j)=>j===0||row[16]),closed)
    write(out,'summary',status,closed);console.log(JSON.stringify(status))
  }finally{release()}
}
if(import.meta.main&&isMainThread)await search(process.argv.includes('--verify'),process.argv.includes('--rerun'))
