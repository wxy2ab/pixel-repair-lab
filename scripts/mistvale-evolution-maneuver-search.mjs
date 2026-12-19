// Offline curriculum only. The root is chosen in play, without consulting
// the old replay's contact turn. Each branch restores every AI's memory.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {workerData,isMainThread} from 'node:worker_threads'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {root,version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {simulator} from './mistvale-evolution-joint-sim.mjs'
import {check} from './mistvale-evolution-rendezvous-play.mjs'
import {outcome} from './mistvale-evolution-lineup-games.mjs'
import {maneuver} from './mistvale-evolution-maneuver-policy.mjs'
import {staged,local} from './mistvale-evolution-maneuver-stage.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {frozen as judge} from './mistvale-evolution-horizon-value-fit.mjs'
import {value} from './mistvale-evolution-horizon-value-model.mjs'
import {setup as source} from './mistvale-evolution-maneuver-stage-games.mjs'
import {previous,home,status} from './mistvale-evolution-maneuver-games.mjs'

const url=new URL(import.meta.url)
const revision=version([url.href,...['maneuver-stage-games','maneuver-games','maneuver-policy','maneuver-stage',
  'maneuver-intent','maneuver-intent-fit','joint-sim','horizon-value-model','horizon-value-fit','race-view']
  .map(n=>'mistvale-evolution-'+n+'.mjs')])
const tag='maneuver-search/'+revision
const switches={bait:['spear','volley'],spear:['press','bait'],press:['volley','spear']}
const scripts=Object.entries(switches).flatMap(([a,next])=>next.map(b=>[a,a,b,b,b]))
export function setup(){
  const base=source(),fit=frozen(),rank=judge()
  const plan={revision,previous,source:base.key,model:fit.seal.key,rank:rank.key,scripts,depth:5,width:2}
  const key=digest(plan),dir=join(home,'maneuver-search',key)
  const tasks=base.tasks.map(({job})=>({job,key:digest([key,job.id]),file:join(dir,'tree',job.id+'.json.gz')}))
  return {dir,plan,key,tasks}
}
// Reserve one slot for material strength and another for the fitted value.
// Keep distinct traces, including any already observed outright victories.
export function retain(options){
  const distinct=[...new Map(options.map(t=>[t.hash,t])).values()]
  const live=distinct.filter(t=>!t.out),terminal=distinct.filter(t=>t.out)
  const winners=terminal.filter(t=>t.win)
  const a=live.toSorted((x,y)=>y.power-x.power||y.score-x.score)[0]
  const b=live.filter(t=>t!==a).sort((x,y)=>y.score-x.score||y.power-x.power)[0]
  return [...winners,a,b,...terminal.filter(t=>!t.win)].filter(Boolean).slice(0,Math.max(2,winners.length))
}
function rollout(M,t,model,ranking){
  const {job}=t,env=simulator(M,job),{g,seat}=env
  const playing=()=>g.s.phase==='playing'&&g.result().outAt[seat]==null
  try{
    const prefix=[]
    let ctx,point=env.seek(1),start=null
    const deploy=staged(M,{fallback:v=>ctx.fallback(v),notify:e=>ctx.notify(e)},model,'deploy',prefix)
    while(playing()){
      const v=env.view()
      if(v.round>=4&&local(M,v)){start=v.round;break}
      point=env.cycle(point,(s,c)=>{ctx=c;return deploy(s)})
    }
    const root={start,cut:point.trace.length,hash:traceHash(point.trace),prefix}
    const nodes=[],cache=new Map(),leaves=[]
    // Merge identical requested edges only. Equal board hashes can mask
    // different controller memories, so never merge internal nodes by hash.
    for(const script of scripts){
      let parent=-1,p=point,contacts=0
      for(let depth=1;depth<=script.length&&start!==null;depth++){
        env.restore(p)
        const v=env.view(),contact=local(M,v)
        const mode=contact?script[contacts++]:'base'
        const edge=parent+'/'+mode
        if(!cache.has(edge)){
          const q=env.cycle(p,mode==='base'?null:(s,c)=>maneuver(M,s,c,mode))
          const i=nodes.length,out=!playing(),win=g.result().winner===seat
          const x=!out&&(depth===3||depth===5)?status(env,M).x:null
          nodes.push({i,parent,depth,mode,round:v.round,contact,cut:q.trace.length,hash:traceHash(q.trace),
            out,win,x,power:x?.power??null,score:x?value(ranking,x):null})
          cache.set(edge,{point:q,i})
        }
        const edgeState=cache.get(edge)
        p=edgeState.point
        parent=edgeState.i
        if(nodes[parent].out)break
      }
      leaves.push(parent)
    }
    const chosen=start===null?[-1]:retain(leaves.map(i=>nodes[i])).map(n=>n.i)
    const graph={root,nodes,leaves,chosen,cost:{...env.counters}}
    const targets=new Map([...cache.values()].map(a=>[a.i,a.point]))
    const results=chosen.map(i=>{
      const data=env.finish(i===-1?point:targets.get(i))
      const log=[]
      for(let j=i;j>=0;j=nodes[j].parent)log.unshift(nodes[j])
      const arm='leaf-'+i,key=digest([t.key,i]),link=digest([key,data,log])
      return {arm,key,link,data,log}
    })
    return {graph,results,link:digest([t.key,graph,results])}
  }finally{env.dispose()}
}
export function inspect(t){
  const {graph,results,link}=packed(t.file),{job}=t
  assert.equal(link,digest([t.key,graph,results]))
  const {root:r,nodes,leaves,chosen}=graph
  assert.ok(r.prefix.every(f=>!f.contact&&f.commands.every(c=>c.stage==='deploy')))
  for(const [j,n] of nodes.entries()){
    assert.equal(n.i,j)
    assert.ok(n.parent<j&&n.parent>=-1)
    assert.equal(n.depth,n.parent<0?1:nodes[n.parent].depth+1)
    assert.equal(n.round,r.start+n.depth-1)
    assert.equal(n.mode==='base',!n.contact)
    if(!n.out&&n.depth===5)assert.ok(Number.isFinite(n.power)&&Number.isFinite(n.score))
  }
  assert.equal(leaves.length,scripts.length)
  assert.deepEqual(r.start===null?[-1]:retain(leaves.map(i=>nodes[i])).map(n=>n.i),chosen)
  assert.equal(results.length,chosen.length)
  const rows=results.map(({arm,key,link:receipt,data,log},index)=>{
    const i=chosen[index]
    assert.equal(arm,'leaf-'+i)
    assert.equal(key,digest([t.key,i]))
    assert.equal(receipt,digest([key,data,log]))
    assert.equal(data.hash,traceHash(data.trace))
    assert.equal(traceHash(data.trace.slice(0,r.cut)),r.hash)
    const lineage=[]
    for(let j=i;j>=0;j=nodes[j].parent)lineage.unshift(nodes[j])
    assert.deepEqual(log,lineage)
    for(const n of log)assert.equal(traceHash(data.trace.slice(0,n.cut)),n.hash)
    const actual=outcome(data,job.proof.row.seat)
    assert.deepEqual(check(job,data),actual.result)
    return {id:job.id,key,arm,link:receipt,tree:link,index,actual,start:r.start,script:log.map(n=>n.mode)}
  })
  return {rows,link,n:nodes.length,unique:new Set(leaves.map(i=>nodes[i]?.hash)).size}
}
if(workerData?.startsWith?.(tag)){
  const M=runtime(),repeat=workerData.endsWith('/repeat'),model=frozen().model.x,ranking=judge().model
  installKnownForts(M)
  if(!repeat)installRankCache(M)
  await batch(url,workerData,null,t=>{
    const entry=rollout(M,t,model,ranking)
    if(repeat)assert.equal(entry.link,packed(t.file).link)
    else{assert.ok(!existsSync(t.file));compress(t.file,entry)}
    return inspect(t).link
  })
}
export async function run({threads=2,verify=false,repeat=false}={}){
  if(repeat)assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  assert.ok([1,2,3,4,5].includes(threads))
  const db=setup(),{dir,key,tasks,plan}=db
  const sealed=verify||repeat||existsSync(join(dir,'summary.json'))
  const release=sealed?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,sealed)
    const todo=tasks.filter(t=>{
      if(sealed)assert.ok(existsSync(t.file))
      return !existsSync(t.file)||repeat&&inspect(t).rows.some(r=>r.actual.result.win)
    })
    console.log(JSON.stringify({dir,remaining:todo.length}))
    if(todo.length)await batch(url,tag+(repeat?'/repeat':'/run'),todo,null,threads)
    const trees=tasks.map(inspect)
    const all=trees.flatMap((t,i)=>t.rows.map(({key,index,arm})=>({...tasks[i],key,index,arm})))
    const rows=trees.flatMap(t=>t.rows)
    const wins=rows.filter(t=>t.actual.result.win)
    const sum=k=>trees.reduce((s,t)=>s+t[k],0)
    const summary={key,hash:digest(rows),n:rows.length,unique:sum('unique'),edges:sum('n'),
      wins:wins.map(t=>[t.id,t.script,t.actual.result.rounds,t.actual.result.losses])}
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
  await run({...v,threads:Number(v.threads??2)})
}
