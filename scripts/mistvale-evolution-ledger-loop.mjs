// One invocation can sample, fit, evaluate and advance in batch order.
// With --follow the sampler is owned by another process: never compete
// with it, or relaunch it when a receipt is slow.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setTimeout as sleep} from 'node:timers/promises'
import {isMainThread} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {setup,home,run,book as games} from './mistvale-evolution-ledger-games.mjs'
import {cycle,predict} from './mistvale-evolution-ledger-cycle.mjs'
import {budget} from './mistvale-evolution-ledger-retry.mjs'
import {names} from './mistvale-evolution-ledger-play.mjs'

const revision=version([import.meta.url,...['ledger-cycle','ledger-retry','ledger-games',
  'ledger-learn','ledger-policy','sequence-learn','campaign-stats'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const id=t=>t.i+'/'+t.seat
export function summarize(end,verify=false){
  const {records,key:chain}=cycle(end,verify)
  const plan={revision,chain,end,cap:1000,limits:[1,2],start:33}
  const key=digest(plan),dir=join(home,'loop',key)
  const rows=records.flatMap(t=>t.rows).filter(t=>t.index>33)
  const caps=plan.limits.map(limit=>budget(rows,limit,plan.cap))
  const play=report(rows,['base',...names,'learned'])
  const exposure=Object.fromEntries(['base',...names].map(k=>[k,rows.filter(t=>t.choice===k).length]))
  const later=[]
  if(end>35){
    const hold=records[2].model
    const items=new Map(rows.map(t=>[id(t),t]))
    for(let n=36;n<=end;n++)for(const t of predict(hold,games(n))){
      const active=items.get(id(t))
      assert.deepEqual(active.results.base,t.results.base)
      later.push({...active,fixed:t.choice,results:{...active.results,frozen:t.results.learned}})
    }
  }
  const forward=later.length?report(later,['base','learned','frozen']):null
  const batches=records.slice(1).map(t=>({source:t.key,n:t.rows[0].index,
    paired:t.summary.play.all.pairs.learnedVsBase,
    one:budget(t.rows,1).totals,two:budget(t.rows,2).totals}))
  const recent=batches.slice(-3)
  const stalls=recent.length===3&&recent.every(t=>t.paired.net<=0)
  const decisions=caps.map(t=>t.decisions)
  const summary={key,play,forward,exposure,batches,stalls,budget:caps.map(t=>t.totals),
    hash:digest(rows),decisions:digest(decisions),frozen:digest(later)}
  for(const [k,v] of Object.entries({plan,rows,decisions,later,summary}))write(dir,k,v,verify)
  return {key,summary,dir}
}
export async function loop(end,{follow=false,verify=false,from=33,threads=3}={}){
  assert.ok(Number.isInteger(end)&&Number.isInteger(from)&&end>=from&&from>=33)
  assert.ok(!follow||!verify)
  for(let n=from;n<=end;n++){
    const {dir}=setup(n),ready=()=>existsSync(join(dir,'summary.json'))
    if(follow){
      const start=Date.now()
      while(!ready()){
        if(Date.now()-start>7200000)throw Error('Missing receipt for '+n)
        await sleep(8000)
      }
    }else if(!ready()){
      assert.ok(!verify,'Missing games for '+n)
      await run(n,false,threads)
    }
    if(n===33){cycle(n,verify);continue}
    const {key,summary:s}=summarize(n,verify)
    console.log(JSON.stringify({n,key,pair:s.play.all.pairs.learnedVsBase.net,stalls:s.stalls,two:s.budget[1].ranked}))
  }
}
if(isMainThread&&import.meta.main)await loop(Number(process.argv[2]??42),{
  follow:process.argv.includes('--follow'),verify:process.argv.includes('--verify'),
  from:Number(process.argv[3]||33),threads:Number(process.env.LEDGER_WORKERS||3)})
