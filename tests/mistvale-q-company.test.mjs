import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {M,qMap,dir,read,game,playRound,outcome} from '../scripts/mistvale-company-runtime.mjs'
import {prepare,continuation} from '../scripts/mistvale-company-fit.mjs'
const meta=name=>JSON.parse(readFileSync(new URL(name+'.json',dir)))
const deployed=()=>import('../games/mistvale/q-company-weights.js')

test('decisive victory needs speed, a healthy leader and at most one casualty. No loss beats a victory',()=>{
  const s=qMap(4410),limit=M.mapOf(s).limit
  const u=s.units.find(v=>!v.side&&v.type==='leader')
  u.hp=M.stats(u).hp
  s.phase='won'
  s.round=Math.floor(.4*limit)
  const high=outcome(s,1)
  assert.ok(high.decisive&&high.score>outcome(s,2).score)
  assert.ok(outcome(s,0).score>high.score)
  assert.equal(outcome(s,2).decisive,false)
  s.round++
  assert.equal(outcome(s,0).decisive,false)
  s.round=1
  u.hp=Math.floor(M.stats(u).hp*.7)
  assert.equal(outcome(s,0).decisive,false)
  s.round=limit
  const slow=outcome(s,100)
  s.phase='lost'
  s.reason='timeout'
  assert.ok(slow.score>outcome(s,0).score)
  assert.equal(outcome(s,0).decisive,false)
})

test('same-map replay retains the best complete score and compares the first differing decision',()=>{
  const row=read(meta('refine').jobs[0].file)
  const {groups}=prepare([row])
  let best=0
  for(const [i,t] of row.trials.entries()){
    if(t.score>row.trials[best].score)best=i
    assert.equal(t.best,best)
  }
  assert.equal(row.best,best)
  assert.ok(row.trials.length>=3)
  const check=row.trials.at(-1),source=row.trials[row.trials.at(-2).best]
  assert.equal(check.moves[0],source.moves[0])
  assert.ok(groups[0].preferences.every(p=>p.good!==p.bad&&p.gap>=.02))
  const result=game(qMap(row.index),s=>check.moves[s.round-1],true,false)
  const {path,best:incumbent,...saved}=check
  assert.deepEqual(result,saved)
  const wrong=structuredClone(row)
  wrong.trials[1].path[0].x[0]++
  assert.throws(()=>prepare([wrong]),/Different start/)
  assert.equal(continuation(.6,[.1,.7],[.8,.2]),.99*(.75*.6+.25*.2))
})

test('all options use real orders, stock prices and a new board for every issued command',()=>{
  const start=qMap(4085)
  for(const [i] of M.companyNames.entries()){
    const expected=structuredClone(start)
    const n=playRound(expected,i)
    let live=structuredClone(start),steps=0
    const order=M.companyCommands(live,i)
    while(live.phase==='playing'&&live.round===1){
      const cmd=live.side?M.ai(live):order(live)
      live=structuredClone(live)
      assert.ok(M.act(live,cmd))
      assert.ok(++steps<=n)
    }
    assert.equal(order(live),null)
    assert.deepEqual(live,expected)
    assert.ok(M.valid(live))
  }
})

test('recruitment never adds together mutually exclusive sales on capped city turns',()=>{
  for(const [index,mode] of [[11011,2],[11026,3]]){
    const s=qMap(index)
    const historic=M.companyCommands(s,mode,false)
    const live=M.companyCommands(s,mode)
    for(let n=0;n<3;n++){
      const a=live()
      assert.deepEqual(a,historic())
      assert.ok(M.act(s,a))
    }
    const sale=historic(),current=live()
    assert.equal(sale.op,'sell')
    const income=M.economy.quote(s,sale).gold
    const cheapest=Math.min(...M.recruitTypes(s).map(type=>M.stats(M.twilightUnit(s,{type,side:0})).cost))
    assert.ok(s.gold[0]+income<cheapest)
    assert.notEqual(current.op,'sell')
    assert.ok(M.act(s,current))
  }
})

test('the ensemble estimates returns only from visible features and does not issue its own orders',async()=>{
  await deployed()
  const s=qMap(4090),saved=structuredClone(s)
  const choice=M.companyTurn(s)
  assert.ok(choice.values.every(q=>Number.isFinite(q)&&q>=-1&&q<=1))
  assert.equal(choice.q,Math.max(...choice.values))
  assert.deepEqual(saved,s)
  assert.equal(M.companyTurn({...s,fog:true}),null)
  assert.equal(M.companyTurn({...s,side:1}),null)
  for(const [obj,key] of [[s,'seed'],[s,'rng'],[s.eco,'rng']])
    Object.defineProperty(obj,key,{get(){throw Error('Read private stream')}})
  assert.deepEqual(M.companyTurn(s).values,choice.values)
  assert.equal(M.companyState(s).length,88)
  assert.equal(M.companyModel.nets.length,3)
})

test('published weights reproduce a fresh one-shot game. Trials never leak into the evaluation sets',async()=>{
  await deployed()
  const {test,select}=meta('benchmark')
  const used=new Set(),held=new Set()
  for(const f of ['initial','refine','champions'])for(const j of meta(f).jobs){
    if(j.part==='dev'||j.part==='check')held.add(j.index)
    else used.add(j.index)
  }
  for(const {jobs} of [select,test])for(const j of jobs)for(let i=j.base;i<j.base+j.count;i++){
    assert.ok(!used.has(i)&&!held.has(i))
    held.add(i)
  }
  for(const index of used)assert.ok(!held.has(index))
  const row=read(test.jobs[0].file)[0]
  const result=game(qMap(row.index),s=>{
    const c=M.companyTurn(s)
    assert.deepEqual(c.values,row.model.trace[s.round-1].values)
    return c.index
  })
  const {trace,turns,...record}=row.model
  assert.equal(trace.length,turns)
  assert.deepEqual(result,record)
})
