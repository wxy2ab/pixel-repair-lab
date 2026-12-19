// Read the SEARCH ledgers only. No game engine, replay, fit or independent fixtures.
// Import each root from its producer: directory timestamps do not identify a resumed revision.
import assert from 'node:assert/strict'
import {existsSync,readdirSync,statSync} from 'node:fs'
import {basename,join} from 'node:path'
import {alive,get,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {progress,warnings} from './mistvale-evolution-inlet-lance-harbor-report.mjs'
import {root as control,has,start,limit} from './mistvale-evolution-inlet-lance-control.mjs'
import {root as data,plan as input} from './mistvale-evolution-inlet-lance-merlin-data.mjs'
import * as school from './mistvale-evolution-inlet-lance-merlin-school.mjs'
import * as arena from './mistvale-evolution-inlet-lance-merlin-arena.mjs'
import * as depth from './mistvale-evolution-inlet-lance-merlin-depth.mjs'
import * as cadence from './mistvale-evolution-inlet-lance-merlin-cadence.mjs'
import {summary} from './mistvale-evolution-inlet-lance-merlin-learn.mjs'
import {unique} from './mistvale-evolution-inlet-lance-merlin-route.mjs'
import * as search from './mistvale-evolution-inlet-lance-merlin-search.mjs'
import * as halt from './mistvale-evolution-inlet-lance-merlin-halt-learn.mjs'

const eq=assert.deepEqual,{begin,step,hold}=school.plan
const keys=(name,first,last,stride=1)=>Array.from({length:1+(last-first)/stride},(_,k)=>name+'-'+(first+k*stride))
const through=keys('through',begin,limit,step),closed=keys('closed',arena.from,limit-1)
const boards=keys('closed',0,limit-1),travel=keys('travel',0,limit-1)
const dir=(d,j)=>join(d,'map-'+j)
const mtime=f=>statSync(f,{throwIfNoEntry:false})?.mtimeMs??null
const files=d=>new Set(existsSync(d)?readdirSync(d):[])
const when=(d,key)=>key?mtime(join(d,key+'.json')):null
const latest=(...dates)=>Math.max(...dates.map(t=>t??0))||null
const prefix=(keys,names)=>progress(keys,names,{})

export function status(keys,names,timing,requires){
  const {done}=prefix(keys,names)
  const inputs=done===keys.length?[]:requires(done)
  const missing=inputs.filter(x=>x.at==null).map(x=>x.key)
  const inputAt=missing.length?null:latest(...inputs.map(x=>x.at))
  return {...progress(keys,names,{...timing,inputAt}),missing}
}

// Inspect map receipts and their order, without decoding all move tensors.
function movement(names,count){
  if(count)eq(get(data,'plan'),input)
  const hashes=[],sizes=[0],seen=new Set()
  let up=digest(input)
  for(let j=0;j<count;j++){
    const t=get(data,boards[j])
    eq([t.j,t.chain],[j,up])
    assert.ok(names.has('moves-'+j+'.json')&&!seen.has(t.terrain)&&Number.isSafeInteger(t.size)&&t.size>=0)
    if(j>=start)eq(t.stamp,digest(get(control,boards[j])))
    seen.add(t.terrain)
    sizes.push(sizes[j]+t.size)
    hashes.push(up=digest(t))
  }
  return {sizes,hashes}
}
const score=tests=>({live:summary(tests.map(t=>t.live)),frozen:summary(tests.map(t=>t.frozen))})
const contact=({live,frozen})=>live.moves?{moves:live.moves,...live.table.contact3,
  frozenNetwork:frozen.table.contact3.network}:null
const challenger=({all,eligible})=>{
  const one=x=>x.moves?{moves:x.moves,...x.scores.contact3,rawIssues:x.rawIssues,
    correctedIssues:x.correctedIssues,inconsistent:x.inconsistent}:null
  return {all:one(all),eligible:one(eligible)}
}

export function checkpoints(kind,count,{sizes,hashes},load=get){
  const joint=kind==='cadence'
  assert.ok(joint||kind==='school')
  const {root,plan}=joint?cadence:school
  eq(load(root,'plan'),plan)
  let chain=digest(plan),previous=null,result=null,j=0
  const reports=[],future=[]
  for(const key of through.slice(0,count)){
    const t=load(root,key),n=Number(key.split('-')[1]),last=chain,up=hashes[n-1]
    assert.ok(up)
    const model=load(root,(joint?'policy-':'model-')+n),hash=digest(model)
    eq([t.n,t.previous,t.up,t.tests.length],[n,previous,up,n===begin?0:step])
    reports.push(...t.tests)
    for(const [i,row] of t.tests.entries()){
      const j=n-step+i,size=sizes[j+1]-sizes[j]
      if(joint)eq(row.all.moves,size)
      else eq([row.live.moves,row.frozen.moves],[size,size])
    }
    if(joint){
      for(;j<n;j++){
        const row=load(root,travel[j])
        eq([row.j,row.chain,row.up,row.costs.length],[j,chain,hashes[j],sizes[j+1]-sizes[j]])
        chain=digest(row)
      }
      const parent=load(school.root,key)
      eq([t.chain,t.last,t.parent,t.policy,parent.n,parent.up],[chain,last,digest(parent),hash,n,up])
      if(n-step>=144)future.push(...t.tests)
      eq([t.block,t.all,t.future],[t.tests,reports,future].map(cadence.aggregate))
      eq(t.all.all.moves,parent.all.live.moves)
      result={n,model:hash,contact3:challenger(t.all),after144:challenger(t.future),block:challenger(t.block)}
    }else{
      eq([t.chain,t.model,t.epoch,t.training,t.calibration],[chain,hash,model.net.epoch,sizes[n-hold],sizes[n]-sizes[n-hold]])
      eq([t.block,t.all],[score(t.tests),score(reports)])
      eq([t.all.live.moves,t.all.frozen.moves],Array(2).fill(sizes[n]-sizes[begin]))
      result={n,model:hash,net:digest(model.net),contact3:contact(t.all),block:contact(t.block),
        training:t.training,calibration:t.calibration,epoch:t.epoch}
    }
    previous=hash
    chain=digest(t)
    result.chain=chain
    result.forecastMaps=reports.length
    if(n===limit)eq(load(root,'summary'),{chain,up})
  }
  return result
}

export function panels(kind,count,load=get){
  const stopping=kind==='depth'
  assert.ok(stopping||kind==='arena')
  const {root,revision,totals}=stopping?depth:arena
  const plan=load(root,'plan'),parent=load(arena.root,'plan'),controls=load(control,'plan')
  eq([plan.revision,plan.split,plan.from,plan.limit],[revision,'search',arena.from,limit])
  eq([parent.revision,parent.split,parent.controls,parent.school,controls.revision,controls.split],
    [arena.revision,'search',digest(controls),digest(school.plan),basename(control),'search'])
  if(stopping)eq(plan.parent,digest(parent))
  const total=totals(),counts={},model=stopping?halt.create():search.create()
  let chain=digest(plan),previous=digest(parent),net
  for(let k=0;k<count;k++){
    const j=arena.from+k,tag=closed[k],d=dir(root,j),item=load(root,tag),ticket=load(d,'ticket')
    const a=stopping?load(arena.root,tag):item,r=a.record,{b,view,results,trials,seat}=r
    eq([item.j,item.chain,item.key,ticket.chain,ticket.j,ticket.seat],[j,chain,digest(ticket),chain,j,seat])
    eq([a.chain,a.j],[previous,j])
    previous=digest(a)
    if(stopping){
      const events=trials.follow?.events??[],p=halt.bid(model,r,events),{ys,extra}=item
      eq([item.up,ticket.up,ticket.model,ticket.p],[previous,previous,digest(model),p])
      eq([ys.length,ys[0],Object.keys(extra).sort()],[events.length+1,b,p.queue.map(String).sort()])
      if(events.length)eq([ys[1],ys.at(-1)],[results[r.selections[events[0].branch]],results.follow])
      for(const i of p.queue)eq(extra[i].next,events[i].offset)
      depth.collect(total,r,events,p,ys)
      halt.teach(model,r,events,p,ys)
    }else{
      const seal=load(control,tag),src=load(dir(control,j),'ticket'),rows=load(dir(control,j),'rows')
      const {m}=src,group=arena.versionFor(j),stamp=digest(seal),p=search.plan(model,view?.ctx,b)
      if(j===group){
        const snapshot=load(school.root,'model-'+group)
        eq(load(school.root,'through-'+group).model,digest(snapshot))
        net=digest(snapshot.net)
      }
      eq([seal.j,seal.ticket,seal.rows,r.players,r.goal,seat,b],[j,digest(src),digest(rows),m.players,m.config.victory,
        arena.rotate(counts,m),rows[seat].b])
      eq([a.stamp,ticket.stamp,ticket.i,ticket.group,ticket.net,ticket.policy,ticket.view,ticket.b,ticket.p],
        [stamp,stamp,m.i,group,net,digest(model),view,b,p])
      eq(r.selections,{auto:p.arm,cover:view?'cover':'keep',push:view?(view.ctx.both?'cover':'push'):'keep',
        follow:view?'follow':'keep'})
      eq([Object.keys(trials),Object.keys(results),results.keep],[p.queue,['keep',...p.queue],b])
      for(const arm of p.queue)eq(trials[arm].y,results[arm])
      eq(r.runs,{fixed:search.spend(b,results,view?unique(view.ctx):[]),learned:search.spend(b,results,p.queue)})
      arena.accumulate(total,r)
      search.update(model,view?.ctx,b,p,results)
    }
    eq(item.total,total)
    const expected=digest(model)
    eq([item[stopping?'model':'policy'],digest(load(d,'model'))],[expected,expected])
    chain=digest(item)
  }
  const hash=digest(model)
  if(count===closed.length)eq(load(root,'summary'),stopping?{chain,total,model:hash}:{chain,total,policy:hash,counts})
  return count?{lastMap:arena.from+count-1,model:hash,chain,total}:null
}

export function report(threshold=5400){
  assert.ok(Number.isFinite(threshold)&&threshold>0)
  const now=Date.now(),stages={},errors={}
  // Snapshot consumers first. A new upstream seal cannot invalidate a captured prefix.
  const names={depth:files(depth.root),arena:files(arena.root),cadence:files(cadence.root),
    school:files(school.root),data:files(data),control:files(control)}
  for(let j=0;j<start;j++)if(has(j))names.control.add(boards[j]+'.json')
  function count(keys,set){
    const {done,target,next,gaps}=prefix(keys,set)
    return {done,target,next,gaps}
  }
  const controls=count(boards,names.control),moves=count(boards,names.data),costs=count(travel,names.cadence)
  const inputAt=(name,d,key)=>({key:name+'/'+key,at:names[name].has(key+'.json')?when(d,key):null})
  function stage(name,d,keys,requires,extra){
    const set=names[name],{done}=prefix(keys,set),started=mtime(join(d,'trainer.pid'))
    let lastAt=latest(when(d,keys[done-1]),extra)
    if(keys===closed&&done<keys.length){
      const next=dir(d,arena.from+done)
      lastAt=latest(lastAt,when(next,'ticket'),mtime(join(next,'games')))
    }
    stages[name]={root:d,...status(keys,set,{alive:alive(d),stop:set.has('STOP'),now,threshold,started,lastAt},requires)}
  }
  stage('school',school.root,through,k=>[inputAt('control',control,boards[begin+k*step-1])],when(data,boards[moves.done-1]))
  stage('arena',arena.root,closed,k=>[inputAt('control',control,closed[k]),
    inputAt('school',school.root,'through-'+arena.versionFor(arena.from+k))])
  stage('depth',depth.root,closed,k=>[inputAt('arena',arena.root,closed[k])])
  stage('cadence',cadence.root,through,k=>[inputAt('school',school.root,through[k])],when(cadence.root,travel[costs.done-1]))
  const learned=stage=>stage.done?begin+(stage.done-1)*step:0
  const needed=stage=>stage.next?begin+stage.done*step:limit
  stages.school.controlsNeeded=Math.max(0,needed(stages.school)-controls.done)
  stages.cadence.schoolMapsNeeded=Math.max(0,needed(stages.cadence)-learned(stages.school))
  stages.arena.mapsReady=Math.max(0,Math.min(controls.done,learned(stages.school)+step)-arena.from-stages.arena.done)
  stages.depth.mapsReady=Math.max(0,stages.arena.done-stages.depth.done)
  const notices=warnings(stages)
  for(const [name,x] of Object.entries({controls,moves,costs}))if(x.gaps.length)notices.push(name+' missing '+x.gaps.join(','))
  if(names.control.has('STOP')&&controls.next)notices.push('control STOP')
  if(names.data.has('STOP'))notices.push('movement data STOP')
  function attempt(name,fn){
    try{return fn()}catch(e){errors[name]=e.message.slice(0,320);return null}
  }
  const rows=attempt('movement',()=>movement(names.data,moves.done)),results={}
  for(const name of ['school','cadence','arena','depth']){
    const {done}=stages[name]
    results[name]=attempt(name,()=>{
      if(!done&&!names[name].has('plan.json'))return null
      if(name==='school'||name==='cadence'){
        assert.ok(rows,'Missing verified movement receipts')
        return checkpoints(name,done,rows)
      }
      return panels(name,done)
    })
  }
  return {at:new Date(now).toISOString(),split:'search',stallAfterSec:threshold,warnings:notices,errors,
    scope:'Sealed SEARCH receipts and model hashes. Pre-refit Brier losses and paired terminal outcomes. No native replay.',
    upstream:{controls,moves,costs},stages,results}
}
if(import.meta.main){
  const result=report(Number(process.argv[2]??5400))
  console.log(JSON.stringify(result,null,2))
  if(Object.keys(result.errors).length||result.warnings.length)process.exitCode=1
}
