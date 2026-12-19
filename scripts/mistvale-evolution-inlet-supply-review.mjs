// Training-only contrasts. Never use independent match outcomes to
// choose a player or adjust search weights.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {get,save,digest,home} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as fit,read} from './mistvale-evolution-inlet-supply-fit.mjs'
import {root as old} from './mistvale-evolution-inlet-pivot-fit.mjs'
import {decision} from './mistvale-evolution-inlet-pivot-train.mjs'
import {choose} from './mistvale-evolution-inlet-supply-policy.mjs'
import {improves} from './mistvale-evolution-inlet-purse-fit.mjs'

const revision=version([...sources('mistvale-evolution-inlet-supply-review.mjs')])
export const root=join(home,'supply-review',revision)
const count=(rows,f)=>rows.filter(f).length
function summarize(rows){
  const arms={}
  for(const [k,rs] of Map.groupBy(rows,r=>r.arm)){
    const wins=count(rs,r=>r.results.quote.win),baseline=count(rs,r=>r.results.base.win)
    arms[k]={n:rs.length,wins,baseline,improved:count(rs,t=>t.results.base.win&&improves(t.results.base,t.results.quote)),
      gained:count(rs,t=>t.results.quote.win&&!t.results.base.win),
      lost:count(rs,t=>t.results.base.win&&!t.results.quote.win),
      newTimeout:count(rs,t=>!t.results.base.timeout&&t.results.quote.timeout),
      avoidedTimeout:count(rs,t=>t.results.base.timeout&&!t.results.quote.timeout)}
  }
  return {arms,...report(rows,['base','context','previous','quote'])}
}
export function run(verify){
  const {seal,block}=read()
  const models=get(fit,'heads'),earlier=get(old,'player')
  const choices=get(fit,'choices'),previous=get(old,'choices')
  assert.deepEqual([digest(models),digest(earlier),digest(choices),digest(previous)],
    [get(fit,'ticket').heads,get(old,'summary').player,get(fit,'summary').choices,get(old,'summary').choices])
  const plan={revision,split:'search',data:seal,model:digest(models),prior:digest(earlier)}
  save(root,'plan',plan,verify)
  const subjects=block(201,210),results=[]
  let j=0
  for(const t of subjects){
    const arm=choose(models.players.quote,t),prior=decision(earlier,t),context=choose(models.players.context,t)
    const {i,index,seat}=t
    if(index>204){
      assert.deepEqual([choices[j].i,choices[j].seat,choices[j].proposed,previous[j].arm],[i,seat,arm,prior])
      j++
    }
    results.push({i,index,seat,players:t.invest.players,arm,prior,context,results:{
      base:t.results.base,context:t.results[context],previous:t.results[prior],quote:t.results[arm]}})
  }
  assert.equal(j,432)
  const calibration=summarize(results.filter(t=>t.index<=204)),replay=summarize(results.filter(t=>t.index>204))
  const sensitivity=summarize(results.filter(t=>t.index>204&&t.i!==7574))
  save(root,'rows',results,verify)
  const report={plan:digest(plan),input:digest(results),calibration,replay,sensitivity}
  save(root,'summary',report,verify)
  console.log(root)
  console.log(JSON.stringify({arms:replay.arms,delta:replay.all.pairs.quoteVsBase,
    previous:replay.all.pairs.quoteVsPrevious,context:replay.all.pairs.quoteVsContext,
    sensitivity:sensitivity.all.pairs.quoteVsBase}))
}
if(import.meta.main)run(process.argv.includes('--verify'))
