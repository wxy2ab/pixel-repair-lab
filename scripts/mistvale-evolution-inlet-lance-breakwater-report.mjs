// Bounded, read-only supervision. Never read any independent outcome.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {readdirSync,existsSync,statSync} from 'node:fs'
import {actions} from './mistvale-evolution-inlet-ferry-lineup.mjs'
import {alive,digest,get,home} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as queue} from './mistvale-evolution-inlet-lance-breakwater-sweep.mjs'
import {root as watch,revision} from './mistvale-evolution-inlet-lance-breakwater-watch.mjs'
import {root as book,read} from './mistvale-evolution-inlet-lance-breakwater-book.mjs'
import {root as study,frozen} from './mistvale-evolution-inlet-lance-breakwater-study.mjs'
import {root as diagnose} from './mistvale-evolution-inlet-lance-breakwater-diagnose.mjs'
import {stats,create,decide,train,exportModel} from './mistvale-evolution-inlet-lance-breakwater-watch-learn.mjs'
import {has} from './mistvale-evolution-inlet-lance-control.mjs'
import {progress,independent,warnings} from './mistvale-evolution-inlet-lance-harbor-report.mjs'

import {root as forward,revision as forwardRevision} from './mistvale-evolution-inlet-lance-breakwater-forward.mjs'
import {root as duel,summarize} from './mistvale-evolution-inlet-lance-breakwater-duel.mjs'
import {root as series} from './mistvale-evolution-inlet-shoal-series.mjs'

const inputDir=()=>join(home,'variety',get(series,'plan').provenance.variety)
const eq=assert.deepEqual
const exists=(d,k)=>existsSync(join(d,k+'.json'))
function stage(d,prefix,n,ready,threshold){
  const files=new Set(existsSync(d)?readdirSync(d):[])
  const keys=Array.from({length:n},(_,j)=>prefix+j)
  let next=keys.findIndex(k=>!files.has(k+'.json'))
  if(next===-1)next=n
  const ts=f=>statSync(join(d,f),{throwIfNoEntry:false})?.mtimeMs??null
  return progress(keys,files,{now:Date.now(),threshold,alive:alive(d),stop:existsSync(join(d,'STOP')),
    started:ts('trainer.pid'),lastAt:next?ts(keys[next-1]+'.json'):null,
    inputAt:next===n?null:ready(next)})
}
export function screening({cal,historical,pick}){
  const score=t=>({wins:t.play[pick].win,baseline:t.play.keep.win,delta:t.play[pick].win-t.play.keep.win,
    lost:t.play[pick].lost,gain:t.play[pick].rescue,excessTimeout:t.play[pick].timeout-t.play.keep.timeout})
  const calibration=score(cal),hold=score(historical)
  const acceptable=hold.delta>0&&hold.excessTimeout<=0
  return {pick,calibration,hold,retained:acceptable?pick:'keep',independent:false}
}
export function verifyWatch(n,load=get){
  const p=load(watch,'plan')
  eq([p.split,p.revision],['search',revision])
  assert.ok(Number.isSafeInteger(n)&&n>=0&&n<=p.limit)
  let chain=digest(p),state=null,distinct=0,duplicated=0,total
  const all=[]
  for(let j=0;j<n;j++){
    const t=load(watch,'closed-'+j),r=t.row
    eq([t.j,r.j,t.seat,r.seat,t.chain],[j,j,Math.floor(j/3)%(2+j%3),t.seat,chain])
    if(t.record){
      const dir=join(watch,'map-'+j),c=load(dir,'commit'),ticket=load(dir,'ticket'),model=load(dir,'model')
      const q=c.hit.q
      state??=create(q.features.length)
      eq([c.j,c.seat,c.chain,c.stamp,c.prior,c.proposal],[j,t.seat,chain,t.stamp,digest(state),decide(state,q)])
      eq([ticket.commit,ticket.priority,t.record.key,c.proposal.routes],[digest(c),r.priority,digest(ticket),r.routes])
      const {link,alive,...base}=r.results.base
      eq(ticket.parent,base)
      assert.equal(typeof alive,'boolean')
      assert.match(link,/^[a-f0-9]{64}$/)
      const paths=new Set()
      for(const {arm} of r.priority.scores){
        const y=r.results[arm]
        assert.match(y.link,/^[a-f0-9]{64}$/)
        if(y.off===null)eq(y.hash,base.hash)
        if(y.off!==null)assert.ok(y.off>=c.hit.offset)
        if(y.hash!==base.hash)paths.add(y.hash)
      }
      distinct+=paths.size
      duplicated+=+(r.results.escape?.hash===r.results.intercept?.hash)
      train(state,q,r.routes,r.priority,r.results)
      eq([t.record.model,model],[digest(model),exportModel(state)])
    }else eq([r.priority,r.routes,Object.keys(r.results)],[null,{},['base']])
    all.push(r)
    eq(t.after,digest(state))
    total=t.total
    chain=digest(t)
  }
  const s=stats(all)
  if(n)eq(s,total)
  return {...s,distinct,duplicated,chain,next:state?exportModel(state).pick:'base',dry:state?.dry??0}
}
// Re-sample whole boards, preserving the dependence between the two seats.
export function pairedDifferences(boards){
  assert.ok(boards.length>0)
  let seed=37913
  const draw=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  const results={}
  for(const alt of ['ferry','table']){
    const comparisons={}
    for(const key of ['loss','win','all']){
      let gained=0,lost=0
      const diff=boards.map(seats=>{
        eq(seats.length,2)
        eq(seats.map(t=>[t.i,t.seat]),[[seats[0].i,0],[seats[0].i,1]])
        return seats.reduce((v,t)=>{
          if(key!=='all'&&(key==='win')!==t.results.base.win)return v
          const d=+(t.runs.adaptive.best.length>0)- +(t.runs[alt].best.length>0)
          gained+=+(d>0);lost+=+(d<0)
          return v+d
        },0)
      })
      const counts=Array.from({length:20000},()=>diff.reduce(v=>v+diff[Math.floor(draw()*diff.length)],0))
      counts.sort((a,b)=>a-b)
      comparisons[key]={gained,lost,net:gained-lost,interval:[counts[500],counts[19499]]}
    }
    results[alt]=comparisons
  }
  return results
}
function duelHistory(){
  const p=get(duel,'plan'),s=get(duel,'summary'),boards=[]
  eq(p.split,'search')
  let chain=digest(p)
  for(let j=0;j<84;j++){
    const t=get(duel,'closed-'+j)
    eq([t.j,t.chain,t.commit],[j,chain,digest(get(duel,'commit-'+j))])
    boards.push(t.sample)
    chain=digest(t)
  }
  eq([chain,digest(get(duel,'model')),summarize(boards.flat())],[s.chain,s.model,s.all])
  return {history:s.all,paired:pairedDifferences(boards)}
}
// Score the live player only on seats whose full exploration was
// assigned in advance. Missing actions elsewhere are not player losses.
export function playerSample(index,ticket,seats){
  const expected=index%4===3?Math.floor(index/4)%2:null
  eq(ticket.full,expected)
  eq(seats.map(t=>[t.seat,t.full]),[[0,expected===0],[1,expected===1]])
  if(expected===null)return null
  const {trials,results:{base}}=seats[expected],routes=ticket.choices[expected].routes
  eq(Object.keys(trials).sort(),actions.map(t=>t.name).sort())
  eq(routes.base,'base')
  const results={}
  for(const key of ['base','direct','patient','safe','auto']){
    const name=routes[key]
    const y=name==='base'?base:trials[name]?.y
    assert.equal(typeof y?.win,'boolean')
    results[key]=y
  }
  return {results,runs:{}}
}
function advance(n){
  const raw=inputDir(),p=get(forward,'plan')
  eq([p.split,p.revision],['search',forwardRevision])
  let chain=digest(p),games=0,materialized=0
  const rows=[],survey=[]
  for(let j=0;j<n;j++){
    const t=get(forward,'closed-'+j)
    eq([t.j,t.chain],[j,chain])
    if(t.body){
      const stamp=get(raw,'map-'+(j+1)),d=join(forward,'map-'+stamp.i)
      const a=get(d,'assignment'),u=get(d,'rows'),ticket=get(d,'ticket')
      eq([digest(stamp),a.chain,a.prior,a.seatCount,ticket.key,digest(ticket),digest(u)],
        [t.prior,chain,t.prior,rows.length,digest(a),t.body.ticket,t.body.rows])
      eq(u.map(r=>[r.i,r.seat]),[[stamp.i,0],[stamp.i,1]])
      const sample=playerSample(rows.length/2,ticket,u)
      if(sample)survey.push(sample)
      for(const r of u){
        eq(r.runs.split,r.results.base.win?r.runs.ferry:r.runs.adaptive)
        games+=r.games;materialized+=r.actual;rows.push(r)
      }
    }
    eq([games,materialized],[t.games,t.materialized])
    chain=digest(t)
  }
  const total=summarize(rows)
  if(n)eq(total,get(forward,'closed-'+(n-1)).total)
  return {maps:rows.length/2,games,materialized,total,player:{seats:survey.length,play:summarize(survey).play}}
}
export function report(threshold=1800){
  assert.ok(Number.isInteger(threshold)&&threshold>0)
  const sweep=stage(queue,'closed-',get(queue,'plan').limit,()=>0,threshold)
  const ledger=stage(book,'entry-',sweep.target,k=>k<sweep.done?
    statSync(join(queue,'closed-'+k+'.json')).mtimeMs:null,threshold)
  const alarm=stage(watch,'closed-',get(watch,'plan').limit,k=>has(k)?0:null,threshold)
  const stages={sweep,ledger,alarm},arena=independent()
  const active=exists(forward,'plan'),raw=inputDir()
  if(active)stages.transfer=stage(forward,'closed-',get(forward,'plan').limit,j=>
    statSync(join(raw,'map-'+(j+1)+'.json'),{throwIfNoEntry:false})?.mtimeMs??null,threshold)
  const latest=sweep.done?get(queue,'closed-'+(sweep.done-1)):null
  const b=exists(book,'plan')?read():null
  const contact=get(study,'summary')
  eq(contact.pick,frozen().pick)
  eq(digest(get(study,'commit')),contact.commit)
  const danger=exists(diagnose,'summary')?get(diagnose,'summary').total:null
  return {at:new Date().toISOString(),split:'search',stages,warnings:warnings(stages,arena),arena,
    sweep:latest?.total,ledger:b?{through:b.through,...b.summary}:null,
    danger:danger&&{n:danger.n,lordLost:danger.lordLost,previousWarning:danger.beforeWarning,rounds:danger.rounds},
    contact:screening(contact),watch:verifyWatch(alarm.done),duel:duelHistory(),
    transfer:active?advance(stages.transfer.done):null}
}
if(import.meta.main)console.log(JSON.stringify(report(+(process.argv[2]??1800)),null,2))
