// When several independent implementations keep collapsing to the
// same history, explore a different family. Never train on another
// seat from the current map. The ordinary opponent is fixed.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {home,save,digest,get} from './mistvale-evolution-inlet-purse-data.mjs'
import {opponent,runOne} from './mistvale-evolution-tideline-base.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {build} from './mistvale-evolution-inlet-unwon.mjs'
import {anchor,inventory,loadBase} from './mistvale-evolution-inlet-pending-source.mjs'

const revision=version([...sources('mistvale-evolution-inlet-pending-wave.mjs')])
export const root=join(home,'pending-wave',revision)
export function select(job,history,initial){
  const {i,problem,arms,alternate,rank}=job
  const prior=history.filter(t=>t.i!==i&&t.problem===problem&&t.pair.join()===arms.join()).slice(-6)
  const distinct=prior.filter(t=>t.novel>=2).length
  const won=prior.filter(t=>t.wins>0).length
  const issue=prior.length>=3&&distinct*3<prior.length?'low-diversity':
    prior.length===6&&!won?'no-win':null
  const change=!!(rank>initial&&alternate.length&&issue&&rank%3!==0)
  return {sample:prior.length,distinct,won,issue,change,pair:change?alternate:arms,backup:change?arms:alternate}
}
export function difference(trace,before){
  let j=0
  while(j<trace.length&&JSON.stringify(trace[j])===JSON.stringify(before[j]))j++
  if(j===trace.length&&j===before.length)return null
  return {offset:j,was:before[j]??null,now:trace[j]??null}
}
function attempt(M,mask,job,config,choice,dir,key,verify,again){
  const {map,i,seat,group}=job,original=loadBase(job)
  const seen=new Set(job.hashes),trials=[]
  function play(pair){
    const start=trials.length
    for(const arm of pair){
      const driver=build(group,arm,config)
      const {one,link}=runOne(M,mask,map,seat,arm,dir,key,driver,verify,again)
      const {data,orders}=one
      assert.deepEqual([data.combat,data.repairs],[original.one.data.combat,[]])
      for(const a of orders[seat])assert.deepEqual(data.trace[a.offset],[seat,a.round,a.action])
      const y=terminal(data,seat),novel=!seen.has(y.hash)
      const diff=difference(data.trace,original.one.data.trace)
      assert.equal(diff===null,y.hash===job.base.hash)
      if(diff)assert.equal(diff.now?.[0],seat)
      if(y.win&&novel&&!verify&&!again)
        assert.equal(runOne(M,mask,map,seat,arm,dir,key,driver,true,true).link,link)
      const result={i,seat,arm,link,y,novel,diff,orders:orders[seat].length}
      save(dir,'trial-'+(trials.length+1),result,verify)
      seen.add(y.hash)
      trials.push(result)
    }
    const ts=trials.slice(start)
    return {i,problem:job.problem,pair,novel:ts.filter(t=>t.novel).length,wins:ts.filter(t=>t.y.win&&t.novel).length}
  }
  const feedback=[play(choice.pair)]
  if(!feedback[0].novel&&choice.backup.length)feedback.push(play(choice.backup))
  return {trials,feedback}
}
export function rollup(rows){
  const n=f=>rows.filter(f).length,all=rows.flatMap(t=>t.trials)
  return {seats:rows.length,trials:all.length,unique:all.filter(t=>t.novel).length,
    wins:all.filter(t=>t.novel&&t.y.win).length,rescued:n(t=>t.trials.some(q=>q.y.win)),
    unchanged:n(t=>t.trials.every(q=>!q.novel)),switched:n(t=>t.choice.change),fallback:n(t=>t.feedback.length>1),
    timeouts:all.filter(t=>t.y.timeout).length}
}
export function run(limit,verify,again){
  const release=verify?()=>{}:lock(root)
  let undo,mask
  try{
    const {jobs,initial,distinct,config}=inventory()
    assert.ok(Number.isInteger(limit)&&limit>0&&limit<=jobs.length)
    const M=native()
    undo=installKnownForts(M);mask=protectedView(M)
    const spec={revision,engine:environment(),opponent,anchor,split:'search',jobs,initial,distinct,config:digest(config)}
    save(root,'plan',spec,verify)
    console.log(root,jobs.length)
    let chain=digest(spec)
    const rows=[],history=[]
    for(const job of jobs.slice(0,limit)){
      const {rank:n,i,seat}=job
      const name='visit-'+n,dir=join(root,'job-'+n)
      const check=verify||existsSync(join(root,name+'.json'))
      if(!check&&existsSync(join(root,'STOP')))break
      const choice=select(job,history,initial)
      const ticket={chain,i,seat,choice,job:digest(job)},key=digest(ticket)
      save(dir,'plan',ticket,check)
      const result=attempt(M,mask,job,config,choice,dir,key,check,again)
      const row={i,seat,choice,...result}
      history.push(...row.feedback);rows.push(row)
      const totals=rollup(rows)
      const p={chain,key,n,row,totals}
      save(root,name,p,check)
      chain=digest(p)
      if(!check||n===limit)console.log(JSON.stringify({n,i,seat,choice,totals,chain}))
    }
    if(rows.length===jobs.length)save(root,'summary',{chain,...rollup(rows)},verify)
  }finally{mask?.close();undo?.();release()}
}
if(import.meta.main)run(Number(process.argv[2]??410),process.argv.includes('--verify'),process.argv.includes('--again'))
