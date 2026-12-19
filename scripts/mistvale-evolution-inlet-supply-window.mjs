// Paired training experiment on ALL interventions, regardless of outcome.
// The fifth turn and every earlier command must match the original programme.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {setPriority,constants} from 'node:os'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {opponent,runOne} from './mistvale-evolution-tideline-base.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {grid,home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {indexSeat} from './mistvale-evolution-inlet-frontier.mjs'
import {root as source,read} from './mistvale-evolution-inlet-supply-fit.mjs'
import {choose} from './mistvale-evolution-inlet-supply-policy.mjs'
import {pace} from './mistvale-evolution-inlet-supply-pace.mjs'
import {improves} from './mistvale-evolution-inlet-purse-fit.mjs'

const revision=version([...sources('mistvale-evolution-inlet-supply-window.mjs')])
export const root=join(home,'supply-window',revision)
export function tasks(rows,choices,player){
  assert.equal(choices.length,rows.length)
  const jobs=[]
  for(const [j,t] of rows.entries()){
    const {i,seat,proposed}=choices[j],arm=choose(player,t)
    assert.deepEqual([i,seat,proposed],[t.i,t.seat,arm])
    if(arm!=='base')jobs.push({i,seat,arm,index:t.index})
  }
  return jobs
}
export function handoff(before,after,seat,mode){
  assert.deepEqual([after.data.combat,after.data.repairs],[before.data.combat,[]])
  const signal=after.observations.find(x=>x.value.stage==='handoff'&&x.value.stop)
  const {trace}=before.data
  if(!signal){
    assert.deepEqual(after.data.trace,trace)
    return {reason:'complete',cut:null}
  }
  const {round,stop}=signal.value,cut=trace.findIndex(([s,r])=>s===seat&&r===round)
  assert.ok(round>=6&&round<=12&&cut>0)
  assert.deepEqual([signal.offset,after.data.trace.slice(0,cut),after.data.trace[cut].slice(0,2)],
    [cut,trace.slice(0,cut),[seat,round]])
  if(mode==='single')assert.equal(cut,trace.findIndex(([s,r])=>s===seat&&r>5))
  return {reason:stop,cut,round}
}
export function rollup(rows){
  const stats={}
  for(const k of ['long','single','adaptive']){
    const r={n:rows.length,wins:0,timeouts:0,recovered:0,lost:0,better:0,changed:0,commands:0}
    for(const row of rows){
      const y=row.results[k],b=row.results.long
      r.wins+=+y.win
      r.timeouts+=+y.timeout
      r.recovered+=+(!b.win&&y.win)
      r.lost+=+(b.win&&!y.win)
      r.better+=+(b.win&&improves(b,y))
      r.changed+=+(y.hash!==b.hash)
      r.commands+=y.actions
    }
    stats[k]=r
  }
  return stats
}
export function run(limit,verify,again){
  const release=verify?()=>{}:lock(root),M=native(),undo=installKnownForts(M),mask=protectedView(M)
  try{
    const choices=get(source,'choices'),heads=get(source,'heads')
    assert.deepEqual([digest(choices),digest(heads)],[get(source,'summary').choices,get(source,'ticket').heads])
    const rows=read().block(205,210),jobs=tasks(rows,choices,heads.players.quote)
    assert.deepEqual([jobs.length,new Set(jobs.map(t=>t.i)).size],[168,99])
    assert.ok(Number.isInteger(limit)&&limit>0&&limit<=jobs.length)
    const spec={revision,engine:environment(),opponent,split:'search',source:digest(choices),jobs}
    save(root,'plan',spec,verify)
    console.log(root)
    const played=[]
    let chain=digest(spec)
    for(let n=1;n<=limit;n++){
      const name='visit-'+n,dir=join(root,'job-'+n),job=jobs[n-1]
      const {i,index,seat,arm}=job,stamp=get(grid,'batch-'+index),input=join(grid,''+index,stamp.grid)
      const plan=get(input,'plan'),batch=get(input,'rows'),map=plan.maps.find(t=>t.i===i)
      const j=batch.findIndex(t=>t.i===i&&t.seat===seat)
      assert.deepEqual([digest(plan),digest(batch),plan.config.split],[stamp.grid,stamp.hash,'search'])
      const old=artifact({plan,dir:input,grid:stamp.grid},j,arm)
      const prior=rows.find(t=>t.i===i&&t.seat===seat)
      assert.deepEqual([old.link,terminal(old.one.data,seat)],[batch[j].links[arm],prior.results[arm]])
      const meta={split:'search',chain,job,ref:old.link},key=digest(meta)
      const check=verify||existsSync(join(root,name+'.json'))
      save(dir,'plan',meta,check)
      const results={long:prior.results[arm]},links={long:old.link},stop={}
      for(const mode of ['single','adaptive']){
        const driver=pace(arm,mode)
        const {one,link}=runOne(M,mask,map,seat,mode,dir,key,driver,check,again)
        stop[mode]=handoff(old.one,one,seat,mode)
        links[mode]=link
        results[mode]=terminal(one.data,seat)
        if(!check&&!again&&improves(results.long,results[mode]))
          assert.equal(runOne(M,mask,map,seat,mode,dir,key,driver,true,true).link,link)
      }
      const row={i,seat,arm,results,links,stop}
      const samples=indexSeat(Object.entries(results).map(([label,y])=>({
        stream:'supply-window',page:name,label,y,link:links[label]})))
      played.push(row)
      const stats=rollup(played),receipt={chain,key,row,samples,stats}
      save(root,name,receipt,check)
      chain=digest(receipt)
      if(!check||n===limit)console.log(JSON.stringify({n,i,seat,arm,stop,stats,chain}))
      if(!verify&&n===2&&process.platform==='win32')setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
    }
    if(limit===jobs.length)save(root,'summary',{chain,stats:rollup(played),
      byRoute:Object.fromEntries(['guild','line'].map(k=>[k,rollup(played.filter(t=>t.arm===k))]))},verify)
  }finally{mask.close();undo();release()}
}
if(import.meta.main)run(Number(process.argv[2]??168),process.argv.includes('--verify'),process.argv.includes('--again'))
