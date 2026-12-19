import test from 'node:test'
import assert from 'node:assert/strict'
import {get,digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {labels,decide,analyze} from '../scripts/mistvale-evolution-inlet-ford-choice.mjs'
import {sequences,targets,predictRank} from '../scripts/mistvale-evolution-inlet-ford-priority.mjs'
import {root as contrast} from '../scripts/mistvale-evolution-inlet-ford-contrast.mjs'
import {root as trial} from '../scripts/mistvale-evolution-inlet-ford-priority-trial.mjs'
import {root as challenge,fit} from '../scripts/mistvale-evolution-inlet-ford-challenge.mjs'
import {panel} from '../scripts/mistvale-evolution-inlet-ford-fit.mjs'
import {development} from '../scripts/mistvale-evolution-inlet-ford-status.mjs'
import {root as match} from '../scripts/mistvale-evolution-inlet-ford-match.mjs'

const eq=assert.deepEqual
test('shared and relative labels exclude duplicate proposals',()=>{
  const y=win=>({win,timeout:false})
  const t={x:{early:0,flags:'111'},results:{base:y(false),paired:y(false),focus:y(true),early:y(true)}}
  eq(labels(t),{value:.5,relative:{focus:.5,paired:-.5}})
  const base=y(false)
  eq(labels({x:null,results:{base,focus:base,early:base,paired:base}}),null)
  eq(sequences(t.x).length,2)
  eq(sequences({early:1,flags:'011'}).length,6)
})
test('ranking target scores actual paid improvements and cannot see a result after cutoff',()=>{
  const x={early:0,flags:'111'},offset=7
  const results={base:{actions:10,win:false},focus:{actions:15,win:true},paired:{actions:14,win:false}}
  const a=targets({x,offset,results})
  assert.ok(a['focus/paired']>0)
  eq(a['paired/focus'],-a['focus/paired'])
  results.focus.actions=21
  const b=targets({x,offset,results})
  eq(b,{'focus/paired':0,'paired/focus':0})
  results.focus.win=false
  eq(targets({x,offset,results}),b)
})
test('eleven-fold diagnosis partitions misses and checks equal costs for all orderings',()=>{
  const rows=get(contrast,'rows'),s=get(contrast,'summary'),m=get(trial,'summary')
  eq([s.rows,m.rows],[digest(rows),digest(get(trial,'rows'))])
  for(const k of Object.keys(s.metrics)){
    const {compare,...report}=s.metrics[k]
    eq(analyze(rows,k),report)
    eq(report.wins,compare.all.a)
    eq(report.saved+report.abstained+report.wrong,report.possible)
  }
  const d=s.metrics.moveValue
  eq([d.possible,d.affordable,d.possibleRefine,d.wins,d.saved,d.lost],[115,110,108,282,37,34])
  for(const t of Object.values(m.stats.search)){
    eq(t.spent,2624271)
    eq(t.hits,t.rescues+t.polished)
  }
})
test('first shadow ticket is reproducible without any live games or unsealed DEV scores',()=>{
  const t=get(challenge,'ticket-1'),rs=panel(1,33)
  const model=fit(rs)
  eq([digest(rs),digest(model),get(challenge,'plan').warmup],[t.prior,t.model,1])
  for(const r of rs.slice(0,60)){
    const hint=decide(model.policy,r.x,r.z).chosen
    const a=predictRank(model.ranking,r,hint)
    eq(a,predictRank(model.ranking,{...r,results:{base:r.results.base}},hint))
    if(r.x)assert.ok(sequences(r.x).some(q=>q.join()===a.join()))
    else eq([a,hint],[[],'base'])
  }
  eq(Object.keys(development(match,false)),['completed','limit','state'])
})
