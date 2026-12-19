import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {lock} from './train-mistvale-v13-auto.mjs'
import {read,digest,save,stagePath} from './mistvale-v13-auto-jobs.mjs'
import {M,empty,schedule} from './mistvale-v13-auto-search.mjs'
import {batch} from './mistvale-parallel.mjs'
import {root,environment,packed,compress,version} from './mistvale-evolution-jobs.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {triggers} from './mistvale-evolution-sortie-rules.mjs'
import {collectSorties,inspectTable} from './mistvale-evolution-sortie-table.mjs'

const base=join(root,'training/mistvale/evolution'),river=join(base,'river'),tag='sortie-grid/'
const source=()=>digest([environment(),version(['parallel','v13-auto-jobs','v13-auto-planner',
  ...['search','budget','kernel','rank-cache','rescue','frontier','openings','sortie',
    'sortie-rules','sortie-table','sortie-grid'].map(t=>'evolution-'+t)].map(t=>'mistvale-'+t+'.mjs'))])
const original=(stage,i)=>join(stagePath(river,stage),'search',i+'.json.gz')
const trial=(dir,i)=>join(dir,'games',i+'.json.gz')
export function gridDir(stage,names=triggers){
  assert.ok([1,2,3].includes(stage))
  assert.ok(names.length&&names.every(n=>triggers.includes(n))&&new Set(names).size===names.length)
  return join(base,'sortie','river-'+stage+'-'+(names.length===triggers.length?'all':names.join('-')))
}
function prepare(stage,names){
  const settings=read(join(river,'config.json')),book=read(join(stagePath(river,stage),'summary.json'))
  const jobs=schedule(settings,stage+8192,'search')
  const previous=stage>1?read(join(stagePath(river,stage-1),'model.json')):empty()
  if(stage>1){
    const prev=read(join(stagePath(river,stage-1),'summary.json'))
    assert.equal(prev.champion,0)
    assert.equal(book.hashes.prev,digest(prev))
    assert.equal(prev.hashes.model,digest(previous))
  }
  const pool={champion:empty(),previous}
  assert.deepEqual(settings.baseline,pool.champion)
  const rows=jobs.map(job=>{
    const {row,hash}=packed(original(stage,job.i))
    assert.equal(hash,digest(row))
    for(const k of Object.keys(job))assert.deepEqual(row[k],job[k])
    return row
  })
  assert.equal(book.hashes.search,digest(rows))
  const tasks=rows.toSorted((a,b)=>b.rootCost.actions-a.rootCost.actions)
    .map(row=>({i:row.i,origin:digest(row)}))
  return {rows,config:{source:source(),archive:book.hashes.search,stage,names,pool,tasks}}
}
if(workerData?.startsWith?.(tag)){
  const {dir,key}=JSON.parse(workerData.slice(tag.length))
  const config=read(join(dir,'config.json'))
  assert.equal(digest(config),key)
  assert.equal(config.source,source())
  installRankCache(M)
  await batch(new URL(import.meta.url),workerData,null,({i,origin})=>{
    const {row}=packed(original(config.stage,i))
    assert.equal(digest(row),origin)
    const table=collectSorties(row,config.pool,config.names)
    inspectTable(row,table,config.names)
    const hash=digest(table)
    compress(trial(dir,i),{key,origin,hash,table})
    return hash
  })
}
export async function grid({stage=1,names=triggers,threads=12,verify=false}={}){
  assert.ok(Number.isSafeInteger(threads)&&threads>0&&threads<=16)
  const dir=gridDir(stage,names)
  const {rows,config}=prepare(stage,names)
  const key=digest(config),unlock=verify?()=>{}:lock(dir)
  function record(name,v){
    const path=join(dir,name+'.json')
    if(verify||existsSync(path))assert.equal(digest(read(path)),digest(v),'Changed '+path)
    else save(path,v)
  }
  try{
    record('config',config)
    const missing=config.tasks.filter(t=>!existsSync(trial(dir,t.i)))
    if(missing.length){
      assert.ok(!verify&&!existsSync(join(dir,'summary.json')))
      await batch(new URL(import.meta.url),tag+JSON.stringify({dir,key}),missing,null,threads)
    }
    const tables=config.tasks.map(({i,origin})=>{
      const data=packed(trial(dir,i))
      assert.equal(data.key,key)
      assert.equal(data.origin,origin)
      assert.equal(data.hash,digest(data.table))
      inspectTable(rows[i],data.table,names)
      return data.table
    }).sort((a,b)=>a.i-b.i)
    const trials=tables.flatMap(t=>t.attempts)
    const book={key,stage,maps:tables.length,source:config.archive,records:digest(tables.map(t=>digest(t))),
      roots:tables.filter(t=>t.baseline.win).length,
      hits:tables.reduce((n,t)=>n+Object.values(t.indices).filter(i=>i>=0).length,0),
      unique:trials.length,setup:rows.reduce((n,t)=>n+t.rootCost.actions,0),
      actions:trials.reduce((n,t)=>n+t.cost.actions,0)}
    record('summary',book)
    return {book,tables}
  }finally{unlock()}
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{stage:{type:'string'},threads:{type:'string'},
    names:{type:'string'},verify:{type:'boolean'}}})
  for(const k of ['stage','threads'])if(v[k]!==undefined)v[k]=Number(v[k])
  if(v.names!==undefined)v.names=v.names.split(',')
  console.log((await grid(v)).book)
}
