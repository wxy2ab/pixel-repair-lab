// Single sequential game process. The frozen manifest contains no labels.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {isDeepStrictEqual} from 'node:util'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {environment,version} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {get} from './mistvale-evolution-cairn-arena.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {opponent,runOne,validate} from './mistvale-evolution-tideline-base.mjs'
import {panel,original,windowOf,stats,collect} from './mistvale-evolution-inlet-foundry-run.mjs'
import {selection,dest} from './mistvale-evolution-inlet-mason-pick.mjs'
import {mason,sequence} from './mistvale-evolution-inlet-mason-policy.mjs'

const revision=version([...sources('mistvale-evolution-inlet-mason-run.mjs')])
const arms=Object.keys(sequence)
export function setup(){
  const fixed=selection()
  const manifest=get(fixed.dir,'plan')
  assert.equal(digest(manifest),fixed.key)
  const tasks=[],sample=[],stages=[]
  for(const {index,i,seat,link,w} of manifest.seats){
    const {b,tasks:all}=panel(index)
    stages.push(b)
    const t=all.find(t=>t.map.i===i&&t.seat===seat)
    assert.equal(t.ref.link,link)
    tasks.push({...t,w})
    sample.push([i,seat])
  }
  validate(tasks.map(t=>t.map),'search')
  const plan={revision,split:'search',engine:environment(),opponent,observer:'protectedView',
    selection:fixed.key,sequence,stages,tasks,useForWinRate:false}
  const key=digest(plan),dir=join(dest,key)
  return {plan,key,dir,sample}
}
export function audit(one,old,seat,w,arm){
  const d=one.data,log=collect(one,seat)
  const events=log.offers.filter(t=>t.changed)
  const cut=d.trace.findIndex((a,n)=>!isDeepStrictEqual(a,old.data.trace[n]))
  assert.deepEqual(d.trace.filter(t=>t[1]<=w.built),old.data.trace.filter(t=>t[1]<=w.built))
  if(events.length){
    assert.equal(cut,events[0].offset)
    assert.deepEqual(old.data.trace[cut],[seat,events[0].round,events[0].prior])
  }else assert.deepEqual(d.trace,old.data.trace)
  assert.equal(new Set(log.offers.map(t=>t.round)).size,log.offers.length)
  for(const e of log.offers){
    assert.equal(e.built,w.built)
    assert.equal(sequence[arm][e.round-w.built-1],e.target)
    assert.deepEqual(d.trace[e.offset],[seat,e.round,e.changed?e.action:e.prior])
    if(e.changed){
      assert.ok(e.cost&&e.alternative&&!e.already)
      assert.notDeepEqual(e.prior,e.action)
    }
  }
  const injected=one.orders[seat].filter(t=>t.stage==='command/investment')
  assert.deepEqual(injected.map(t=>t.offset),events.map(t=>t.offset))
  const steps=sequence[arm].map((target,j)=>{
    const round=w.built+1+j,op=target==='hall'?'upgrade':'build'
    const e=log.offers.find(t=>t.round===round)
    const action=log.ledger.find(t=>t.round===round&&t.action.kind==='economy'&&t.action.op===op&&t.action.type===target)
    const changed=!!e?.changed
    if(changed)assert.equal(e.offset,action.offset)
    return {round,target,executed:!!action,offset:action?.offset??null,changed,
      status:changed?'swapped':action?'natural':!e?'no-slot':'unavailable',from:e?.prior.op??null}
  })
  return {...log,steps,cut,complete:steps.every(t=>t.executed)}
}
function actionLog(d,seat){
  return d.trace.flatMap(([k,r,a],offset)=>k===seat&&r>=6&&r<=9&&
    ['bond','economy','hireHero','recruit'].includes(a.kind)?[{offset,r,...a}]:[])
}
export function summarize(rows){
  const totals={}
  for(const k of ['caravan',...arms]){
    const n=f=>rows.filter(t=>f(t[k],t)).length
    totals[k]={wins:n(x=>x.result.win),timeouts:n(x=>x.result.timeout),gained:n((x,t)=>x.result.win&&!t.caravan.result.win),
      lost:n((x,t)=>!x.result.win&&t.caravan.result.win),changed:n((x,t)=>x.result.hash!==t.caravan.result.hash)}
    if(k!=='caravan')Object.assign(totals[k],{full:n(x=>x.complete),
      first:n(x=>x.steps[0].changed),second:n(x=>x.steps[1].changed),
      replacesBuy:n(x=>x.steps.some(s=>s.changed&&s.from==='buy')),novel:n(x=>x.same.length===0)})
  }
  const baseLoss=t=>!Object.values(t.old).some(v=>v.win)
  return {totals,unique:rows.reduce((n,t)=>n+new Set([t.caravan,t.hallFirst,t.quarryFirst].map(x=>x.result.hash)).size,0),
    uncovered:rows.filter(baseLoss).length,rescued:rows.filter(t=>baseLoss(t)&&arms.some(k=>t[k].result.win)).map(t=>[t.i,t.seat])}
}
if(import.meta.main){
  const {plan,key,dir,sample}=setup(),verify=process.argv.includes('--verify')||existsSync(join(dir,'summary.json'))
  const release=verify?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,verify)
    console.log(JSON.stringify({key,sample}))
    const M=native()
    installKnownForts(M)
    const mask=protectedView(M),rows=[]
    let commands=0
    for(const t of plan.tasks){
      const {map,seat,old,group,combat,w}=t,ref=original(t)
      assert.deepEqual(windowOf(ref,seat),w)
      const row={i:map.i,index:map.index,seat,group,old,caravan:{...stats(ref.data,seat),orders:actionLog(ref.data,seat)}}
      for(const arm of arms){
        const play=(M,ctx,base,record)=>mason(M,ctx,base,record,arm)
        const {one,link,receipt}=runOne(M,mask,map,seat,arm,dir,key,play,verify,false)
        const d=one.data
        assert.deepEqual([d.combat,d.repairs,receipt.hash,receipt.n],[combat,[],d.hash,d.trace.length])
        const extra=audit(one,ref,seat,w,arm)
        const same=Object.keys(old).filter(k=>old[k].hash===d.hash)
        row[arm]={arm,key,link,same,...stats(d,seat),...extra,orders:actionLog(d,seat)}
        commands+=d.trace.length
        console.log(JSON.stringify([map.i,seat,arm,row[arm].result.win,row.caravan.result.win,
          extra.steps.map(s=>s.status+'-'+s.from),d.trace.length]))
      }
      rows.push(row)
      write(dir,'seat-'+map.i+'-'+seat,row,verify)
    }
    const summary={key,hash:digest(rows),attempts:2*rows.length,commands,repairs:0,useForWinRate:false,...summarize(rows)}
    write(dir,'rows',rows,verify)
    write(dir,'summary',summary,verify)
    console.log(JSON.stringify(summary))
  }finally{release()}
}
