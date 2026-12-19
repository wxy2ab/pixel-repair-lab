// Integrity checks on completed SEARCH work only. The external arena
// interface exposes progress counts and worker health, never outcomes.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {readdirSync,statSync} from 'node:fs'
import {get,digest,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {progress,warnings,independent} from './mistvale-evolution-inlet-lance-harbor-report.mjs'
import {root as evaluation} from './mistvale-evolution-inlet-lance-harbor-eval.mjs'
import {has} from './mistvale-evolution-inlet-lance-control.mjs'
import {root as archive} from './mistvale-evolution-inlet-selfplay-loop.mjs'
import {root as study} from './mistvale-evolution-inlet-lance-starling-study.mjs'
import {root as forward} from './mistvale-evolution-inlet-lance-starling-forward.mjs'
import {root as coast} from './mistvale-evolution-inlet-lance-starling-coast.mjs'
import {root as loop} from './mistvale-evolution-inlet-lance-starling-loop.mjs'
import {root as book} from './mistvale-evolution-inlet-lance-starling-book.mjs'
import {choose,queue,train,initial} from './mistvale-evolution-inlet-lance-starling-shore.mjs'
import {create,play,learn,queue as rank} from './mistvale-evolution-inlet-lance-starling-command.mjs'

const eq=assert.deepEqual
const time=(d,f)=>statSync(join(d,f),{throwIfNoEntry:false})?.mtimeMs??null
function status(d,source,batch=false){
  eq(get(d,'plan').split,'search')
  const keys=batch?Array.from({length:21},(_,i)=>'through-'+(10+i)):Array.from({length:360},(_,j)=>'closed-'+j)
  const files=new Set(readdirSync(d)),next=keys.findIndex(k=>!files.has(k+'.json'))
  const i=next<0?keys.length:next,k=keys[i],lastAt=i?time(d,keys[i-1]+'.json'):null
  const inputAt=!k?null:source?time(source,k+'.json'):has(i)?0:null
  return progress(keys,files,{alive:alive(d),stop:files.has('STOP'),now:Date.now(),
    started:time(d,'trainer.pid'),lastAt,inputAt,threshold:batch?1800:5400})
}
function auditStream(d,n){
  const policy=d===loop?create():initial()
  let chain=digest(get(d,'plan')),last
  const stats={live:0,original:0,gained:0,lost:0,seats:0,search:0,any:0}
  const assess=({b,live,results},meter)=>{
    stats.seats++;stats.original+=+b.win;stats.live+=+results[live].win
    stats.gained+=+(!b.win&&results[live].win);stats.lost+=+(b.win&&!results[live].win)
    stats.search+=+!!meter.hits.length
    stats.any+=+(!b.win&&Object.values(results).some(t=>t.win))
  }
  for(let j=0;j<n;j++){
    last=get(d,'closed-'+j)
    const sub=join(d,'map-'+j)
    eq([last.chain,last.j],[chain,j])
    if(last.key){
      const t=get(sub,'ticket')
      eq([digest(t),t.chain,t.policy],[last.key,chain,digest(policy)])
      if(d===loop){
        const r=last.record,f=r.view?.f
        eq([r.live,t.ranking],[play(policy,f),rank(policy,f,r.b)])
        assess(r,r.runs.auto)
        learn(policy,f,r.b,r.results,t.ranking[0])
      }else{
        for(const r of last.rows){
          eq([r.live,r.order],[choose(policy,r.f),queue(policy,r.f,r.b)])
          assess(r,r.auto)
        }
        train(policy,last.rows)
      }
      eq(get(sub,'model'),policy)
    }
    eq(digest(policy),last.policy)
    chain=digest(last)
  }
  return {stats,games:last?.games,commands:last?.commands,periods:last?.stats}
}
export function report(){
  const stages={study:status(study,evaluation,true),forward:status(forward,study,true),
    coast:status(coast,archive),contact:status(loop,null)}
  let latest
  if(stages.forward.done){
    const k=stages.forward.last,p=get(forward,k),s=get(study,k)
    eq([p.up,p.policy,p.labels],[s.chain,digest(get(forward,'policy-'+p.j)),s.labels])
    latest={j:p.j,labels:p.labels,boards:s.boards,history:p.totals.history,
      future:p.totals.future,price:s.history.all.search.price}
  }
  const arena=independent(),summary=get(book,'summary')
  return {time:new Date().toISOString(),warnings:warnings(stages,arena),stages,arena,
    latest,book:{seats:summary.seats,wins:summary.wins},coast:auditStream(coast,stages.coast.done),
    contact:auditStream(loop,stages.contact.done)}
}
if(import.meta.main)console.log(JSON.stringify(report()))
