import assert from 'node:assert/strict'
import {constants,setPriority} from 'node:os'
import {join} from 'node:path'
import test from 'node:test'
import {fit,predict,allow,select} from '../scripts/mistvale-evolution-inlet-rung-risk-policy.mjs'
import {root,snapshot,checkMaps} from '../scripts/mistvale-evolution-inlet-rung-risk.mjs'
import {diagnostic} from '../scripts/mistvale-evolution-inlet-rung-risk-diagnose.mjs'
import {read} from '../scripts/mistvale-evolution-inlet-selfplay-attack-feed.mjs'
import {root as raw} from '../scripts/mistvale-evolution-inlet-watchtower-trial.mjs'
import {get} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'

setPriority(0,constants.priority.PRIORITY_LOW)
const eq=assert.deepEqual,v=[1,...Array(32).fill(0)]
const input=read(0),maps=get(raw,'plan').maps.slice(0,6)
const point=(won,delta,preference)=>({v,w:1,won,delta,preference})
test('two defeats have no quality label and quality cannot change either flip probability',()=>{
  const common=[point(false,1,1),point(true,-1,-1),point(false,0,0)]
  const a=fit([[...common,point(true,0,1)]]),b=fit([[...common,point(true,0,-1)]])
  eq(a.outcome,b.outcome)
  eq([a.outcome.count,a.quality.count],[4,1])
  const x=predict(a,v),y=predict(b,v)
  assert.ok(x.score>y.score&&x.edge===y.edge)
  assert.ok(Math.abs(x.gain+x.loss+x.bothWon+x.bothLost-1)<1e-9)
  assert.ok(Math.abs(x.better+x.worse+x.tied-1)<1e-9)
})
test('an unstable edge, high downside or a single preceding page forces abstention',()=>{
  const good={gain:.25,loss:.2,votes:3,folds:4}
  assert.ok(allow(good))
  for(const patch of [{gain:.249},{votes:2},{votes:1,folds:1}])assert.ok(!allow({...good,...patch}))
  const event=input.rows.find(t=>t.first).first,blank={flip:'shoal',split:'shoal',risk:'shoal'}
  eq(select(fit([]),maps[0].config,event).routes,blank)
  const forced=fit([[point(false,1,1)],[point(false,1,1)]])
  assert.notEqual(select(forced,maps[0].config,{...event,round:21}).routes.risk,'shoal')
  eq(select(forced,maps[0].config,{...event,round:22}).routes,blank)
  eq(select(forced,maps[0].config,null).routes,blank)
})
test('an incomplete rotation or repeated SEARCH terrain is rejected',()=>{
  const seen=new Set()
  checkMaps(maps,input.rows,seen)
  assert.throws(()=>checkMaps(maps,input.rows,seen))
  assert.throws(()=>checkMaps(maps,input.rows.slice(1),new Set()))
  const tampered=structuredClone(maps)
  tampered[0].config.seed=0x80000000
  assert.throws(()=>checkMaps(tampered,input.rows,new Set()))
})
test('extending the stream never changes earlier models, actions or failures',()=>{
  const dir=join(root,'e8098b285b4b7674b9265c5ddb0b02d2baf3cd68c2b2b630ff3e592a56a442e4')
  const {rows,tickets,summary}=snapshot(3)
  eq(tickets.map(t=>t.models.policy.outcome.count),[0,17,35])
  eq(tickets.map(t=>t.models.policy.omitted.length),[0,0,2])
  eq(rows,get(dir,'rows').slice(0,54))
  eq(tickets,get(dir,'tickets').slice(0,3))
  eq(summary.byPage[0].by.risk.changed,0)
  eq(summary.byPage[1].by.risk.changed,0)
  const d=diagnostic(rows,tickets)
  eq(d.alternatives,summary.brier.flips.n)
  assert.ok(d.recoverable>0)
  for(const s of Object.values(summary.all.by))eq(s.net,s.gain-s.loss)
})
