// Freeze both failed and successful branches. Each search begins on an
// archived training trajectory. Window placement may use future labels in
// this offline recovery book only, never in the public player.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {isMainThread,workerData} from 'node:worker_threads'
import {parseArgs} from 'node:util'
import {batch} from './mistvale-parallel.mjs'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {dir as home} from './mistvale-evolution-duty-games.mjs'
import {cohort} from './mistvale-evolution-joint-audit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {trained} from './mistvale-evolution-march-fit.mjs'
import {teamModel} from './mistvale-evolution-rendezvous-front-fit.mjs'
import {optimize,recompute,validateFinish} from './mistvale-evolution-joint-search.mjs'

const url=new URL(import.meta.url)
export const revision=version([url.href,'mistvale-v138-ffa.mjs','mistvale-v136-forks.mjs','mistvale-free-for-all.mjs',
  ...['joint-audit','joint-sim','joint-policy','joint-orders','joint-search','duty-first','duty-stay',
    'duty-support','duty-roster','duty-line','duty-lord','duty-flank','march-field','rendezvous-front',
    'rendezvous-sight','role-matrix','role-moves','known-forts','rank-cache','runtime','adaptive-driver']
    .map(t=>'mistvale-evolution-'+t+'.mjs')])
export const dir=join(home,'joint-search',revision)
const tag='joint-games/'+revision+'/'
export function range(row,window){
  const {first,fall}=row.markers
  const early=Math.max(1,first.clock-2)
  const late=Math.max(1,fall.clock-3)
  const body=Math.max(1,(row.heavy??fall.clock)-1)
  const begin=first.clock<5?Math.min(late,Math.max(first.clock,row.heavy??late)):early
  if(window==='approach')return begin
  if(window==='attrition')return [body,late,early].find(r=>r!==begin)??null
  throw Error('Unknown window')
}
export function loadModel(){
  const old=teamModel(),m=trained()
  return {model:{...old.model,march:m.model},seal:[old.seal,m.seal]}
}
export function tasks(window='approach'){
  const {rows,plan:base}=cohort(),audit=digest(base)
  const data=join(home,'joint-audit',audit)
  const labels=read(join(data,'rows.json'))
  assert.equal(digest(labels),read(join(data,'summary.json')).hash)
  assert.deepEqual(labels.map(t=>t.id),rows.map(t=>t.id))
  const plan={revision,audit,window,labels:digest(labels),model:loadModel().seal,
    settings:{width:2,depth:5,finish:2},inputs:rows.map((r,j)=>{
      assert.equal(r.base.hash,labels[j].source)
      return [r.id,r.base.hash,range(labels[j],window)]
    })}
  const key=digest(plan),folder=join(dir,window,key)
  const jobs=rows.flatMap((record,j)=>{
    const round=plan.inputs[j][2]
    if(round===null)return []
    return [{record,j,round,key:digest([key,j,record.proof]),
      file:join(folder,'games',record.id+'.json.gz'),settings:plan.settings}]
  })
  return {folder,plan,jobs,key}
}
export function validateTree(graph){
  const {edges,menus,layers}=graph
  assert.ok(layers.length>0&&layers.length<=graph.depth)
  const consumed=new Set()
  for(const [i,t] of edges.entries()){
    assert.equal(t.id,i)
    assert.ok(t.parent>=-1&&t.parent<i)
    const parent=edges[t.parent]
    assert.equal(t.depth,(parent?.depth??0)+1)
    assert.equal(t.first,parent?.first??(t.mode==='base'?null:i))
    assert.equal(t.actions.length,t.step.orders)
    assert.ok(t.step.ours>=1&&t.step.commands>=t.step.ours&&Number.isFinite(t.score))
  }
  for(const menu of menus){
    assert.equal(menu.arm[0].mode,'base')
    assert.equal(menu.round,graph.round+menu.depth-1)
    const prior=new Set()
    for(const arm of menu.arm){
      if(arm.duplicate!==undefined){assert.ok(prior.has(arm.duplicate));continue}
      const edge=edges[arm.id]
      assert.deepEqual([edge.parent,edge.depth,edge.mode],[menu.parent,menu.depth,arm.mode])
      assert.ok(!consumed.has(edge.id))
      consumed.add(edge.id)
      prior.add(edge.id)
    }
  }
  assert.equal(consumed.size,edges.length)
  for(const [k,l] of layers.entries()){
    assert.equal(edges[l.base].first,null)
    assert.ok(l.selected.length<=graph.width&&new Set(l.selected).size===l.selected.length)
    for(const id of l.selected){
      assert.ok(edges[id].first!=null)
      assert.ok(edges[id].out||edges[id].depth===k+1)
    }
  }
}
export function unpack(job){
  const {file,key,record,round,settings}=job
  const {value,link}=packed(file)
  assert.equal(link,digest([key,value]))
  const {graph,results}=value
  assert.equal(graph.anchor,digest([record.base.hash,record.proof]))
  assert.equal(graph.round,round)
  for(const k in settings)assert.equal(graph[k],settings[k])
  validateTree(graph)
  assert.deepEqual(results.map(t=>t.id),graph.layers.at(-1).selected.slice(0,graph.finish))
  const {seat}=record.proof.row
  for(const t of results){
    const path=[]
    for(let edge=graph.edges[t.id];edge;edge=graph.edges[edge.parent])path.unshift(edge)
    assert.deepEqual(t.script,path.map(e=>e.mode))
    assert.deepEqual(t.data.events,path.flatMap(e=>e.actions))
    assert.deepEqual(validateFinish(record.base,t.data,seat),t.result)
    assert.notEqual(t.result.hash,record.base.hash)
  }
  const row={id:record.id,seat,round,link,original:record.base.hash,levels:graph.layers.length,
    decisions:graph.menus.length,edges:graph.edges.length,counters:graph.counters,
    choices:results.map(({data,...t})=>t)}
  return {row,value}
}
if(workerData?.startsWith?.(tag)){
  const M=runtime(),repeat=workerData.endsWith('/repeat')
  installKnownForts(M)
  if(!repeat)installRankCache(M)
  const {model}=loadModel()
  await batch(url,workerData,null,job=>{
    const {record,settings,key,file,round}=job
    try{
      if(repeat){
        for(const t of unpack(job).value.results)if(t.result.win){
          const fresh=recompute(M,record,model,null,round,t.script)
          assert.equal(digest(fresh),digest(t.data))
        }
      }else{
        const value=optimize(M,record,model,{...settings,round})
        assert.ok(!existsSync(file))
        compress(file,{link:digest([key,value]),value})
        const {row}=unpack(job)
        if(row.choices.some(t=>t.result.win))console.log('win',record.id)
      }
    }catch(e){console.error('Failed at',record.id,e.stack);throw e}
    return record.id
  })
}
export function totals(rows){
  const sum=f=>rows.reduce((v,t)=>v+f(t),0)
  const winners=k=>rows.filter(t=>t.choices[k]?.result.win).map(t=>t.id)
  return {tasks:rows.length,attempts:sum(r=>r.choices.length),edges:sum(r=>r.edges),
    decisions:sum(r=>r.decisions),commands:sum(r=>r.counters.commands),
    cycles:sum(r=>r.counters.turns),pruned:sum(r=>r.counters.skips),
    first:winners(0),second:winners(1),wins:rows.filter(t=>t.choices.some(c=>c.result.win)).map(t=>t.id)}
}
export async function run({window='approach',threads=4,verify=false,repeat=false}={}){
  assert.ok(Number.isSafeInteger(threads)&&threads>=1&&threads<=8)
  if(repeat)assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const db=tasks(window),{folder,jobs,plan,key}=db
  const sealed=verify||repeat||existsSync(join(folder,'summary.json'))
  const release=sealed?()=>{}:lock(folder)
  try{
    write(folder,'plan',plan,sealed)
    const pending=jobs.filter(t=>{
      if(sealed)assert.ok(existsSync(t.file))
      return !existsSync(t.file)||repeat&&unpack(t).row.choices.some(r=>r.result.win)
    })
    pending.sort((a,b)=>a.record.base.trace.length-b.record.base.trace.length)
    console.log({folder,pending:pending.length})
    if(pending.length)await batch(url,tag+(repeat?'repeat':'run'),pending,null,threads)
    const rows=jobs.map(t=>unpack(t).row)
    const summary={plan:key,hash:digest(rows),stats:totals(rows)}
    write(folder,'rows',rows,sealed)
    write(folder,'summary',summary,sealed)
    console.log(JSON.stringify(summary))
    return {...db,rows,summary}
  }finally{release()}
}
if(isMainThread&&import.meta.main){
  const {values:o}=parseArgs({options:{threads:{type:'string'},window:{type:'string'},
    verify:{type:'boolean'},repeat:{type:'boolean'}}})
  await run({...o,threads:Number(o.threads??4)})
}
