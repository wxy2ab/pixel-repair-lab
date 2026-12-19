// Read-only SEARCH telemetry. The independent arena exposes status() only.
import assert from 'node:assert/strict'
import {existsSync,readdirSync,statSync} from 'node:fs'
import {join} from 'node:path'
import {home,get,alive,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as series} from './mistvale-evolution-inlet-shoal-series.mjs'
import {root as boards} from './mistvale-evolution-inlet-shoal-board-stream.mjs'
import {root as forecast} from './mistvale-evolution-inlet-shoal-forecast.mjs'
import {root as round5} from './mistvale-evolution-inlet-lance-round5.mjs'
import {root as coach} from './mistvale-evolution-inlet-lance-delay-coach.mjs'
import {root as delay} from './mistvale-evolution-inlet-lance-delay-study.mjs'
import {root as data} from './mistvale-evolution-inlet-lance-harbor-data.mjs'
import {root as study} from './mistvale-evolution-inlet-lance-harbor-study.mjs'
import {root as shadow,name} from './mistvale-evolution-inlet-lance-harbor-shadow.mjs'
import {root as evaluation,plan as evaluationPlan} from './mistvale-evolution-inlet-lance-harbor-eval.mjs'
import {root as fill,limit,order,route} from './mistvale-evolution-inlet-lance-harbor-fill.mjs'
import {root as cycle,summarize,revision} from './mistvale-evolution-inlet-lance-harbor-cycle.mjs'
import {status as arenaStatus} from './mistvale-evolution-inlet-lance-harbor-arena.mjs'

import {root as strong,revision as strongRevision,compare} from './mistvale-evolution-inlet-lance-harbor-strong.mjs'
import {lanes} from './mistvale-evolution-inlet-lance-harbor-strong-samples.mjs'

const eq=assert.deepEqual
const range=(first,n,step=1)=>Array.from({length:Math.ceil((n-first)/step)},(_,k)=>first+k*step)
const tags=(prefix,a,b)=>range(a,b+1).map(k=>prefix+k)
const file=(d,k)=>join(d,k+'.json')
const modified=path=>statSync(path,{throwIfNoEntry:false})?.mtimeMs??null
const ready=(d,k)=>modified(file(d,k))
const stop=d=>existsSync(join(d,'STOP'))
const through=tags('through-',9,30),closed=tags('closed-',0,limit-1)
const pages=range(0,57).map(name)
const all=(...times)=>times.includes(null)?null:Math.max(...times)

// A gap means an actual later seal exists in this SAME stream. A locked
// worker waiting for its next upstream page must not be marked stalled.
export function progress(keys,files,{alive,stop,now,threshold,started,lastAt,inputAt}){
  const present=keys.map(k=>files.has(k+'.json'))
  const done=present.indexOf(false)<0?keys.length:present.indexOf(false)
  const gaps=keys.slice(0,present.lastIndexOf(true)+1).filter((_,i)=>!present[i])
  const age=t=>t==null?null:Math.max(0,Math.floor((now-t)/1000))
  const idle=age(Math.max(started??0,lastAt??0,inputAt??0)||null)
  const state=stop?'STOP':gaps.length?'gap':done===keys.length?'complete':!alive?'inactive':
    inputAt==null?'waiting':idle!==null&&idle>=threshold?'stalled':'running'
  return {alive,stop,state,done,target:keys.length,last:keys[done-1]??null,next:keys[done]??null,
    ageSec:age(lastAt),readyIdleSec:inputAt==null?null:idle,gaps}
}

export function cycleStats(n,load=(d,k)=>get(d,k)){
  assert.ok(Number.isInteger(n)&&n>=0&&n<=limit)
  if(!n)return null
  const p=load(cycle,'plan'),f=load(fill,'plan')
  eq([p.revision,p.split,p.source,f.split,p.limit],[revision,'search',digest(f),'search',limit])
  const rows=[]
  let chain=digest(p),parent=digest(f),hash
  for(let i=0;i<n;i++){
    const s=load(cycle,'closed-'+i),u=load(fill,'closed-'+i)
    eq([u.chain,u.idx,u.j,s.chain,s.i,s.j,s.stamp,s.terrain,!!s.body],
      [parent,i,order[i],chain,i,u.j,digest(u),u.terrain,u.seat!==null])
    if(s.body){
      const t=load(cycle,'commit-'+i),r=load(cycle,'sample-'+i)
      eq([digest(t),digest(r),t.chain,t.i,t.j,r.j,t.seat,r.seat,r.terrain,r.routes],
        [s.body.ticket,s.body.row,chain,i,u.j,u.j,u.seat,u.seat,u.terrain,t.routes])
      if(hash)eq(t.prior,hash)
      eq(r.runs.prior.cap,r.runs.conditional.cap)
      for(const q of Object.values(r.runs))assert.ok(q.spent>=0&&q.spent<=q.cap)
      rows.push(r)
    }else if(hash)eq(s.hash,hash)
    eq(s.total,summarize(rows))
    hash=s.hash;chain=digest(s);parent=digest(u)
  }
  return {maps:n,...summarize(rows)}
}

// through-9 is retrospective. Only later contains new SEARCH pages,
// where frozen uses the policy from 9 and auto can change between pages.
export function evalStats(last,load=k=>get(evaluation,k)){
  if(last<9)return null
  assert.ok(Number.isInteger(last)&&last<=30)
  eq(load('plan'),evaluationPlan)
  const plan=digest(evaluationPlan)
  let chain=plan,reference,latest
  for(let k=0;k<27+last;k++){
    const tag=name(k),page=load(tag)
    eq([page.tag,page.chain],[tag,chain])
    chain=digest(page)
    if(k<35)continue
    const b=k-26,t=load('through-'+b)
    eq([t.b,t.plan,t.chain,t.policy,t.stats.seats],[b,plan,chain,page.next,1080])
    if(b===9){eq(t.later,null);reference=t}
    else{
      eq(t.stats,reference.stats)
      eq(t.later.seats,72*(b-9))
      assert.ok(t.later.live.auto&&t.later.live.frozen)
    }
    if(b===9||b===last){
      const policy=load('policy-'+b)
      eq([t.policy,t.leader],[digest(policy),policy.pick])
    }
    latest=t
  }
  const live=latest.later?.live
  const autoMinusFrozen9=live?{wins:live.auto.wins-live.frozen.wins,
    timeouts:live.auto.timeouts-live.frozen.timeouts,extraLoss:live.auto.extraLoss-live.frozen.extraLoss}:null
  return {through:last,leader9:reference.leader,leader:latest.leader,autoMinusFrozen9,
    retrospective9:reference.stats,later:latest.later,fidelity:latest.audit}
}
export function independent(status=arenaStatus){
  const {alive,stop,done,maps,games,required,complete}=status()
  return {alive,stop,done,maps,games,required,complete}
}
export function warnings(stages,arena){
  const out=[]
  for(const [k,t] of Object.entries(stages)){
    if(t.stop)out.push(k+' STOP')
    if(t.gaps.length)out.push(k+' missing '+t.gaps.join(','))
    if(!t.stop&&!t.alive&&t.next)out.push(k+' inactive')
    if(t.state==='stalled')out.push(k+' stalled '+t.readyIdleSec+'s')
  }
  if(arena?.stop)out.push('arena STOP')
  else if(arena&&!arena.alive&&!arena.complete)out.push('arena inactive')
  return out
}
export function strongStats(lane,n,load=get){
  const {name,start,end,d}=lane,out=join(strong,name)
  assert.ok(Number.isInteger(n)&&n>=0&&n<=end-start)
  if(!n)return null
  const plan=load(out,'plan'),parent=load(d,'plan')
  eq([plan.revision,plan.split,plan.upstream,plan.lane,plan.first,plan.end,parent.split],
    [strongRevision,'search',digest(parent),name,start,end,'search'])
  let chain=digest(plan),before=plan.initial,previous=digest(parent),last
  const all=[]
  for(let i=start;i<start+n;i++){
    const k='closed-'+i,s=load(out,k),p=load(d,k)
    eq([s.i,s.j,s.stamp,s.chain,p.chain],[i,p.j,digest(p),chain,previous])
    if(s.record){
      const folder=join(out,'map-'+s.j),rows=load(folder,'rows'),ticket=load(folder,'ticket')
      const commit=load(folder,'commit')
      eq([digest(rows),digest(ticket),digest(commit),commit.before,commit.chain,commit.i,commit.j,commit.stamp],
        [s.record.rows,s.record.key,ticket.commit,before,chain,i,s.j,s.stamp])
      eq(rows.map(r=>[r.j,r.seat,r.live]),commit.plans.map(r=>[s.j,r.seat,r.live]))
      all.push(...rows)
      last={folder,model:s.record.model}
    }else eq(s.after,before)
    before=s.after;chain=digest(s);previous=s.stamp
  }
  if(last)eq(digest(load(last.folder,'model')),last.model)
  const total=compare(all)
  eq(total,load(out,'closed-'+(start+n-1)).total)
  return {maps:n,chain,...total}
}
// Count only choices available from the same decision point. A completed
// future can reveal a missed opportunity, never decide a live action.
export function opportunities(rows){
  let eligible=0,losses=0,noRescue=0,recovered=0,kept=0,wrong=0,forcedRescue=0,forcedLost=0,lost=0
  const arms=['base','guild','line']
  let openingOnly=0,unresolved=0
  for(const {routes,choices,outcomes:y} of rows){
    if(!choices.both)continue
    const b=routes.keep,v=routes.both,a=choices.both
    assert.ok([b,v,a].every(k=>arms.includes(k))&&a!==b&&arms.every(k=>typeof y[k]?.win==='boolean'))
    eligible++
    if(y[b].win){
      lost+=+!y[v].win
      forcedLost+=+!y[a].win
      continue
    }
    losses++
    forcedRescue+=+y[a].win
    if(!arms.some(k=>y[k].win)){
      noRescue++
      assert.ok(['caravan','foundry'].every(k=>typeof y[k]?.win==='boolean'))
      if(y.caravan.win||y.foundry.win)openingOnly++
      else unresolved++
    }else if(y[v].win)recovered++
    else if(v===b)kept++
    else wrong++
  }
  eq(noRescue+recovered+kept+wrong,losses)
  eq(openingOnly+unresolved,noRescue)
  return {seats:rows.length,eligible,losses,noRescue,openingOnly,unresolved,recovered,kept,wrong,lost,forcedRescue,forcedLost}
}
function diagnostic(b){
  if(b<9)return null
  const rows=range(21,27+b).map(k=>{
    const tag=name(k),t=get(evaluation,tag),data=get(evaluation,'rows-'+tag)
    eq([t.tag,t.rows,data.length],[tag,digest(data),72])
    return data
  })
  return {retrospective:opportunities(rows.slice(0,15).flat()),later:b>9?opportunities(rows.slice(15).flat()):null}
}
export function report(threshold=1800){
  assert.ok(Number.isSafeInteger(threshold)&&threshold>0)
  const now=Date.now(),stages={},errors={},cache=new Map()
  function stage(key,d,keys,input,owner=d){
    if(!cache.has(d))cache.set(d,new Set(existsSync(d)?readdirSync(d):[]))
    const files=cache.get(d),next=keys.findIndex(k=>!files.has(k+'.json'))
    const last=keys.at((next<0?keys.length:next)-1)
    const info=progress(keys,files,{now,threshold,alive:alive(owner),stop:stop(owner)||stop(d),
      started:modified(join(owner,'trainer.pid')),lastAt:next===0?null:ready(d,last),
      inputAt:next<0?null:input(next)})
    if(owner!==d)info.managedBy=owner===coach?'delay-coach':owner===study?'harbor-study':owner.split(/[\\/]/).at(-1)
    stages[key]=info
    return info
  }
  const source=get(series,'plan').provenance
  eq(source.split,'search')
  assert.match(source.variety,/^[a-f0-9]{64}$/)
  const raw=join(home,'variety',source.variety)
  stage('variety',raw,tags('map-',1,1080),()=>0)
  stage('series',series,tags('closed-',1,30),k=>ready(raw,'map-'+(36*(k+1))))
  for(const [key,d] of [['boards',boards],['round5',round5]])
    stage(key,d,tags('page-',1,30),k=>ready(series,'closed-'+(k+1)))
  stage('forecast',forecast,tags('closed-',1,30),k=>ready(boards,'page-'+(k+1)))
  stage('delay',delay,through,k=>all(ready(round5,'page-'+(k+9)),ready(forecast,'closed-'+(k+9))),coach)
  stage('data',data,pages,k=>ready(delay,'through-'+Math.max(9,k-26)),study)
  stage('study',study,through,k=>ready(data,'series-'+(9+k)))
  for(const parity of [0,1]){
    const indices=range(parity,57,2)
    stage('shadow'+parity,shadow,indices.map(name),k=>ready(data,name(indices[k])),join(shadow,'worker-'+parity+'-2'))
  }
  const ev=stage('eval',evaluation,through,k=>all(...pages.slice(0,36+k).map(tag=>ready(shadow,tag))))
  stage('fill',fill,closed,k=>{
    const {d,i}=route(k)
    return ready(d,'closed-'+i)
  })
  const cy=stage('cycle',cycle,closed,k=>ready(fill,closed[k]))
  const attempt=(key,f)=>{
    try{return f()}catch(e){errors[key]=e.message.slice(0,240);return null}
  }
  const training={}
  for(const lane of lanes){
    const d=join(strong,lane.name),keys=tags('closed-',lane.start,lane.end-1)
    const tag='strong-'+lane.name
    const t=stage(tag,d,keys,k=>ready(lane.d,keys[k]),strong)
    t.managedBy='harbor-strong'
    training[lane.name]=attempt(tag,()=>strongStats(lane,t.done))
  }
  const stats=attempt('cycle',()=>cycleStats(cy.done))
  const evaluationStats=attempt('eval',()=>evalStats(8+ev.done))
  const gaps=attempt('opportunities',()=>diagnostic(8+ev.done))
  const arena=attempt('arena',()=>independent())
  return {at:new Date(now).toISOString(),split:'search',stallAfterSec:threshold,
    warnings:warnings(stages,arena),errors,stages,strong:training,opportunities:gaps,cycle:stats,eval:evaluationStats,arena}
}
if(import.meta.main){
  const result=report(Number(process.argv[2]??1800))
  console.log(JSON.stringify(result,null,2))
  if(Object.keys(result.errors).length)process.exitCode=1
}
