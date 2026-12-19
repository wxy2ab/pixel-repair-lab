// Reconstruct each observation on the current command boundary. If the
// second decision never occurs the original staged game is the exact
// counterfactual. Otherwise rerun from the opening with the new response.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {packed,compress,version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {scan} from './mistvale-evolution-fork-source.mjs'
import {match,check} from './mistvale-evolution-rendezvous-play.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {local} from './mistvale-evolution-maneuver-stage.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {setup as panel,book,home,input,parent} from './mistvale-evolution-council-games.mjs'
import {describe,situation,council} from './mistvale-evolution-council-policy.mjs'

const url=new URL(import.meta.url)
const revision=version([url.href,...['council-games','council-policy','maneuver-stage','fork-source','race-view']
  .map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='council-response/'+revision
export function setup(indices){
  const source=panel(indices)
  const plan={source:source.key,revision}
  const key=digest(plan),dir=join(home,'response',key)
  const tasks=source.tasks.map(t=>({t,key:digest([key,t.key]),file:join(dir,'games',t.i+'-'+t.seat+'.json.gz')}))
  return {key,dir,tasks,plan,source}
}
export function occasions(M,proof,base,log){
  const decisions=[]
  const turn=log.find(f=>f.commands.length),event=base.events[0]
  if(!event)return decisions
  const issued=new Map(base.events.map(t=>[t.offset,t]))
  let held=[],last,waiting=false,settled=false
  const kinds=[...new Set(base.trace.map(t=>t[2].kind))]
  scan({proof,base:{...base,win:base.result.winner===proof.row.seat}},({view:v,offset,action,round,first})=>{
    if(decisions.length===2||round>30)return
    if(first){
      held=[];last=null;waiting=false
      if(round>=4&&local(M,v))settled=true
    }
    if(offset<event.offset)return
    if(offset===event.offset){
      assert.ok(first)
      const {offset:ignored,...proposal}=event
      decisions.push({kind:'adopt',round,offset,fields:describe(M,v,event,turn.teams),proposal,accepted:true})
    }else if(!settled){
      const option=situation(M,v,held,last,waiting)
      waiting=!!option?.defer
      if(option?.event)decisions.push({kind:'alert',round,offset,fields:describe(M,v,option.event),
        proposal:option.event,accepted:true})
    }
    if(issued.get(offset)?.stage==='deploy')held.push({round,id:action.id})
    last=action
  },kinds)
  assert.ok(decisions.length)
  return decisions
}
export function replay(M,source,model){
  const {proof,env}=source,seen=[]
  let offset=0
  const data=match(M,proof,ctx=>{
    const play=council(M,parent(ctx,env.config.policy),model,t=>seen.push({...t,offset}))
    return v=>{
      const driver=play(v)
      return {next(s){
        const a=driver.next(s)
        offset++
        return a
      }}
    }
  })
  // Controller callback counts only its own orders. Translate to absolute
  // offsets afterwards, away from the policy.
  const steps=[]
  data.trace.forEach(([k],j)=>{if(k===proof.row.seat)steps.push(j)})
  for(const t of seen)t.offset=steps[t.offset]
  return {data,seen}
}
function simulate(M,get,model,task,repeat){
  const {t,file,key}=task,source=get(t),{proof}=source
  const {data:base,log,link:parent}=packed(t.file)
  assert.equal(parent,digest([t.key,proof,base,log]))
  const decisions=occasions(M,proof,base,log)
  let data=null
  if(decisions.length===2){
    const undo=installKnownForts(M)
    try{
      const result=replay(M,source,model)
      assert.deepEqual(result.seen,decisions)
      data=result.data
    }finally{undo()}
  }
  const link=digest([key,parent,decisions,data])
  if(repeat)assert.equal(packed(file).link,link)
  else{assert.ok(!existsSync(file));compress(file,{parent,decisions,data,link})}
  return inspect(task,source).link
}
export function inspect({t,file,key},{proof}){
  const {parent,decisions,data,link}=packed(file)
  const {data:base,link:prev,log}=packed(t.file)
  assert.equal(parent,prev)
  assert.equal(prev,digest([t.key,proof,base,log]))
  assert.equal(link,digest([key,parent,decisions,data]))
  assert.equal(decisions.length===2,!!data)
  assert.equal(decisions.length>0,!!base.events.length)
  const staged=terminal(base,t.seat)
  let changed=false
  if(data){
    const pivot=decisions[1]
    assert.equal(pivot.kind,'alert')
    const n=pivot.offset
    assert.equal(traceHash(base.trace.slice(0,n)),traceHash(data.trace.slice(0,n)))
    assert.deepEqual(data.trace[n],[t.seat,pivot.round,pivot.proposal.action])
    changed=data.hash!==base.hash
  }
  const response=data?check({proof,base},data):staged
  return {i:t.i,seat:t.seat,link,parent,decisions,staged,response,changed,
    guards:data?.events.filter(e=>e.stage==='guard').length??0}
}
if(workerData?.startsWith?.(tag)){
  const M=runtime(),get=input(),repeat=workerData.endsWith('/repeat')
  const model={intent:frozen().model.x,adopt:true,alert:true}
  if(!repeat)installRankCache(M)
  await batch(url,workerData,null,task=>simulate(M,get,model,task,repeat))
}
export function ledger(db){
  const {dir,key,source,plan}=db
  write(dir,'plan',plan,true)
  const summary=read(join(dir,'summary.json')),rows=read(join(dir,'rows.json'))
  const a=book(source)
  assert.equal(summary.key,key)
  assert.equal(summary.hash,digest(rows))
  assert.equal(summary.parent,digest(a.summary))
  assert.equal(rows.length,a.rows.length)
  const pairs=rows.map((t,i)=>{
    const r=a.rows[i]
    assert.equal(t.parent,r.link)
    assert.deepEqual(r.results.staged,t.staged)
    return {...r,decisions:t.decisions,guards:t.guards,results:{...r.results,response:t.response}}
  })
  return {rows:pairs,summary}
}
export async function run({threads=2,verify=false,repeat=false,indices,partial=false}={}){
  assert.ok(Number.isInteger(threads)&&threads>=1&&threads<=6)
  if(repeat)assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const db=setup(indices),{key,tasks,plan,dir,source}=db
  const sealed=verify||repeat||existsSync(join(dir,'summary.json'))
  const release=sealed?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,sealed)
    const before=repeat?ledger(db).rows:null
    const todo=tasks.filter(({t,file},j)=>{
      if(sealed)assert.ok(existsSync(file))
      if(repeat)return before[j].results.staged.win!==before[j].results.response.win
      if(partial&&!existsSync(t.file))return false
      return !existsSync(file)
    })
    console.log(JSON.stringify({dir,remaining:todo.length}))
    if(todo.length)await batch(url,tag+(repeat?'/repeat':'/play'),todo,null,threads)
    if(partial)return
    const get=input(),control=book(source)
    const rows=tasks.map(t=>inspect(t,get(t.t)))
    const summary={key,parent:digest(control.summary),hash:digest(rows),n:rows.length,
      changed:rows.filter(t=>t.changed).length,trigger:rows.filter(t=>t.decisions.length>1).length,
      guards:rows.reduce((s,t)=>s+t.guards,0),gains:rows.filter(t=>!t.staged.win&&t.response.win).length,
      losses:rows.filter(t=>t.staged.win&&!t.response.win).length}
    write(dir,'rows',rows,sealed)
    write(dir,'summary',summary,sealed)
    ledger(db)
    if(repeat)write(dir,'repeated',{summary:digest(summary),n:todo.length},existsSync(join(dir,'repeated.json')))
    console.log(JSON.stringify(summary))
    return {db,rows,summary}
  }finally{release()}
}
if(import.meta.main&&isMainThread){
  const {values:v}=parseArgs({options:{threads:{type:'string'},verify:{type:'boolean'},repeat:{type:'boolean'},
    indices:{type:'string'},partial:{type:'boolean'}}})
  await run({...v,threads:Number(v.threads??2),indices:v.indices?.split(',').map(Number)})
}
