// Validate the sealed SEARCH prefix. Tournament access is restricted to counts.
import assert from 'node:assert/strict'
import {existsSync,readdirSync,statSync} from 'node:fs'
import {join} from 'node:path'
import {digest,get,alive,home} from './mistvale-evolution-inlet-purse-data.mjs'
import {progress,warnings,independent} from './mistvale-evolution-inlet-lance-harbor-report.mjs'
import {has} from './mistvale-evolution-inlet-lance-control.mjs'
import {root as series} from './mistvale-evolution-inlet-shoal-series.mjs'
import {root as loop} from './mistvale-evolution-inlet-lance-sentry-loop.mjs'
import {root as react,score} from './mistvale-evolution-inlet-lance-sentry-react.mjs'
import {root as transfer,summary} from './mistvale-evolution-inlet-lance-sentry-transfer.mjs'
import {train,empty,playing,order,arms} from './mistvale-evolution-inlet-lance-sentry-choice.mjs'

const eq=assert.deepEqual
function status(d,ready,threshold){
  const plan=get(d,'plan')
  eq(plan.split,'search')
  const files=new Set(readdirSync(d)),keys=Array.from({length:plan.limit},(_,j)=>'closed-'+j)
  const n=keys.findIndex(k=>!files.has(k+'.json'))
  const time=f=>statSync(join(d,f),{throwIfNoEntry:false})?.mtimeMs??null
  const t=progress(keys,files,{alive:alive(d),stop:files.has('STOP'),threshold,now:Date.now(),
    started:time('trainer.pid'),lastAt:n===0?null:time(keys[n<0?keys.length-1:n-1]+'.json'),inputAt:n>=0&&ready(n)?0:null})
  let chain=digest(plan),last
  for(let j=0;j<t.done;j++){
    last=get(d,keys[j])
    eq([last.j,last.chain],[j,chain])
    chain=digest(last)
  }
  return {state:t,last}
}
function validateLearning(n){
  const state=empty(),totals={boards:0,changed:0,work:0,distinct:0,search:{hit:0,work:0,rescue:0,polish:0},
    play:Object.fromEntries(['base',...arms,'auto'].map(k=>[k,{wins:0,gain:0,lost:0,timeout:0}]))}
  for(let j=0;j<n;j++){
    const u=get(loop,'closed-'+j),c=get(react,'closed-'+j)
    eq([c.up,c.i,c.rows.length],[digest(u),u.i,u.rows.length])
    if(c.rows.length){
      const d=join(react,'map-'+j),ticket=get(d,'ticket')
      eq([digest(ticket),ticket.model,ticket.chain],[c.key,digest(state),c.chain])
      for(const [k,t] of c.rows.entries()){
        const v=u.rows[k]
        eq([t.view,t.b,t.pick,t.queue],[v.view,v.b,playing(state,v.view?.f),order(state,v.view?.f,v.b,state.maps*2+k)])
        eq(ticket.choices[k],{pick:t.pick,queue:t.queue})
      }
      score(totals,c.rows)
      train(state,c.rows)
      eq([c.snapshot,get(d,'policy')],[digest(state),state])
    }
    eq(c.totals,totals)
  }
  return totals
}
function validateTransfer(n){
  const early=[],future=[],{boundary}=get(transfer,'plan')
  for(let j=0;j<n;j++){
    const t=get(transfer,'closed-'+j)
    if(!t.receipt)continue
    const d=join(transfer,'map-'+t.receipt.i),rows=get(d,'rows')
    eq([digest(get(d,'ticket')),digest(rows),rows.length],[t.receipt.key,t.receipt.rows,2])
    ;(j<boundary?early:future).push(...rows)
    eq([t.early,t.main],[summary(early),summary(future)])
  }
  return {early:summary(early),future:summary(future)}
}
export function report(threshold=1800){
  const raw=join(home,'variety',get(series,'plan').provenance.variety)
  const t=status(transfer,j=>existsSync(join(raw,'map-'+(j+1)+'.json')),threshold)
  const a=status(react,j=>existsSync(join(loop,'closed-'+j+'.json')),threshold)
  const b=status(loop,has,threshold)
  const stages={transfer:t.state,loop:b.state,react:a.state},arena=independent()
  return {at:new Date().toISOString(),warnings:warnings(stages,arena),stages,arena,
    transfer:validateTransfer(t.state.done),paired:validateLearning(a.state.done),
    defensive:{games:b.last?.games??0,changed:b.last?.changed??0}}
}
if(import.meta.main)console.log(JSON.stringify(report()))
