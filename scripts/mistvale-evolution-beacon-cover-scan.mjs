import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {batch} from './mistvale-parallel.mjs'
import {root,version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {input} from './mistvale-evolution-council-games.mjs'
import {setup,original} from './mistvale-evolution-compass-games.mjs'
import {files} from './mistvale-evolution-beacon-data.mjs'
import {dir as forecast} from './mistvale-evolution-beacon-reply.mjs'
import {inspect} from './mistvale-evolution-beacon-cover-policy.mjs'
const url=new URL(import.meta.url)
const revision=version([url.href,'mistvale-v138-ffa.mjs',...[...files,'beacon-reply',
  'beacon-prune','beacon-cover-policy'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='beacon-cover/'+revision
export const home=join(root,'training/mistvale/evolution/beacon-cover')
export function sources(){
  const indices=[10,11,13],summary=read(join(forecast,'summary.json')),panels=indices.map(setup)
  const raw=indices.flatMap(i=>read(join(forecast,String(i),'rows.json')))
  assert.equal(digest(raw),summary.hash)
  const plan={indices,revision,reference:digest(summary),sources:panels.map(t=>t.key),k:5,limit:1}
  const key=digest(plan),dir=join(home,'scan',key)
  const tasks=panels.flatMap(p=>p.tasks).map((t,j)=>{
    const {i,index,seat,terrain,link,decision}=raw[j],id=[index,i,seat].join('-')
    assert.deepEqual([index,i,seat,terrain,link],[t.r.index,t.r.i,t.r.seat,t.r.terrain,t.r.link])
    const point=decision?{offset:decision.offset,pairs:decision.pairs,round:decision.round}:null
    return {task:t,point,id,file:join(dir,'samples',id+'.json')}
  })
  assert.equal(tasks.length,324)
  assert.equal(new Set(tasks.map(t=>t.id)).size,324)
  return {key,dir,plan,tasks,raw}
}
export function scan(M,src,t){
  const {proof}=src,{point,task}=t,{seat,config}=proof.row
  const data=original(task,src),g=open(config)
  try{
    const {offset,round,pairs}=point
    assert.deepEqual(data.trace[offset],[seat,round,{kind:'end'}])
    assert.equal(g.s.rng=g.s.rng>>>0,data.combat)
    const list=[]
    for(let i=0;i<offset;i++){
      const [k,r,a]=data.trace[i]
      assert.equal(g.side,k)
      assert.equal(g.s.round,r)
      if(k===seat&&r===round)list.push(a)
      g.act(a)
    }
    assert.equal(g.side,seat)
    const view=g.view()
    view.config.seed=0
    assert.equal(view.seat,seat)
    return {round,offset,...inspect(M,view,pairs,list)}
  }finally{g.dispose()}
}
if(workerData===tag){
  const M=runtime(),get=input()
  installKnownForts(M)
  await batch(url,tag,null,t=>{
    const result=scan(M,get(t.task.t),t)
    write(join(t.file,'..'),t.id,result,t.verify)
    return result.reason
  })
}
export function stats(rows){
  const cases=rows.filter(t=>t.decision),n=f=>cases.filter(t=>f(t.decision)).length
  const sum=f=>cases.reduce((v,t)=>v+f(t.decision),0)
  return {n:rows.length,windows:cases.length,
    reasons:Object.fromEntries([...Map.groupBy(cases,t=>t.decision.reason)].map(([k,v])=>[k,v.length])),
    front:sum(t=>t.counts.front),spent:sum(t=>t.counts.acted),empty:sum(t=>t.counts.empty),
    free:sum(t=>t.counts.ready),physical:n(t=>t.counts.physical),open:n(t=>t.counts.open),
    ownFired:n(t=>t.counts.attacked),intervene:n(t=>t.offer),fired:n(t=>t.offer?.shot),
    moved:n(t=>t.offer?.advanced),screen:n(t=>t.offer?.type==='screen')}
}
export async function run({threads=2,verify=false,replay=false}={}){
  assert.ok([1,2].includes(threads))
  const db=sources(),{key,dir,plan,tasks}=db
  const locked=verify||replay||existsSync(join(dir,'summary.json'))
  write(dir,'plan',plan,locked)
  const pending=tasks.filter(t=>t.point&&(replay||!existsSync(t.file)))
  if(locked&&!replay)assert.equal(pending.length,0)
  if(pending.length){
    console.log(JSON.stringify({dir,pending:pending.length}))
    await batch(url,tag,pending.map(t=>({...t,verify:locked})),null,threads)
  }
  const rows=tasks.map(t=>{
    const {i,index,seat,players,terrain,link}=t.task.r
    return {id:t.id,index,i,seat,players,terrain,link,decision:t.point?read(t.file):null}
  })
  const summary={key,hash:digest(rows),all:stats(rows),batches:plan.indices.map(k=>stats(rows.filter(t=>t.index===k)))}
  write(dir,'rows',rows,locked)
  write(dir,'summary',summary,locked)
  console.log(JSON.stringify(summary))
  return {db,rows,summary}
}
if(import.meta.main&&isMainThread){
  const {values:v}=parseArgs({options:{threads:{type:'string'},verify:{type:'boolean'},replay:{type:'boolean'}}})
  await run({...v,threads:Number(v.threads??2)})
}
