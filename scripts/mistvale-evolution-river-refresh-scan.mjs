// Enumerate the *complete* strategy sequence on a sealed, unedited
// training trajectory. Replay signed commands as data, not fresh replies.
// An actual change always requires the full turn controller or a verified
// matching label. Strategy ordinal is not a global menu index.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {open,play} from './mistvale-v138-ffa.mjs'
import {M,empty,schedule} from './mistvale-v13-auto-search.mjs'
import {read,digest,stagePath} from './mistvale-v13-auto-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {root,packed,compress,version} from './mistvale-evolution-jobs.mjs'
import {runtime,validatePlayer} from './mistvale-evolution-runtime.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {strategyMenu} from './mistvale-evolution-support.mjs'
import {simulation} from './mistvale-evolution-workers.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'

const url=new URL(import.meta.url),tag='river-refresh-scan/'
export const home=join(root,'training/mistvale/evolution/river-refresh')
const river=join(root,'training/mistvale/evolution/river')
const source=(stage,name)=>join(stagePath(river,stage),name)
export const original=(stage,i)=>packed(source(stage,'search/'+i+'.json.gz'))
const revision=digest([simulation(),version([url.href,'mistvale-evolution-support.mjs',
  'mistvale-parallel.mjs','mistvale-evolution-reactive-fit.mjs'])])
const path=(dir,i)=>join(dir,'menus',i+'.json.gz')
export function hash(trace,stop=trace.length){
  const h=createHash('sha256')
  for(let i=0;i<stop;i++)h.update(JSON.stringify(trace[i])+'\n')
  return h.digest('hex')
}
export function auditTraining(row){
  const {seed}=row.config
  assert.ok(Number.isSafeInteger(seed)&&seed>0&&seed<0x80000000,'Only training seeds')
  assert.equal(row.root.hash,hash(row.trace))
}
export function census(row){
  auditTraining(row)
  const {config,trace,seat,terrain}=row
  const game=open(config),memory={},nodes=[]
  let offset=0
  try{
    assert.equal(digest(M.mapOf(game.view()).tiles),terrain)
    const players=config.races.map((_,k)=>v=>{
      if(k===seat){
        M.v138Turn(v,{...M.v138Model,memory,choose:x=>{
          const options=strategyMenu(x)
          // The comparison callback only runs for nontrivial menus.
          if(options.length>=2)nodes.push({round:v.round,offset,prefix:hash(trace,offset),options})
          return options[0].name
        }})
      }
      return {next:()=>structuredClone(trace[offset][2])}
    })
    const final=play(game,players,null,(v,k,a)=>{
      assert.deepEqual([k,v.round,a],trace[offset++])
    })
    assert.equal(offset,trace.length)
    for(const k of ['winner','reason','rounds','losses','hp'])assert.deepEqual(final[k],row.root[k])
    return nodes
  }finally{game.dispose()}
}
function inspect(row,nodes){
  let last=-1
  for(const n of nodes){
    assert.ok(Number.isSafeInteger(n.offset)&&n.offset>last)
    last=n.offset
    assert.deepEqual(row.trace[n.offset].slice(0,2),[row.seat,n.round])
    assert.equal(n.prefix,hash(row.trace,n.offset))
    assert.deepEqual(n.options,strategyMenu(n.options[0].x))
  }
}
function stageData(stage){
  assert.ok(Number.isSafeInteger(stage)&&stage>=2)
  const c=read(join(river,'config.json'))
  const s=read(source(stage,'summary.json')),prev=read(source(stage-1,'summary.json'))
  const model=validatePlayer(read(source(stage,'model.json')))
  const previous=validatePlayer(read(source(stage-1,'model.json')))
  assert.equal(s.stage,stage)
  assert.equal(model.stage,stage)
  assert.equal(digest(model),s.hashes.model)
  assert.equal(digest(prev),s.hashes.prev)
  assert.equal(digest(previous),prev.hashes.model)
  assert.deepEqual(c.baseline,empty())
  assert.equal(prev.champion,0,'Unedited roots required')
  const rows=schedule(c,stage+8192,'search').map(job=>{
    const {row,hash:h}=original(stage,job.i)
    for(const k of ['i','seat','config','rival'])assert.deepEqual(row[k],job[k])
    assert.equal(digest(row),h)
    auditTraining(row)
    return row
  })
  assert.equal(digest(rows),s.hashes.search)
  assert.equal(rows.length,s.maps)
  const plan={stage,revision,commit:digest(s),model,pool:{champion:c.baseline,previous},rows:rows.map(t=>digest(t))}
  const key=digest(plan),folder=join(stagePath(join(home,'scan'),stage),key)
  return {plan,key,folder,rows}
}
if(workerData?.startsWith?.(tag)){
  const {folder,key}=JSON.parse(workerData.slice(tag.length))
  const plan=read(join(folder,'plan.json'))
  assert.equal(revision,plan.revision)
  assert.equal(key,digest(plan))
  installRankCache(runtime())
  await batch(url,workerData,null,i=>{
    const {row}=original(plan.stage,i)
    assert.equal(digest(row),plan.rows[i])
    const nodes=census(row)
    assert.ok(!existsSync(path(folder,i)))
    compress(path(folder,i),{key,hash:digest(nodes),nodes})
    return i
  })
}
export async function complete(stage,threads=2,verify=false){
  assert.ok([1,2].includes(threads))
  const {plan,key,folder,rows}=stageData(stage)
  const sealed=verify||existsSync(join(folder,'summary.json'))
  const unlock=sealed?()=>{}:lock(folder)
  try{
    write(folder,'plan',plan,sealed)
    const pending=rows.filter(t=>!existsSync(path(folder,t.i)))
      .sort((a,b)=>b.trace.length-a.trace.length).map(t=>t.i)
    if(sealed)assert.equal(pending.length,0)
    if(pending.length){
      console.log({stage,key,pending:pending.length})
      await batch(url,tag+JSON.stringify({folder,key}),pending,null,threads)
    }
    const menus=rows.map((row,i)=>{
      const t=packed(path(folder,i))
      assert.equal(t.key,key)
      assert.equal(t.hash,digest(t.nodes))
      inspect(row,t.nodes)
      return t.nodes
    })
    const summary={key,hash:digest(menus),maps:menus.length,nodes:menus.reduce((a,b)=>a+b.length,0)}
    write(folder,'summary',summary,sealed)
    return {plan,key,folder,rows,menus,summary}
  }finally{unlock()}
}
if(import.meta.main&&isMainThread){
  const {values:o}=parseArgs({options:{stages:{type:'string',default:'18,19'},threads:{type:'string',default:'2'},verify:{type:'boolean'}}})
  for(const n of o.stages.split(','))console.log((await complete(Number(n),Number(o.threads),!!o.verify)).summary)
}
