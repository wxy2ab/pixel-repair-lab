import {test} from 'node:test'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {digest,get} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {packed} from '../scripts/mistvale-evolution-jobs.mjs'
import {data,root as timing,evaluate,report} from '../scripts/mistvale-evolution-inlet-shoal-timing.mjs'
import {root as extra,setup} from '../scripts/mistvale-evolution-inlet-shoal-net-match.mjs'
import {root as mobility,summarize} from '../scripts/mistvale-evolution-inlet-shoal-mobility.mjs'
import {reachable} from '../scripts/mistvale-evolution-inlet-shoal-reach.mjs'
import {review} from '../scripts/mistvale-evolution-inlet-shoal-review.mjs'
const eq=assert.deepEqual
test('The same complete 540 seats and candidate sets are used before and after waiting',()=>{
  const rows=data(205,210),models=get(timing,'models'),summary=get(timing,'summary')
  eq([rows.length,digest(models)],[540,summary.models])
  for(const t of rows){
    eq(Object.keys(t.results),t.c.slots?['base','guild','line']:['base','late','needle','raid','relief'])
    assert.ok(t.early&&t.later)
  }
  for(const k of ['Map','Unit','Table'])eq(models['early'+k].model.norm.keys,models['later'+k].model.norm.keys)
  eq(models.laterTable.model.norm.keys.filter(k=>!k.startsWith('matrix_')),models.laterUnit.model.norm.keys)
  const scored=evaluate(models,rows)
  eq(digest(scored),summary.test)
  eq(report(scored),summary.stats)
})
test('Matched neural arms use the precommitted threshold and the old panel, without loading unfinished outcomes',()=>{
  const {key,plan,previous}=setup()
  eq(key,'9357a04915ca39fc4a10aecb2e66ae31ee70785bae43a292eaf3c04649367fc1')
  eq(get(extra,'plan'),plan)
  eq([plan.split,previous.key,plan.common],['dev',plan.series,{margin:.015,cost:.5,risk:0}])
})
test('At a public movement opportunity, a blocked or undiscovered path cannot add attack options',()=>{
  const u={id:3,type:'leader',side:0,hp:12,x:1,y:2,mp:3},e={id:8,type:'leader',side:1,hp:14,x:4,y:2}
  const v={config:{},fog:true,side:0,units:[u,e]},before=digest(v)
  const p={x:3,y:2,cost:2,path:[{x:2,y:2},{x:3,y:2}]}
  const M={v4Visible:x=>x,explored:()=>true,moves:()=>[p],
    stats:()=>({attacks:[{reach:1}]}),distance:(a,b)=>Math.abs(a.x-b.x),
    v1311Exchange:s=>s.units[0].x===3?{score:4,taken:1,dealt:5,kill:.25,loss:0}:null}
  const {fixed,mobile}=reachable(M,v)
  eq(fixed,[])
  eq(mobile.map(t=>[t.id,t.target,t.gain,t.move]),[[3,8,4,true]])
  eq(reachable({...M,explored:(_,q)=>q.x!==2},v),{fixed:[],mobile:[]})
  eq(reachable({...M,defensePreview:()=>true},v),{fixed:[],mobile:[]})
  eq(digest(v),before)
})
test('Never count an unplayed strike as an actual hit or drop an idle turn',()=>{
  const x={fixed:[],mobile:[{id:1,target:2,gain:3}]}
  const rows=[[],[[1,3]],[[1,2]]].map(actual=>({x,actual,after:actual.length,staticScore:0}))
  const r=summarize(rows)
  eq([r.n,r.actual,r.attacks,r.mobile.positive,r.mobile.hits,r.mobile.covered],[3,2,2,3,2,1])
  for(let j=205;j<=210&&existsSync(join(mobility,'page-'+j+'.json'));j++){
    const p=get(mobility,'page-'+j),d=packed(join(mobility,j+'.json.gz'))
    eq([digest(d),summarize(d.samples)],[p.hash,p.stats])
  }
})
test('Retrospective reports preserve identical command outcomes and never include a future block',()=>{
  const {policy,neural}=review(5,true)
  eq([policy.retrospective.score.n,neural.retrospective.all.n,policy.forward,neural.forward],[540,540,undefined,undefined])
})
