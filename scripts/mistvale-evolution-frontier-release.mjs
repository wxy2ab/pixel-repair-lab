// Search the release turn of a formation, retaining the exact opening of
// the selected branch and changing no other setting. Only the outer search
// sees completed outcomes. The normal controller gets the duration alone.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {workerData,isMainThread} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,root,packed,compress} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {load} from './mistvale-evolution-bastion-garrison.mjs'
import {run as cohort,finish,inspect} from './mistvale-evolution-frontier-games.mjs'

export const previous='ccce602da66d103c8bea1f6b6dc6311e11a9fbce756385d133f4a790f6ae7efe'
const url=new URL(import.meta.url),revision=version([url.href,'mistvale-evolution-frontier-games.mjs',
  'mistvale-evolution-frontier-policy.mjs','mistvale-evolution-rendezvous-play.mjs'])
const tag='frontier-release/'+revision
export function compare(a,b){
  const x=a.actual,y=b.actual
  if(x.result.win!==y.result.win)return x.result.win?-1:1
  return x.result.win?x.result.rounds-y.result.rounds||x.result.losses-y.result.losses:
    x.rank-y.rank||y.survived-x.survived||x.result.losses-y.result.losses
}
function label(t,span){return t.family+'-'+span}
// A shortened plan must actually remove an intervention. An extension
// must reach at least one more active turn. Revisit a winning line too.
export function propose(history){
  const used=new Set(history.map(t=>label(t,t.spec.span)))
  for(const t of history.toSorted(compare)){
    if(t.start===null)continue
    for(const delta of [1,-1,2,-2,3,-3,4,-4]){
      const span=t.spec.span+delta
      if(span<1||span>10||used.has(label(t,span)))continue
      const through=Math.min(t.stop,t.start+span-1)
      if(delta<0&&!t.log.some(x=>x.round>through))continue
      if(delta>0&&t.actual.survived<=through)continue
      return {id:t.id,arm:label(t,span),family:t.family,parent:t.link,through,spec:{...t.spec,span}}
    }
  }
  return null
}
export function prefix(data,through){
  return digest(data.trace.filter(([,r])=>r<=through))
}
if(workerData?.startsWith?.(tag)){
  const M=runtime(),repeat=workerData.endsWith('/repeat')
  installKnownForts(M)
  if(!repeat)installRankCache(M)
  await batch(url,workerData,null,t=>{
    const {data,log}=finish(M,t),link=digest([t.key,data,log])
    if(repeat)assert.equal(link,packed(t.file).link)
    else{assert.ok(!existsSync(t.file));compress(t.file,{link,data,log})}
    return link
  })
}

export async function run({until=2,threads=2,verify=false,repeat=false}={}){
  assert.ok(Number.isInteger(until)&&until>=1&&until<=8)
  assert.ok([1,2,3,4].includes(threads))
  if(repeat)assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const source=await cohort({verify:true}),prior=load(previous)
  assert.equal(source.parent,prior.receipts.frontier.parent)
  const files=new Map(source.all.map((t,i)=>[source.rows[i].link,t.file]))
  const groups=Map.groupBy(source.rows.map(t=>({...t,family:t.arm})),t=>t.id)
  const records=source.db.records.filter(t=>prior.remaining.includes(t.id)&&
    groups.get(t.id).some(r=>r.actual.rank===2&&r.start!==null))
  const plan={revision,previous,source:source.parent,ids:records.map(t=>t.id)}
  const key=digest(plan),dir=join(root,'training/mistvale/evolution/frontier-release',key)
  const sealed=verify||repeat||existsSync(join(dir,'summary-'+until+'.json'))
  const release=sealed?()=>{}:lock(dir)
  const rows=[],all=[],steps=[]
  try{
    write(dir,'plan',plan,existsSync(join(dir,'plan.json'))||sealed)
    for(let step=1;step<=until;step++){
      const tasks=[]
      for(const job of records){
        const task=propose(groups.get(job.id))
        if(!task)continue
        task.step=step
        task.opening=prefix(packed(files.get(task.parent)).data,task.through)
        const file=join(dir,task.arm,job.id+'.json.gz')
        tasks.push({job,task,key:digest([key,task]),file})
      }
      const frozen=sealed||existsSync(join(dir,'step-'+step+'.json'))
      const todo=tasks.filter(t=>{
        if(frozen)assert.ok(existsSync(t.file))
        return !existsSync(t.file)||repeat&&inspect(t).actual.result.win
      })
      console.log(JSON.stringify({dir,step,todo:todo.length}))
      if(todo.length)await batch(url,tag+(repeat?'/repeat':'/run'),todo,null,threads)
      const fresh=tasks.map(t=>{
        const meta=inspect(t),data=packed(t.file).data
        assert.equal(prefix(data,meta.through),meta.opening)
        const group=groups.get(meta.id),best=group.toSorted(compare)[0]
        const unique=!group.some(a=>a.actual.result.hash===meta.actual.result.hash)
        const better=compare(meta,best)<0
        const row={...meta,unique,better,incumbent:best.link}
        files.set(row.link,t.file)
        group.push(row)
        return row
      })
      write(dir,'step-'+step,fresh,frozen)
      steps.push({n:fresh.length,unique:fresh.filter(t=>t.unique).length,better:fresh.filter(t=>t.better).length,
        won:fresh.filter(t=>t.actual.result.win).map(t=>t.id)})
      all.push(...tasks)
      rows.push(...fresh)
      console.log(JSON.stringify(steps.at(-1)))
    }
    const summary={key,hash:digest(rows),steps}
    write(dir,'summary-'+until,summary,sealed)
    const parent=digest(summary)
    if(repeat)write(dir,'verified-'+until,{parent,wins:rows.filter(t=>t.actual.result.win).map(t=>t.link)},
      existsSync(join(dir,'verified-'+until+'.json')))
    return {db:{dir,plan,key},all,rows,parent,summary}
  }finally{release()}
}
if(import.meta.main&&isMainThread){
  const {values:v}=parseArgs({options:{until:{type:'string'},threads:{type:'string'},verify:{type:'boolean'},repeat:{type:'boolean'}}})
  await run({...v,until:Number(v.until??2),threads:Number(v.threads??2)})
}
