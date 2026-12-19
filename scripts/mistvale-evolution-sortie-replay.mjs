// Independently replay the selected *playing* policy. No forced choices,
// restored checkpoints, decision callback, or prearranged sequence of moves.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {lock} from './train-mistvale-v13-auto.mjs'
import {M} from './mistvale-v13-auto-search.mjs'
import {read,save,digest} from './mistvale-v13-auto-jobs.mjs'
import {version,match,packed,compress} from './mistvale-evolution-jobs.mjs'
import {fairDir,fairEntry} from './mistvale-evolution-sortie-fair.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {project} from './mistvale-evolution-sortie-table.mjs'
import {select} from './mistvale-evolution-sortie-select.mjs'
import {chooseSortie} from './mistvale-evolution-sortie-rules.mjs'
import {installSortie} from './mistvale-evolution-sortie-runtime.mjs'
import {sortie} from './mistvale-evolution-sortie.mjs'
import {batch} from './mistvale-parallel.mjs'

const tag='sortie-real/',input=fairDir(1),dir=join(input,'replay')
const source=()=>version([import.meta.url,'mistvale-evolution-sortie-runtime.mjs'])
const game=(d,i)=>join(d,'games',i+'.json.gz')
if(workerData?.startsWith?.(tag)){
  const {key}=JSON.parse(workerData.slice(tag.length))
  const cfg=read(join(dir,'config.json'))
  assert.equal(cfg.source,source())
  assert.equal(digest(cfg),key)
  let decision
  installKnownForts(M)
  installSortie(M,(live,p)=>{
    const mode=chooseSortie(M,live,p)
    if(mode){
      assert.equal(decision,null)
      decision={mode,round:live.round}
    }
    return mode
  },sortie)
  await batch(new URL(import.meta.url),workerData,null,({i,origin,reference})=>{
    const {config,seat,rival}=cfg.assignments[i]
    decision=null
    const live=match({i,config,seat,rival},cfg.pool,cfg.model)
    // The table is intentionally not loaded until the match has ended.
    const {row,table:t}=fairEntry(1,i)
    assert.equal(digest(row),origin)
    assert.equal(digest(t),reference)
    const p=cfg.model.sortie,expected=project(t,p)
    const index=t.indices[t.flags[p.split]?p.yes:p.no]
    const a=t.attempts[index]
    assert.deepEqual(decision,a?{mode:a.mode,round:a.round}:null)
    assert.equal(live.terrain,row.terrain)
    assert.deepEqual(live.outcome,expected)
    const trace=a?row.trace.slice(0,a.offset).concat(a.suffix):row.trace
    assert.equal(digest(live.trace),digest(trace))
    const result={i,decision,outcome:live.outcome,terrain:live.terrain,trace:live.trace}
    const hash=digest(result)
    compress(game(dir,i),{key,origin,reference,hash,result})
    return hash
  })
}
export async function replay({threads=8,verify=false}={}){
  assert.ok(Number.isSafeInteger(threads)&&threads>0&&threads<=16)
  const selection=await select({verify:true})
  const config=read(join(input,'config.json'))
  const assignments={}
  const tasks=config.tasks.map(({i})=>{
    const {row,table}=fairEntry(1,i)
    const {seat,rival,config}=row
    assignments[i]={seat,rival,config}
    return {i,origin:digest(row),reference:digest(table)}
  })
  const cfg={source:source(),model:selection.model,selection:digest(selection),pool:config.pool,tasks,assignments}
  const key=digest(cfg),unlock=verify?()=>{}:lock(dir)
  function record(name,value){
    const path=join(dir,name+'.json')
    if(verify||existsSync(path))assert.equal(digest(read(path)),digest(value))
    else save(path,value)
  }
  try{
    record('config',cfg)
    const todo=tasks.filter(t=>!existsSync(game(dir,t.i)))
    if(todo.length){
      assert.ok(!verify&&!existsSync(join(dir,'summary.json')))
      await batch(new URL(import.meta.url),tag+JSON.stringify({key}),todo,null,threads)
    }
    let actions=0,modified=0,fired=0,wins=0
    const hashes=tasks.map(({i,origin,reference})=>{
      const data=packed(game(dir,i)),r=data.result
      assert.equal(r.i,i)
      assert.equal(data.key,key)
      assert.equal(data.origin,origin)
      assert.equal(data.reference,reference)
      assert.equal(data.hash,digest(r))
      const {table:t,row}=fairEntry(1,i)
      assert.equal(digest(t),reference)
      assert.equal(digest(row),origin)
      const p=cfg.model.sortie,a=t.attempts[t.indices[t.flags[p.split]?p.yes:p.no]]
      assert.deepEqual(r.outcome,project(t,p))
      assert.equal(r.terrain,row.terrain)
      assert.deepEqual(r.decision,a?{mode:a.mode,round:a.round}:null)
      assert.deepEqual(r.trace,a?row.trace.slice(0,a.offset).concat(a.suffix):row.trace)
      actions+=r.trace.length
      fired+=Number(!!r.decision)
      modified+=Number(t.baseline.hash!==r.outcome.hash)
      wins+=Number(r.outcome.win)
      return data.hash
    })
    assert.equal(wins,selection.inSample.candidate.wins)
    assert.equal(modified,selection.result.best.changed)
    const report={key,records:digest(hashes),maps:tasks.length,fired,modified,wins,actions}
    record('summary',report)
    return report
  }finally{unlock()}
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{threads:{type:'string'},verify:{type:'boolean'}}})
  if(v.threads!==undefined)v.threads=Number(v.threads)
  console.log(await replay(v))
}
