// Run fresh games only when a public guard decision would actually change.
// For the rest, the two policies issue the same orders by construction.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {workerData,isMainThread} from 'node:worker_threads'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version,root,packed,compress} from './mistvale-evolution-jobs.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {batch} from './mistvale-parallel.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {match} from './mistvale-evolution-rendezvous-play.mjs'
import {file} from './mistvale-evolution-lineup-games.mjs'
import {lineup} from './mistvale-evolution-lineup-policy.mjs'
import {portfolio} from './mistvale-evolution-lineup-portfolio.mjs'
import {loadModel} from './mistvale-evolution-joint-games.mjs'
import {escort} from './mistvale-evolution-escort.mjs'
import {source,verify} from './mistvale-evolution-escort-games.mjs'
import {aggregate,replay,planned} from './mistvale-evolution-escort-audit.mjs'
import {chooseFacing,facing} from './mistvale-evolution-escort-facing.mjs'

const url=new URL(import.meta.url)
const revision=version([url.href,...['escort-facing','escort-games','escort','escort-audit','contact-field',
  'joint-policy','joint-orders','rendezvous-play'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='escort-facing/'+revision+'/'
const audit='0fb8b5af43294001da0f2b71c1ff5274cf402a6eb15cc6d502f4434c4ab3ed5a'
function first(M,record,data){
  const pairs=planned(data.events).filter(t=>t.mode==='hold'&&t.moved!==null)
  if(!pairs.length)return null
  const {seat,config}=record.job.proof.row,g=open(config),seen=new Set()
  try{
    g.s.rng>>>=0
    const view=()=>{const v=g.view();v.config.seed=0;return v}
    for(const [offset,[k,r,a]] of data.trace.entries()){
      assert.equal(k,g.side)
      if(!seen.has(k)){M.wildUnits(view());seen.add(k)}
      const p=pairs.find(t=>t.offset===offset)
      if(p){
        assert.equal(k,seat)
        const q=chooseFacing(M,view(),p.rear,a)
        if(q)return {offset,round:r,redirect:{...q,original:a}}
        if(p===pairs.at(-1))break
      }
      g.act(a)
    }
    return null
  }finally{g.dispose()}
}
if(workerData?.startsWith?.(tag)){
  const repeat=workerData.endsWith('/repeat'),M=runtime(),{model}=loadModel()
  installKnownForts(M)
  if(!repeat)installRankCache(M)
  await batch(url,workerData,null,({job,opening,key,path})=>{
    const data=match(M,job.proof,ctx=>facing(M,ctx,c=>{
      const initial=opening.mode==='wing'?lineup(M,c,()=>opening.policy):portfolio(M,c,opening.model)
      return escort(M,c,model,initial)
    }))
    const link=digest([key,data])
    if(repeat)assert.equal(link,packed(path).link)
    else{assert.ok(!existsSync(path));compress(path,{link,data})}
    return link
  })
}
export async function run({threads=2,verify:locked=false,repeat=false}={}){
  assert.ok(Number.isSafeInteger(threads)&&threads>0&&threads<=4)
  if(repeat)assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const db=source(),M=runtime()
  installKnownForts(M)
  const load=q=>read(join(root,'training/mistvale/evolution/escort-audit',audit,q+'.json'))
  const old=load('rows'),base=load('summary')
  assert.equal(base.key,audit)
  assert.equal(digest(load('plan')),audit)
  assert.equal(digest(old),base.hash)
  assert.equal(db.key,load('plan').source)
  const origin=db.plan.tasks.map((t,j)=>{
    const {link,data}=packed(file(db.dir,t))
    assert.equal(link,digest([digest([db.key,t]),data]))
    assert.deepEqual(old[j].evidence,{...verify(db.records[j],data),link})
    return data
  })
  const edits=origin.map((data,j)=>first(M,db.records[j],data))
  const plan={revision,source:db.key,audit,hash:base.hash,edits}
  const key=digest(plan),dir=join(root,'training/mistvale/evolution/escort-facing',key)
  const sealed=locked||repeat||existsSync(join(dir,'summary.json'))
  const release=sealed?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,sealed)
    const jobs=edits.flatMap((q,j)=>q?[{j,key:digest([key,j]),path:file(dir,db.plan.tasks[j])}]:[])
    const queue=jobs.filter(t=>{
      if(sealed)assert.ok(existsSync(t.path))
      return !existsSync(t.path)||repeat
    }).map(t=>({...t,job:db.records[t.j].job,opening:db.records[t.j].opening}))
    console.log(JSON.stringify({dir,changed:jobs.length,todo:queue.length,repeat}))
    if(queue.length)await batch(url,tag+key+(repeat?'/repeat':'/run'),queue,null,threads)
    const rows=old.map(({evidence,trial:control})=>({evidence,control,trial:control}))
    const changed=[]
    for(const t of jobs){
      const {j}=t,record=db.records[j]
      const {link,data}=packed(t.path)
      assert.equal(link,digest([t.key,data]))
      const moves=data.events.filter(e=>e.redirect)
      assert.equal(moves.length,1)
      const {offset,round,redirect}=moves[0]
      assert.deepEqual({offset,round,redirect},edits[j])
      assert.deepEqual(data.trace.slice(0,offset),origin[j].trace.slice(0,offset))
      assert.deepEqual(origin[j].trace[offset][2],redirect.original)
      assert.deepEqual(data.trace[offset][2],redirect.action)
      const evidence={...verify(record,data),link}
      assert.equal(evidence.start,rows[j].evidence.start)
      rows[j].trial=replay(M,record.job,data,evidence.start)
      changed.push({j,evidence,prior:rows[j].evidence.actual,edit:edits[j]})
    }
    const stats=aggregate(rows)
    assert.deepEqual(stats.all.control,base.totals.all.trial)
    const summary={key,stats,changed:digest(changed),hash:digest(rows),n:changed.length,
      better:changed.filter(t=>t.evidence.actual.rank<t.prior.rank).length,
      worse:changed.filter(t=>t.evidence.actual.rank>t.prior.rank).length,
      wins:changed.filter(t=>t.evidence.actual.result.win).map(t=>t.evidence.id)}
    for(const [k,v] of Object.entries({rows,changed,summary}))write(dir,k,v,sealed)
    console.log(JSON.stringify({...summary,stats:[stats.all.control,stats.all.trial].map(t=>
      [t.guards,t.visible,t.shots,t.screened,t.atRear,t.byPairedGuard])}))
    return {summary,dir}
  }finally{release()}
}
if(import.meta.main&&isMainThread){
  const {values:v}=parseArgs({options:{verify:{type:'boolean'},repeat:{type:'boolean'},threads:{type:'string'}}})
  await run({...v,threads:Number(v.threads??2)})
}
