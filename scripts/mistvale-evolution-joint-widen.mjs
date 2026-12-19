// Grow the terminal frontier of an existing search. A pruned edge is a
// candidate, never a loss. The learner sees only outcomes actually played.
// This is an offline trainer. It must not be included in a live controller.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {workerData,isMainThread} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,compress,packed} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {fit} from './mistvale-evolution-rendezvous-learn.mjs'
import {value} from './mistvale-evolution-rendezvous-zones.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {run,unpack,loadModel,dir as root} from './mistvale-evolution-joint-games.mjs'
import {recompute,validateFinish} from './mistvale-evolution-joint-search.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {features} from './mistvale-evolution-joint-brain.mjs'
import {single} from './mistvale-evolution-joint-single.mjs'
import {recover} from './mistvale-evolution-joint-recover.mjs'

const url=new URL(import.meta.url)
const revision=version([url.href,...['joint-recover','joint-single','joint-brain','joint-games','joint-search',
  'rendezvous-zones','rendezvous-learn'].map(t=>'mistvale-evolution-'+t+'.mjs')])
const tag='joint-widen/'+revision+'/'
const sum=a=>a.reduce((s,t)=>s+t,0)
export function branch(graph,id,seat,window){
  const path=[]
  for(let t=graph.edges[id];t;t=graph.edges[t.parent])path.unshift(t)
  while(path.at(-1)?.mode==='base')path.pop()
  if(!path.length)return null
  const final=path.at(-1),moves=path.filter(t=>t.mode!=='base'),first=moves[0]
  const round=graph.round
  const menu=graph.menus.find(t=>t.parent===final.parent)
  const def=graph.edges[menu.arm[0].id]
  const scoreDiff=final.score-def.score
  const other=final.hp.filter((_,i)=>i!==seat)
  const family=digest([round+first.depth-1,first.step.hash])
  const signature=digest(moves.map(t=>[round+t.depth-1,t.step.hash]))
  const x=[...features(menu.x,final.mode),moves.length,final.depth-first.depth+1,
    new Set(moves.map(t=>t.mode)).size,first.score,final.score,scoreDiff,
    final.hp[seat],Math.max(...other),sum(other)/other.length,final.chief[seat],
    ...['offense','danger','chiefRisk','chiefHit'].map(k=>final.assessment?.[k]??0)]
  assert.ok(x.every(Number.isFinite))
  return {id:final.id,window,signature,family,round,x,scoreDiff,score:final.score,
    script:path.map(t=>t.mode),steps:path.map(t=>[t.step.commands,t.step.hash])}
}
export function label(record,pick,data){
  const {seat}=record.proof.row
  const result=validateFinish(record.base,data,seat)
  // Finishing an eliminated branch earlier can lead to a different
  // final round. Use the seat's own survival clock for that comparison.
  function quality({outAt,rounds}){
    const end=outAt[seat]??rounds+1
    return [outAt.filter(t=>t!=null&&t<end).length/(outAt.length-1),end]
  }
  const [before,start]=quality(record.base.result),[after,finish]=quality(data.result)
  const y=[.21+.54*Number(result.win)+.13*(after-before)+.06*Math.tanh((finish-start)/6),
    Number(result.win),after-before]
  return {key:record.base.terrain,x:pick.x,y}
}
export function observe(pool,pick,data){
  const hash=pool.done.get(pick.signature)
  if(hash){
    assert.equal(hash,data.hash,'Identical role edits must lead to the same commands')
    return false
  }
  pool.done.set(pick.signature,data.hash)
  pool.used.add(pick.family)
  pool.samples.push(label(pool.record,pick,data))
  return true
}
export function choose(pool,forest,turn){
  const options=[]
  for(const pick of pool.open.values()){
    if(pool.done.has(pick.signature))continue
    const [estimate,won,place]=value(forest,pick.x)
    const fresh=!pool.used.has(pick.family)
    const trend=Math.tanh(pick.scoreDiff/90)
    const merit=estimate+.1*won+.02*place+.025*trend+(fresh?(turn%2?.036:.008):0)
    options.push({pick,merit})
  }
  return options.sort((a,b)=>b.merit-a.merit||b.pick.score-a.pick.score)[0]
}
export async function frontier(){
  const old=await recover({verify:true})
  const one=await single({verify:true})
  const pools=new Map()
  for(const window of ['approach','attrition']){
    const db=await run({window,verify:true})
    for(const [i,job] of db.jobs.entries()){
      const {record}=job,{id,proof:{row:{seat}}}=record
      const pool=pools.get(id)??{record,done:new Map(),used:new Set(),open:new Map(),samples:[]}
      pools.set(id,pool)
      const {graph,results}=unpack(job).value
      const describe=id=>branch(graph,id,seat,window)
      for(const edge of graph.edges)if(edge.mode!=='base'&&!edge.out){
        const pick=describe(edge.id)
        if(!pool.open.has(pick.signature))pool.open.set(pick.signature,pick)
      }
      for(const t of results)observe(pool,describe(t.id),t.data)
      if(window==='approach'){
        assert.equal(one.rows[i].id,id)
        for(const t of one.jobs[i].choices)observe(pool,describe(t.id),packed(t.file).data)
      }
    }
  }
  return {pools,old,source:digest([old.key,one.summary])}
}
export function validate(job,data){
  const {record,pick}=job,{seat}=record.proof.row
  const result=validateFinish(record.base,data,seat)
  let offset=record.base.trace.findIndex(([k,r])=>k===seat&&r===pick.round)
  assert.ok(offset>=0)
  for(const [n,hash] of pick.steps){
    assert.equal(traceHash(data.trace.slice(offset,offset+n)),hash)
    offset+=n
  }
  assert.ok(data.events.length&&data.events.at(-1).offset<offset)
  return result
}
if(workerData?.startsWith?.(tag)){
  const repeat=workerData.endsWith('/repeat'),M=runtime(),{model}=loadModel()
  installKnownForts(M)
  if(!repeat)installRankCache(M)
  await batch(url,workerData,null,job=>{
    const {record,pick,file,key}=job
    const data=recompute(M,record,model,null,pick.round,pick.script)
    const result=validate(job,data),link=digest([key,data])
    if(repeat)assert.equal(packed(file).link,link)
    else{
      assert.ok(!existsSync(file))
      compress(file,{link,data})
      if(result.win)console.log('win',record.id,pick.window,pick.script)
    }
    return record.id
  })
}
export async function widen({passes=2,verify=false,repeat=false,threads=4}={}){
  assert.ok(Number.isSafeInteger(passes)&&passes>0&&Number.isSafeInteger(threads)&&threads>=1&&threads<=8)
  if(repeat)assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const {pools,old,source}=await frontier()
  const todo=new Set(old.body.remaining),receipts=[],wins=[]
  let parent=source
  for(let turn=1;turn<=passes&&todo.size;turn++){
    const samples=[...pools.values()].flatMap(p=>p.samples)
    const forest=fit(samples,{trees:56,leaf:10,depth:8,draws:32,seed:913+turn})
    const selection=[]
    for(const id of todo){
      const pool=pools.get(id)
      const best=choose(pool,forest,turn)
      if(best)selection.push({id,...best})
    }
    if(!selection.length)break
    const plan={revision,source,parent,turn,fit:digest(samples),labels:samples.length,brain:digest(forest),selection}
    const key=digest(plan),dir=join(root,'widen',key)
    const locked=verify||repeat||existsSync(join(dir,'summary.json'))
    const release=locked?()=>{}:lock(dir)
    try{
      write(dir,'plan',plan,locked)
      write(dir,'model',forest,locked)
      const jobs=selection.map(({id,pick})=>({record:pools.get(id).record,pick,
        key:digest([key,id]),file:join(dir,'games',id+'.json.gz')}))
      const pending=jobs.filter(j=>{
        if(locked)assert.ok(existsSync(j.file))
        return !existsSync(j.file)||repeat&&validate(j,packed(j.file).data).win
      })
      console.log({turn,key,labels:plan.labels,pending:pending.length})
      if(pending.length)await batch(url,tag+(repeat?'repeat':'run'),pending,null,threads)
      const rows=jobs.map(job=>{
        const {record,pick}=job,{id}=record
        const {link,data}=packed(job.file)
        assert.equal(link,digest([job.key,data]))
        const result=validate(job,data)
        assert.ok(observe(pools.get(id),pick,data))
        if(result.win){
          todo.delete(id)
          wins.push({record,pick,link,data,result,turn,key})
        }
        return {id,link,result,edit:pick.signature}
      })
      const summary={key,hash:digest(rows),tried:rows.length,won:rows.filter(t=>t.result.win).map(t=>t.id),
        remaining:todo.size}
      write(dir,'rows',rows,locked)
      write(dir,'summary',summary,locked)
      receipts.push(summary)
      parent=digest(summary)
      console.log(JSON.stringify(summary))
    }finally{release()}
  }
  return {old,receipts,wins}
}
if(isMainThread&&import.meta.main){
  const {values:o}=parseArgs({options:{passes:{type:'string'},threads:{type:'string'},
    verify:{type:'boolean'},repeat:{type:'boolean'}}})
  await widen({...o,passes:Number(o.passes??2),threads:Number(o.threads??4)})
}
