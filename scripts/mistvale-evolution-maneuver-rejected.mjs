// Audit pruning at fixed settings. Recompute the selected tree prefix and
// every omitted leaf, then let the same controllers finish from there.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {workerData,isMainThread} from 'node:worker_threads'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {simulator} from './mistvale-evolution-joint-sim.mjs'
import {staged,local} from './mistvale-evolution-maneuver-stage.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {home,inspect,step} from './mistvale-evolution-maneuver-games.mjs'
import {setup as trees,inspect as verifyTree} from './mistvale-evolution-maneuver-search.mjs'
const url=new URL(import.meta.url)
const revision=version([url.href,'mistvale-evolution-maneuver-search.mjs','mistvale-evolution-maneuver-games.mjs'])
const tag='maneuver-rejected/'+revision
export function setup(){
  const base=trees(),summary=read(join(base.dir,'summary.json'))
  const reports=base.tasks.map(verifyTree)
  assert.equal(digest(reports.flatMap(t=>t.rows)),summary.hash)
  const plan={revision,source:base.key,summary,trees:reports.map(t=>t.link)}
  const key=digest(plan),dir=join(home,'maneuver-rejected',key)
  const tasks=base.tasks.map(({job,file})=>{
    const {graph:g}=packed(file)
    const omit=new Set(g.chosen.map(i=>g.nodes[i]?.hash))
    const items=[]
    for(const i of g.leaves){
      if(omit.has(g.nodes[i]?.hash))continue
      omit.add(g.nodes[i].hash)
      const arm='leaf-'+i,path=[]
      for(let j=i;j>=0;j=g.nodes[j].parent){
        const {mode,hash,cut}=g.nodes[j]
        path.unshift({j,mode,hash,cut})
      }
      items.push({arm,path,script:path.map(n=>n.mode),key:digest([key,job.id,i]),file:join(dir,arm,job.id+'.json.gz')})
    }
    return {job,start:g.root.start,hash:g.root.hash,items}
  })
  assert.equal(summary.unique,summary.n+tasks.flatMap(t=>t.items).length)
  return {dir,key,plan,tasks}
}
function playSet(M,{job,items,start,hash},repeat){
  const env=simulator(M,job)
  let ctx
  const deploy=staged(M,{fallback:v=>ctx.fallback(v),notify:e=>ctx.notify(e)},frozen().model.x,'deploy')
  try{
    let root=env.seek(1)
    while(env.view().round<start){
      if(env.view().round>=4)assert.ok(!local(M,env.view()))
      root=env.cycle(root,(s,c)=>{ctx=c;return deploy(s)})
    }
    assert.equal(traceHash(root.trace),hash)
    const cache=new Map()
    for(const item of items){
      let parent=root
      const log=[]
      for(const n of item.path){
        if(!cache.has(n.j)){
          env.restore(parent)
          assert.equal(n.mode!=='base',!!local(M,env.view()))
          cache.set(n.j,step(M,env,parent,n.mode))
        }
        const {point,state}=cache.get(n.j)
        assert.equal(state.hash,n.hash)
        assert.equal(state.cut,n.cut)
        log.push(state)
        parent=point
      }
      const data=env.finish(parent),link=digest([item.key,data,log])
      if(repeat)assert.equal(link,packed(item.file).link)
      else{assert.ok(!existsSync(item.file));compress(item.file,{link,data,log})}
      inspect(job,item)
    }
    return job.id
  }finally{env.dispose()}
}
if(workerData?.startsWith?.(tag)){
  const M=runtime(),repeat=workerData.endsWith('/repeat')
  installKnownForts(M)
  if(!repeat)installRankCache(M)
  await batch(url,workerData,null,t=>playSet(M,t,repeat))
}
export async function run({threads=3,verify=false,repeat=false}={}){
  if(repeat)assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  assert.ok([1,2,3,4,5].includes(threads))
  const db=setup(),{dir,key,tasks,plan}=db
  const sealed=verify||repeat||existsSync(join(dir,'summary.json'))
  const release=sealed?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,sealed)
    const todo=tasks.map(t=>({...t,items:t.items.filter(r=>{
      if(sealed)assert.ok(existsSync(r.file))
      return !existsSync(r.file)||repeat&&inspect(t.job,r).actual.result.win
    })})).filter(t=>t.items.length)
    console.log(JSON.stringify({dir,remaining:todo.length}))
    if(todo.length)await batch(url,tag+(repeat?'/repeat':'/run'),todo,null,threads)
    const all=tasks.flatMap(t=>t.items.map(r=>({...r,job:t.job,start:t.start})))
    const rows=all.map(t=>{
      const row=inspect(t.job,t)
      assert.deepEqual(row.log.map(n=>n.hash),t.path.map(n=>n.hash))
      return row
    })
    const wins=rows.filter(t=>t.actual.result.win)
    const summary={key,hash:digest(rows),n:rows.length,unique:new Set(rows.map(t=>t.actual.result.hash)).size,
      changed:rows.filter(t=>t.changed).length,wins:wins.map(t=>[t.id,t.arm,t.actual.result.rounds,t.actual.result.losses])}
    write(dir,'rows',rows,sealed)
    write(dir,'summary',summary,sealed)
    const parent=digest(summary)
    if(repeat)write(dir,'verified',{parent,wins:wins.map(t=>t.link)},existsSync(join(dir,'verified.json')))
    console.log(JSON.stringify(summary))
    return {db,all,rows,summary,parent}
  }finally{release()}
}
if(import.meta.main&&isMainThread){
  const {values:v}=parseArgs({options:{threads:{type:'string'},verify:{type:'boolean'},repeat:{type:'boolean'}}})
  await run({...v,threads:Number(v.threads??3)})
}
