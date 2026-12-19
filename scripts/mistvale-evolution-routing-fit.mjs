// Append-only training snapshots. The fixed development partition is not
// available to the learner. Score the next training block before adding it.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {core} from './mistvale-evolution-campaign-trials.mjs'
import {home,readPanel} from './mistvale-evolution-routing-games.mjs'
import {training} from './mistvale-evolution-routing-data.mjs'
import {learn} from './mistvale-evolution-routing-learn.mjs'
import {ballot} from './mistvale-evolution-routing-policy.mjs'

function counts(rows,gate){
  const tally={games:rows.length,base:0,shared:0,switched:0,gained:0,lost:0,wins:0,timeouts:0,bothLost:0}
  for(const {menu,base,shared} of rows){
    const use=!!ballot(gate,menu)?.use
    const result=use?shared:base
    tally.base+=base.win
    tally.shared+=shared.win
    tally.switched+=use
    tally.wins+=result.win
    tally.gained+=result.win&&!base.win
    tally.lost+=!result.win&&base.win
    tally.timeouts+=result.timeout
    tally.bothLost+=!base.win&&!shared.win
  }
  return tally
}
export function fit({through=1,verify=false}={}){
  assert.ok(Number.isSafeInteger(through)&&through>=-1&&through<16384)
  const {shared,source}=core()
  const revision=version([import.meta.url,...['policy','learn','data','games'].map(n=>'mistvale-evolution-routing-'+n+'.mjs')])
  const rows=training()
  const lineage=[{group:'7',hash:digest(rows)}]
  const snapshots=[],seen=new Set()
  for(let i=-1;i<=through;i++){
    let forecast=null
    if(i>=0){
      const {env,book}=readPanel('search',i)
      assert.equal(digest(env.config.policy),digest(shared))
      assert.ok(book.rows.every(t=>t.group==='search-'+i))
      for(const terrain of new Set(book.rows.map(t=>t.terrain))){
        assert.ok(!seen.has(terrain))
        seen.add(terrain)
      }
      assert.equal(seen.size,36*(i+1))
      const prev=snapshots.at(-1)
      forecast={model:prev.summary.model,group:'search-'+i,...counts(book.rows,prev.model.gate)}
      rows.push(...book.rows)
      lineage.push({group:forecast.group,key:env.key,hash:book.hash})
    }
    const {gate,...metrics}=learn(rows)
    const model={shared,gate}
    const summary={through:i,source,revision,lineage:lineage.slice(),metrics,forecast,
      fitted:counts(rows,gate),model:digest(model)}
    const folder=join(home,'models','through-'+i)
    write(folder,'model',model,verify)
    write(folder,'summary',summary,verify)
    snapshots.push({model,summary})
  }
  return {snapshots,seen}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{through:{type:'string'},verify:{type:'boolean'}},allowNegative:true})
  for(const {summary} of fit({...v,through:Number(v.through??1)}).snapshots)
    console.log(JSON.stringify(summary))
}
