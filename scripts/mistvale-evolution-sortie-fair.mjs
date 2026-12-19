// Keep the historical training table immutable. Recompute every map with
// a possible change to either side's fogged observations before selection.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {lock} from './train-mistvale-v13-auto.mjs'
import {read,digest,save,stagePath} from './mistvale-v13-auto-jobs.mjs'
import {M} from './mistvale-v13-auto-search.mjs'
import {batch} from './mistvale-parallel.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {root,match,packed,compress,version} from './mistvale-evolution-jobs.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {grid,gridDir} from './mistvale-evolution-sortie-grid.mjs'
import {collectSorties,inspectTable} from './mistvale-evolution-sortie-table.mjs'

const tag='fair-sortie/',source=()=>version([import.meta.url,'mistvale-evolution-known-forts.mjs'])
export const fairDir=stage=>join(gridDir(stage),'fair')
const original=(stage,i)=>packed(join(stagePath(join(root,'training/mistvale/evolution/river'),stage),'search',i+'.json.gz')).row
const game=(dir,i)=>join(dir,'games',i+'.json.gz')
const builds=trace=>trace.some(([,,a])=>a.op==='fortify')
export function needsRebuild(row,table,initial){
  const fog=!!initial.fog||row.config.fog!=='off'||table.flags.fog
  return fog&&(Object.keys(initial.eco?.forts??{}).length>0||builds(row.trace)||
    table.attempts.some(a=>builds(a.suffix)))
}
function classify(row,table){
  const g=open(row.config)
  try{return needsRebuild(row,table,g.s)}finally{g.dispose()}
}
function rowOf(row,update){
  if(!update)return row
  return {...row,trace:update.trace,root:update.outcome,rootCost:{actions:update.trace.length}}
}
export function fairEntry(stage,i){
  const {correction}=packed(game(fairDir(stage),i))
  const row=rowOf(original(stage,i),correction)
  const table=correction?.table??packed(game(gridDir(stage),i)).table
  return {row,table}
}
if(workerData?.startsWith?.(tag)){
  const {dir,key}=JSON.parse(workerData.slice(tag.length))
  const cfg=read(join(dir,'config.json'))
  assert.equal(digest(cfg),key)
  assert.equal(cfg.source,source())
  installRankCache(M)
  installKnownForts(M)
  await batch(new URL(import.meta.url),workerData,null,task=>{
    const {i,origin,redo}=task
    const row=original(cfg.stage,i)
    assert.equal(digest(row),origin)
    let correction=null
    if(redo){
      const {seat,rival,config}=row
      const {trace,outcome,terrain}=match({seat,rival,i,config},cfg.pool,cfg.pool.champion)
      assert.equal(terrain,row.terrain)
      const fresh=rowOf(row,{trace,outcome})
      const table=collectSorties(fresh,cfg.pool)
      inspectTable(fresh,table)
      correction={trace,outcome,table}
    }
    const hash=digest([key,task,correction])
    compress(game(dir,i),{hash,correction})
    return hash
  })
}

export async function fairGrid({stage=1,threads=12,verify=false}={}){
  assert.ok(Number.isSafeInteger(threads)&&threads>0&&threads<=16)
  const {book,tables:old}=await grid({stage,verify:true})
  const cfg=read(join(gridDir(stage),'config.json'))
  assert.equal(digest(cfg),book.key)
  const dir=fairDir(stage),file=join(dir,'config.json')
  const tasks=cfg.tasks.map(task=>{
    const row=original(stage,task.i)
    assert.equal(digest(row),task.origin)
    return {...task,redo:classify(row,old[task.i])}
  })
  const config={stage,source:source(),archive:digest(book),pool:cfg.pool,tasks}
  const key=digest(config),unlock=verify?()=>{}:lock(dir)
  try{
    if(verify||existsSync(file))assert.equal(digest(read(file)),key)
    else save(file,config)
    const todo=tasks.filter(t=>!existsSync(game(dir,t.i)))
    const summary=join(dir,'summary.json')
    if(todo.length){
      assert.ok(!verify&&!existsSync(summary))
      await batch(new URL(import.meta.url),tag+JSON.stringify({dir,key}),todo,null,threads)
    }
    let changedRoots=0,changedMaps=0,work=0
    const tables=tasks.map(task=>{
      const {i,redo}=task
      const {hash,correction}=packed(game(dir,i))
      assert.equal(!!correction,redo)
      assert.equal(hash,digest([key,task,correction]))
      if(!redo)return old[i]
      const row=rowOf(original(stage,i),correction),t=correction.table
      inspectTable(row,t)
      changedRoots+=Number(old[i].baseline.hash!==t.baseline.hash)
      changedMaps+=Number(digest(old[i])!==digest(t))
      work+=2*row.trace.length+t.attempts.reduce((s,a)=>s+a.cost.actions,0)
      return t
    }).sort((a,b)=>a.i-b.i)
    const trials=tables.flatMap(t=>t.attempts)
    const result={key,stage,maps:tables.length,recomputed:tasks.filter(t=>t.redo).length,work,
      changedMaps,changedRoots,roots:tables.filter(t=>t.baseline.win).length,
      hits:tables.reduce((n,t)=>n+Object.values(t.indices).filter(i=>i>=0).length,0),
      unique:trials.length,actions:trials.reduce((n,t)=>n+t.cost.actions,0),
      records:digest(tables.map(t=>digest(t)))}
    if(verify||existsSync(summary))assert.deepEqual(read(summary),result)
    else save(summary,result)
    return {book:result,tables}
  }finally{unlock()}
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{threads:{type:'string'},verify:{type:'boolean'}}})
  if(v.threads)v.threads=Number(v.threads)
  console.log((await fairGrid(v)).book)
}
