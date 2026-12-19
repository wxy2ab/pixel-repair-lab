// Persistent search on the games neither equal-budget continuation solved.
// One immutable record per branch. --until is a cumulative per-map target.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {lock} from './train-mistvale-v13-auto.mjs'
import {M} from './mistvale-v13-auto-search.mjs'
import {read,save,digest,stagePath} from './mistvale-v13-auto-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {root,version,environment,packed,compress} from './mistvale-evolution-jobs.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {ceiling} from './mistvale-evolution-ceiling.mjs'
import {explore,nextBranch,lineage} from './mistvale-evolution-explore.mjs'
import {traceHash,progress} from './mistvale-evolution-rescue.mjs'
import {confirm} from './mistvale-evolution-confirm.mjs'
import {withOrders} from './mistvale-evolution-openings.mjs'

const source=()=>digest([environment(),version(['explore','openings','sortie','expeditions','confirm']
  .map(k=>'mistvale-evolution-'+k+'.mjs'))])
const base=join(root,'training/mistvale/evolution'),tag='expeditions/'
const input=join(base,'ceiling/river-4-12'),dir=join(base,'expeditions/river-4-12')
const path=(i,k)=>join(dir,'games',String(i),k+'.json.gz')
const load=i=>packed(join(stagePath(join(base,'river'),4),'search',i+'.json.gz')).row

export function inspect(row,archive){
  const {records,win}=archive,traces=[],seen=new Set()
  let spent=0
  for(const [k,t] of records.entries()){
    const {parent,move,outcome,cost}=t
    let trace
    if(!k){
      assert.equal(parent,-1)
      assert.equal(move,null)
      assert.equal(t.depth,0)
      assert.deepEqual(outcome,row.root)
      trace=row.trace
      assert.equal(cost.actions,trace.length)
    }else{
      assert.deepEqual({parent,move},nextBranch(records.slice(0,k)))
      const p=records[parent],old=traces[parent]
      assert.ok(move.at>(p.move?.at??-1))
      assert.equal(t.depth,p.depth+1)
      assert.equal(t.option.name,move.name)
      assert.ok(t.from>=0&&t.from<=t.offset&&t.offset<=old.length)
      assert.ok(t.from===0||old[t.from-1][0]!==row.seat||old[t.from-1][1]!==move.round)
      const prefix=old.slice(0,t.offset)
      assert.equal(traceHash(prefix),t.prefix)
      trace=prefix.concat(t.suffix)
      assert.equal(trace[t.from][0],row.seat)
      assert.equal(trace[t.from][1],move.round)
      assert.equal(cost.actions,trace.length-t.from)
      spent+=cost.actions
    }
    assert.equal(traceHash(trace),outcome.hash)
    assert.equal(outcome.win,outcome.winner===row.seat)
    assert.equal(outcome.win,!!win&&k===records.length-1)
    assert.equal(outcome.timeout,outcome.reason==='timeout')
    assert.deepEqual(progress({trace,outcome},row.seat),t.signals)
    assert.equal(t.duplicate,seen.has(outcome.hash))
    if(t.duplicate)assert.deepEqual(t.options,[])
    seen.add(outcome.hash)
    traces.push(trace)
  }
  if(win){
    assert.deepEqual(lineage(records,records.length-1),win.edits)
    assert.equal(traces.at(-1).length,win.actions)
  }
  return spent
}
function run(job,key,pool,until,verify){
  const {i,origin}=job,row=load(i)
  assert.equal(digest(row),origin)
  const archive={records:[],restored:0}
  let hash=digest([key,job])
  for(let k=0;k<=until&&existsSync(path(i,k));k++){
    const data=packed(path(i,k))
    assert.equal(data.prev,hash)
    const {record,restored,win}=data
    assert.ok(Number.isSafeInteger(restored)&&restored>=archive.restored)
    hash=digest([hash,record,restored,win])
    assert.equal(hash,data.hash)
    archive.records.push(record)
    archive.restored=restored
    if(win)archive.win=win
  }
  const {records}=archive
  if(records.length)inspect(row,archive)
  if(!verify&&!archive.win&&records.length<=until){
    explore(row,pool,until,archive,({records,restored,win=null})=>{
      const file=path(i,records.length-1),record=records.at(-1),prev=hash
      assert.ok(!existsSync(file))
      hash=digest([prev,record,restored,win])
      compress(file,{prev,record,restored,win,hash})
    })
  }
  assert.ok(records.length&&(records.length===until+1||archive.win||!nextBranch(records)))
  const spent=inspect(row,archive)
  const {win,restored}=archive
  if(win&&verify){
    const replay=withOrders(()=>confirm(row,pool,win.edits,records.at(-1).outcome))
    assert.equal(digest(replay.points),digest(win.points))
  }
  return {i,hash,attempts:records.length-1,spent,restored,root:records[0].cost.actions,
    win:!!win,replayed:win?.actions??0,solution:win?.points.map(p=>[p.round,p.a.name])??[],
    duplicates:records.filter(t=>t.duplicate).length,
    bestTurns:Math.max(...records.map(t=>t.outcome.turns)),rootTurns:row.root.turns}
}

if(workerData?.startsWith?.(tag)){
  const {key,until,verify}=JSON.parse(workerData.slice(tag.length))
  const config=read(join(dir,'config.json'))
  assert.equal(source(),config.source)
  assert.equal(digest(config),key)
  installRankCache(M)
  await batch(new URL(import.meta.url),workerData,null,job=>run(job,key,config.pool,until,verify))
}
export async function expeditions({threads=8,until=8,verify=false}={}){
  assert.ok(Number.isSafeInteger(until)&&until>=1)
  assert.ok(Number.isSafeInteger(threads)&&threads>=1&&threads<=16)
  const summary=await ceiling({budget:12,verify:true})
  const base=read(join(input,'config.json'))
  assert.equal(digest(base),summary.key)
  const jobs=base.jobs.filter(({i})=>{
    const {result}=packed(join(input,'games',i+'.json.gz'))
    return !result.greedy.outcome.win&&!result.beam.outcome.win
  })
  const cost=new Map(jobs.map(({i})=>[i,load(i).rootCost.actions]))
  jobs.sort((a,b)=>cost.get(b.i)-cost.get(a.i))
  assert.equal(jobs.length,summary.maps-summary.union)
  const config={source:source(),summary:digest(summary),pool:base.pool,jobs}
  const key=digest(config),unlock=verify?()=>{}:lock(dir)
  function write(name,value){
    const file=join(dir,name+'.json')
    if(verify||existsSync(file))assert.equal(digest(read(file)),digest(value),'Changed '+file)
    else save(file,value)
  }
  try{
    write('config',config)
    const stamp=tag+JSON.stringify({key,until,verify})
    const games=await batch(new URL(import.meta.url),stamp,jobs,null,threads)
    const won=games.filter(t=>t.win)
    const sum=k=>games.reduce((n,t)=>n+t[k],0)
    const report={key,until,maps:games.length,wins:won.length,ids:won.map(t=>t.i),
      combinations:won.filter(t=>t.solution.length>=2).length,
      attempts:sum('attempts'),duplicates:sum('duplicates'),spent:sum('spent'),
      restored:sum('restored'),root:sum('root'),replayed:sum('replayed'),
      curve:Array.from({length:until},(_,i)=>won.filter(t=>t.attempts<=i+1).length)}
    write('until-'+until,{...report,games})
    return report
  }finally{unlock()}
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{until:{type:'string'},threads:{type:'string'},verify:{type:'boolean'}}})
  for(const k of ['until','threads'])if(v[k]!==undefined)v[k]=Number(v[k])
  console.log(await expeditions(v))
}
