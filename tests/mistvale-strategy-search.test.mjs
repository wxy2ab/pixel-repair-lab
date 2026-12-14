import test from 'node:test'
import assert from 'node:assert/strict'
import {M,lesson,orders} from '../scripts/mistvale-strategy-runtime.mjs'
import {row,readJob,jobs} from '../scripts/mistvale-strategy-samples.mjs'
await import('../games/mistvale/strategy-calibration.js')
await import('../games/mistvale/strategy-weights.js')
const prior=M.superPlan
await import('../games/mistvale/strategy-pilot.js')
const expedition=opts=>M.createExpedition({seed:650,sides:2,mode:'war',race:5,size:0,difficulty:2,...opts})

test('alpha beta gives the same complete root ranking as exhaustive traversal of the selected branches',()=>{
  const s=expedition()
  const original=structuredClone(s)
  const opts={depth:4,samples:1,width:4}
  const bounded=M.strategySearch(s,opts)
  const full=M.strategySearch(s,{...opts,prune:false})
  assert.deepEqual(bounded.ranked,full.ranked)
  assert.ok(bounded.stats.turns<full.stats.turns)
  assert.ok(bounded.stats.cuts>0)
  assert.deepEqual(s,original)
  for(const {opening,plan,score} of bounded.ranked){
    assert.deepEqual(opening[0],plan.action)
    assert.ok(Math.abs(score)<=1)
    assert.ok(M.act(structuredClone(s),plan.action))
  }
})

test('the minimizer chooses the lower reply and the root maximizes its expected worst reply',()=>{
  const s=expedition({seed:960}),samples=2
  const {ranked}=M.strategySearch(s,{width:3,depth:2,samples})
  const salt=s.units.reduce((n,u)=>Math.imul(n^(u.x+31*u.y+971*u.hp),16777619),2166136261)
  const stream=(depth,i)=>Math.imul(depth+1,0x9e3779b9)^Math.imul(i+1,0x735a2d97)^salt^0x4356fa23
  for(const result of ranked){
    const scores=[]
    for(let i=0;i<samples;i++){
      const first=M.strategyFork(s,stream(0,i))
      M.strategyTurn(first,result.plan)
      const pair=M.strategyReplies(first).slice(0,2).map(reply=>{
        const after=M.strategyFork(first,stream(1,i))
        M.strategyTurn(after,reply)
        return M.strategyValue(after)
      })
      scores.push(Math.min(...pair))
    }
    assert.deepEqual(scores,result.values)
    assert.ok(result.score<=ranked[0].score)
  }
})

test('the evaluator and policy never peek at live random streams or mutate game state',()=>{
  const s=lesson(10000).s
  const expected=M.strategySearch(s,{depth:2,width:3})
  const chosen=M.strategyDecision(s)
  for(const [object,key] of [[s,'seed'],[s,'rng'],[s.eco,'rng']]){
    Object.defineProperty(object,key,{get(){throw Error('Read live random stream')}})
  }
  assert.deepEqual(M.strategySearch(s,{depth:2,width:3}),expected)
  assert.deepEqual(M.strategyDecision(s),chosen)
  assert.ok(Number.isFinite(M.strategyDelta(s,chosen.action)))
  assert.equal(M.strategyDelta(s,{kind:'recruit',type:'bogus'}),null)
})

test('wins and losses dominate any stockpile, action deltas use actual costs, no state or UI fields are added',()=>{
  const s=expedition()
  const saved=structuredClone(s)
  const buy={kind:'economy',op:'buy',type:'wood'}
  const next=structuredClone(s)
  assert.ok(M.act(next,buy))
  assert.ok(next.gold[0]<s.gold[0])
  assert.equal(M.strategyDelta(s,buy,1),M.strategyValue(next)-M.strategyValue(s))
  assert.deepEqual(Object.keys(M.strategyBalance(M.strategyParts(s))),['field','potential'])
  assert.equal(M.strategyValue({...s,phase:'won'}),1)
  assert.equal(M.strategyValue({...s,phase:'lost'}),-1)
  assert.deepEqual(s,saved)
  assert.deepEqual(M.superPlan(s,orders),prior(s,orders))
  const plan=M.superPlan(s,{...orders,strategyTrial:true})
  assert.ok(M.act(structuredClone(s),plan.action))
  assert.ok(!JSON.stringify(plan).match(/strategy|potential|fieldValue|score|战力值|战略值/))
  assert.deepEqual(s,saved)
})

test('decline hidden, multi-side and puzzle searches and preserve their ordinary controller',()=>{
  for(const cfg of [{fog:'all'},{sides:3},{mode:'puzzle'}]){
    const s=expedition(cfg)
    assert.equal(M.strategySearch(s),null)
    assert.equal(M.strategyDecision(s),null)
    assert.deepEqual(M.superPlan(s,{...orders,strategyTrial:true}),prior(s,orders))
  }
})

test('each archived partition can regenerate a row and replay the warmup with the real engine',()=>{
  const used=new Set()
  for(const job of jobs)for(let i=0;i<job.size;i++){
    assert.ok(!used.has(job.start+i))
    used.add(job.start+i)
  }
  for(const split of ['calibration','train','validation','test']){
    const job=jobs.find(j=>j.split===split)
    const first=readJob(job)[0]
    const live=M.createExpedition(first.s.config)
    for(const turn of first.path)for(const a of turn)assert.ok(M.act(live,a))
    assert.deepEqual(JSON.parse(JSON.stringify(live)),first.s)
    assert.deepEqual(JSON.parse(JSON.stringify(row(job.start,split))),first)
    if(split!=='calibration'){
      const selected=first.trials.map(t=>M.strategyRank(t.x))
      assert.deepEqual(M.strategyDecision(live),first.trials[selected.indexOf(Math.max(...selected))].plan)
    }
  }
})
