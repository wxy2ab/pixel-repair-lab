// Read-only SEARCH checkpoints. Independent games expose counts only.
import assert from 'node:assert/strict'
import {existsSync,readdirSync,statSync} from 'node:fs'
import {basename,join} from 'node:path'
import {home,alive,get,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {progress,warnings,independent} from './mistvale-evolution-inlet-lance-harbor-report.mjs'
import {root as pair} from './mistvale-evolution-inlet-lance-pair-direct.mjs'
import {rotate,root as fill} from './mistvale-evolution-inlet-lance-harbor-fill.mjs'
import {prepare,opening,close} from './mistvale-evolution-inlet-lance-kestrel-choice.mjs'
import {pins,strong,weights} from './mistvale-evolution-inlet-lance-kestrel-source.mjs'
import {root as study} from './mistvale-evolution-inlet-lance-kestrel-study.mjs'
import {root as wave} from './mistvale-evolution-inlet-lance-kestrel-wave.mjs'
import {root as relay} from './mistvale-evolution-inlet-lance-kestrel-relay.mjs'
import {root as counter} from './mistvale-evolution-inlet-lance-kestrel-counter.mjs'
import {root as transfer} from './mistvale-evolution-inlet-lance-kestrel-transfer.mjs'
import {menu,initial} from './mistvale-evolution-inlet-lance-kestrel-policy.mjs'
import {create,order,tally,update} from './mistvale-evolution-inlet-lance-kestrel-trust.mjs'

const eq=assert.deepEqual
const paths={study,wave,relay,counter,transfer}
const modified=p=>statSync(p,{throwIfNoEntry:false})?.mtimeMs??null
const ready=(d,k)=>modified(join(d,k+'.json'))
const source=join(home,'lance-delay-study',pins.source),data=join(home,'lance-harbor-data',pins.data)
function input(k,j){
  if(k==='transfer')return ready(pair,'closed-'+j)
  if(k==='counter')return ready(relay,'through-'+j)
  if(k==='relay')return ready(wave,'through-'+j)
  const a=ready(data,'series-'+j),b=ready(source,'through-'+j)
  return a&&b?Math.max(a,b):null
}
function stage(k,now,threshold){
  const d=paths[k],first=k==='transfer'?96:10
  const keys=Array.from({length:k==='transfer'?264:21},(_,i)=>(k==='transfer'?'closed-':'through-')+(i+first))
  const files=new Set(existsSync(d)?readdirSync(d):[]),i=keys.findIndex(key=>!files.has(key+'.json'))
  return progress(keys,files,{now,threshold,alive:alive(d),stop:files.has('STOP'),
    started:modified(join(d,'trainer.pid')),lastAt:i===0?null:ready(d,keys[i<0?keys.length-1:i-1]),
    inputAt:i<0?null:input(k,first+i)})
}
// A different fallback in the common prefix is not a different route.
// Count by in-game divergence as well as by the time of the proposal.
export function windows(choices){
  const totals={proposals:0,openingRoutes:0,sharedStarts:0,sharedReverted:0,lateRevisions:0}
  for(const {b,a,last} of choices){
    assert.ok([b,a,last].every(k=>menu.includes(k)))
    eq(initial(a),initial(last))
    if(a!==b){
      totals.proposals++
      if(initial(b)!==initial(a))totals.openingRoutes++
      else{
        totals.sharedStarts++
        if(last===b)totals.sharedReverted++
      }
    }
    if(a!==last)totals.lateRevisions++
  }
  return totals
}
// How often each public signal could distinguish two positions. A zero
// in the immediate combat matrix does not imply safety after movement.
export function signals(views){
  const out={}
  for(const field of ['x','now']){
    const t={samples:0,visible:0,danger:0,isolated:0,quickApproach:0,meetingCover:0}
    for(const v of views){
      if(!v[field])continue
      const {enemy_n,eta,matrix_danger,matrix_adverse,matrix_favorable,matrix_isolated,terrain_goodMeeting}=v[field]
      assert.ok([enemy_n,eta,matrix_danger,matrix_adverse,matrix_favorable,matrix_isolated,terrain_goodMeeting].every(Number.isFinite))
      t.samples++;t.visible+=+(enemy_n>0)
      t.danger+=+(matrix_danger>0||matrix_adverse>matrix_favorable)
      t.quickApproach+=+(enemy_n>0&&eta<3)
      t.isolated+=+(matrix_isolated>0)
      t.meetingCover+=+(terrain_goodMeeting>0)
    }
    out[field]=t
  }
  return out
}
function signalCoverage(j){
  const views=[]
  for(let i=0;i<27+j;i++){
    const tag=i<27?'grid-'+(184+i):'series-'+(i-26)
    const page=get(data,'views-'+tag)
    eq([page.length,digest(page)],[72,get(data,tag).views])
    views.push(...page.map(t=>t.view))
  }
  return signals(views)
}
function checkpoint(k,j){
  const d=paths[k],plan=get(d,'plan'),s=get(d,'through-'+j),tag='series-'+j,page=get(d,tag)
  eq([plan.split,plan.revision,s.j,s.chain,page.tag],['search',basename(d),j,digest(page),tag])
  if(k==='counter'){
    const prev=get(relay,'through-'+j),ticket=get(d,'commit-'+tag)
    eq([plan.relay,plan.wave,page.up,s.up,page.ticket,ticket.chain,page.model,s.model,page.blocks.length],
      [digest(get(relay,'plan')),digest(get(wave,'plan')),prev.chain,prev.chain,digest(ticket),page.chain,
        digest(get(d,'policy-'+j)),page.model,6])
    if(j>10)eq([page.chain,ticket.before],[get(d,'through-'+(j-1)).chain,get(d,'through-'+(j-1)).model])
    const out={}
    for(const kind of ['standard','targeted']){
      const q=j<12?s.page[kind]:s.future[kind]
      eq(q.seats,72*Math.max(j-11,1))
      eq(q.selected,q.keep+q.gain-q.lost)
      eq(q.selected,q.raw+q.saved-q.missed)
      assert.ok(q.spent<=q.cap&&q.rescued<=q.possible)
      const {cap,seats,raw,selected,keep,saved,missed,possible,rescued,earlyLearned,earlyChanges}=q
      out[kind]={cap,seats,raw,selected,keep,saved,missed,possible,rescued,earlyLearned,earlyChanges}
    }
    eq(out.standard.cap,out.targeted.cap)
    const choices=[]
    for(let i=j<12?j:12;i<=j;i++){
      const tag='series-'+i,c=get(d,'commit-'+tag),s=get(d,tag)
      eq([digest(c),digest(s),c.choices.length],[s.ticket,get(d,'through-'+i).chain,72])
      choices.push(...c.choices)
    }
    const counts=windows(choices)
    eq([out.standard.earlyChanges,out.targeted.earlyChanges],[counts.proposals,counts.proposals])
    return {through:j,scope:j<12?'retrospective page':'since 12',windows:counts,...out}
  }
  const student=get(d,'policy-'+j)
  eq(s.policy,digest(student))
  const key={study:'search',wave:'optimizer',relay:'reservoir'}[k]
  eq(digest(get(d,key+'-'+j)),k==='study'?s.search:s.optimizer)
  const p=get(d,'commit-'+tag)
  eq(k==='study'?page.choice:page.pre,digest(p))
  if(j>10)eq(p.chain,get(d,'through-'+(j-1)).chain)
  let chain=p.chain
  if(k==='study'){
    eq(page.batch,digest(get(d,'scores-'+tag)))
    eq(page.evidence,digest(get(d,'data-'+tag)))
  }else{
    for(let i=0;i<6;i++){
      const id=tag+'-'+i,b=get(d,'closed-'+id)
      eq(b.chain,chain)
      if(k==='relay')eq(b.up,digest(get(wave,'closed-'+id)))
      else eq(b.ticket,digest(get(d,'offer-'+id)))
      chain=digest(b)
    }
    eq(page.policy,s.policy)
    if(k==='relay')eq([page.up,s.up,plan.upstream],[s.up,get(wave,'through-'+j).chain,digest(get(wave,'plan'))])
  }
  eq(page.chain,chain)
  const f=s.future?.all
  let future=null
  if(j>10){
    const play=f.play??f.matches??f,live=k==='relay'?play.live:play.auto
    eq(live.n,(j-10)*72)
    const search=k==='relay'?f.auto:f.search[k==='study'?'adaptive':'auto']
    assert.ok(search.spent<=search.cap)
    future={seats:live.n,wins:live.wins,keep:(play.hold??play.keep).wins,lost:live.lost,hits:search.hits,
      again:search.again,cap:search.cap,spent:search.spent}
    if(k==='study')future.base=play.base.wins
    if(k==='relay'){
      eq([f.local.cap,f.prior.cap],[search.cap,search.cap])
      future.local=f.local.hits;future.prior=f.prior.hits
    }
  }
  return {through:j,labels:s.labels,future}
}
function replay(policy){
  const map=weights(),state=create()
  function predict(view,b){
    const {c,incumbent}=view,ctx=prepare(map,view),method=policy.active[c.n]
    const first=opening(policy,view,ctx,method),arm=close(policy,view,first,method)
    const queue=order(state,c,b,incumbent,ctx.pred,first)
    return {first,arm,queue,method}
  }
  for(const {view,results} of strong()){
    const {first,arm,queue}=predict(view,results[view.incumbent])
    update(state,view.c,view.incumbent,first,arm,results,queue)
  }
  return {state,predict}
}
export function rolling(n,load=get,initialize=replay){
  assert.ok(Number.isInteger(n)&&n>=0&&n<=264)
  const plan=load(transfer,'plan')
  eq([plan.revision,plan.split,plan.start,plan.limit,plan.parent,plan.player],
    [basename(transfer),'search',96,360,digest(load(pair,'plan')),digest(load(relay,'policy-10'))])
  const {state,predict}=initialize(load(relay,'policy-10')),old=load(fill,'summary')
  eq([digest(state),digest(old)],[plan.warm,plan.prior])
  let chain=digest(plan),model=plan.warm,rotation=old.counts,up=digest(load(pair,'closed-95'))
  const counts={seats:0,keep:0,direct:0,auto:0,accepted:0,fresh:0,reused:0,fixed:0,learned:0,orders:0}
  const changes={gained:0,lost:0,prevented:0,missed:0}
  for(let j=96;j<96+n;j++){
    const key='closed-'+j,s=load(transfer,key),parent=load(pair,key),r=s.result
    eq([s.j,s.chain,s.up,s.stamp,!!r],[j,chain,digest(parent),parent.stamp,s.seat!==null])
    eq([parent.j,parent.chain,!!parent.data],[j,up,!!r])
    up=s.up
    if(r){
      const origin=load(join(pair,'map-'+j),'ticket')
      eq([digest(origin),origin.chain,origin.stamp],[parent.data.key,parent.chain,parent.stamp])
      const next=rotate(rotation,origin.m)
      eq(s.seat,next.seat)
      rotation=next.counts
      const folder=join(transfer,'map-'+j),ticket=load(folder,'ticket'),panel=load(folder,'panel')
      const {view,ys,proof}=panel,b=ys[view.incumbent]
      eq([digest(ticket),digest(panel),ticket.j,ticket.seat,ticket.stamp,ticket.up,ticket.chain,ticket.policy],
        [r.ticket,r.panel,j,s.seat,s.stamp,s.up,chain,model])
      eq([ticket.first,ticket.accept,r.prior,r.b,r.trial,r.selected],
        [r.first,r.accept,view.incumbent,b,ys[r.arm],r.accept?r.trial:b])
      const {c,x,incumbent}=origin.views[s.seat]
      eq([view.c,view.x,view.incumbent],[c,x,incumbent])
      const p=predict(view,b)
      eq([p.first,p.arm,p.queue,p.method],[r.first,r.arm,ticket.queue,ticket.method])
      const a=tally(state,view,ticket.first,r.arm,ys,ticket.queue)
      eq([a.accept,a.attempts],[ticket.accept,r.attempts])
      update(state,view.c,r.prior,ticket.first,r.arm,ys,ticket.queue)
      eq(digest(state),s.model)
      eq(load(folder,'model'),state)
      model=s.model
      counts.seats++;counts.keep+=+b.win;counts.direct+=+r.trial.win;counts.auto+=+r.selected.win
      counts.accepted+=+(r.accept&&r.arm!==r.prior)
      for(const arm of menu){
        const {origin}=proof[arm]
        if(arm===r.prior)eq(origin,'control')
        else if(origin==='fresh'){counts.fresh++;counts.orders+=ys[arm].actions}
        else{eq(origin,'prior');counts.reused++}
      }
      for(const k of ['fixed','learned'])counts[k]+=+(r.attempts[k].hits>0)
      changes.gained+=+(!b.win&&r.selected.win)
      changes.lost+=+(b.win&&!r.selected.win)
      changes.prevented+=+(r.selected.win&&!r.trial.win)
      changes.missed+=+(!r.selected.win&&r.trial.win)
    }
    eq([s.model,s.totals,s.counts],[model,counts,rotation])
    chain=digest(s)
  }
  if(n===264)eq(load(transfer,'summary'),{chain,totals:counts,counts:load(transfer,'closed-359').counts,policy:model})
  return {maps:n,...counts,...changes,dry:state?.dry,rotations:state?.rotations}
}
export function report(threshold=5400){
  assert.ok(Number.isSafeInteger(threshold)&&threshold>0)
  const now=Date.now(),stages={},results={},errors={}
  for(const k of Object.keys(paths)){
    const t=stage(k,now,threshold)
    stages[k]=t
    if(t.done)try{results[k]=k==='transfer'?rolling(t.done):checkpoint(k,t.done+9)}
    catch(e){errors[k]=e.message.slice(0,250)}
  }
  if(results.relay)try{results.signals=signalCoverage(results.relay.through)}
  catch(e){errors.signals=e.message.slice(0,250)}
  const arena=independent()
  return {at:new Date(now).toISOString(),split:'search',warnings:warnings(stages,arena),errors,arena,results,stages}
}
if(import.meta.main){
  const r=report(Number(process.argv[2]??5400))
  console.log(JSON.stringify(r,null,2))
  if(Object.keys(r.errors).length||r.warnings.length)process.exitCode=1
}
