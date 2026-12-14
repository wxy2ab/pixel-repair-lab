import test from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {fileURLToPath} from 'node:url'
import {fixture,mix} from '../scripts/mistvale-budget-drills.mjs'

for(const name of ['campaign','units','creatures','abilities','heroes','studies','hero-ai',
  'items','gear-advisor','pack-gear','scenarios','expeditions','puzzles','economy','tactics',
  'engine','operations','wild','missions','stories','library','transport','domains','world',
  'fog-chapters','fog','super-invest','super-economy','super-budget','budget-weights'])
  await import('../games/mistvale/'+name+'.js')
const M=globalThis.MV
const orders={style:'balanced',focus:0,heroMode:'assist',super:true}
const data=name=>new URL('../training/mistvale/budget-v2/'+name,import.meta.url)
const json=name=>JSON.parse(readFileSync(data(name),'utf8'))
const metrics=json('metrics.json')
const rows=gunzipSync(readFileSync(data('episodes.jsonl.gz'))).toString().trim().split('\n').map(x=>JSON.parse(x))

test('all episodes are logged prior to filtering and every seed has a single split',()=>{
  assert.ok(rows.length>=5000)
  assert.equal(rows.length,metrics.scenarios)
  assert.equal(new Set(rows.map(r=>r.seed)).size,rows.length)
  const valid=rows.filter(r=>r.x)
  assert.ok(valid.length>=5000)
  assert.equal(valid.length,metrics.pairs)
  assert.equal(json('observations.json').length,M.budgetWeights.length)
  for(const r of rows){
    assert.ok(r.index>=60)
    assert.equal(r.seed,mix(3010000+r.index))
    const group=mix(r.index^0xbadca11)%20
    assert.equal(r.split,group<12?'train':group<15?'validation':'holdout')
    if(!r.x){assert.ok(r.skip);continue}
    assert.equal(r.x.length,M.budgetWeights.length)
    assert.ok(r.x.every(Number.isFinite))
    assert.ok([2,3].includes(r.horizon))
    for(const outcome of [r.field,r.development]){
      assert.ok(Math.abs(outcome.value)<=1)
      if(outcome.outcome==='playing')assert.equal(outcome.ticks.length,r.horizon)
      else assert.equal(outcome.value,outcome.outcome==='won'?1:-1)
    }
  }
  for(const [split,report] of Object.entries(metrics.splits)){
    assert.equal(report.count,valid.filter(r=>r.split===split).length)
    assert.equal(report.stage.length,3)
    assert.equal(report.stage.reduce((sum,g)=>sum+g.count,0),report.count)
  }
  assert.equal(M.budgetEnabled,metrics.deployed)
  if(M.budgetEnabled)for(const k of ['validation','holdout']){
    const result=metrics.splits[k]
    assert.ok(result.versusField.gain>0&&result.versusDevelopment.gain>0)
  }
})

test('cached model and split reports are deterministic without new rollouts',()=>{
  const script=fileURLToPath(new URL('../scripts/train-mistvale-budget.mjs',import.meta.url))
  execFileSync(process.execPath,[script,'--refit','--verify'],{timeout:30000})
  assert.deepEqual(json('candidate.json').weights,M.budgetWeights)
})

test('the 40-observation model still evaluates its original feature prefix',()=>{
  const legacy=json('legacy.json')
  assert.equal(legacy.length,40)
  const s=M.createExpedition({mode:'war',seed:880083,race:5,project:'off',fog:'all'})
  const a=M.standardAI(s,orders),plan=M.superInvestment(s,orders,a)??{}
  const x=M.budgetFeatures(s,a,plan)
  assert.ok(x.length>legacy.length)
  assert.equal(M.budgetValue(s,legacy,a,plan),legacy.reduce((z,w,i)=>z+w*x[i],0))
  assert.equal(M.budgetValue(s,[1],a,plan),0)
  const before=M.budgetValue(s,M.budgetWeights,a,plan)
  for(const v of s.units)if(v.side&&!M.explored(s,v))v.hp=1
  s.rng++
  s.eco.rng++
  assert.equal(M.budgetValue(s,M.budgetWeights,a,plan),before)
})

test('the fallback preserves the planner and even a strong score cannot override a hard veto',()=>{
  const s=M.createExpedition({mode:'war',seed:38022,project:'off'})
  const a={kind:'economy',op:'build',type:'mill'}
  const goal={kind:'economy',op:'build',type:'market'}
  const previous=M.budgetWeights,enabled=M.budgetEnabled
  try{
    M.budgetWeights=Object.freeze(previous.map((_,i)=>i===0?1:0))
    M.budgetEnabled=false
    assert.equal(M.fieldBudget(s,orders,a,{goal,action:goal}),null)
    M.budgetEnabled=true
    assert.equal(M.fieldBudget(s,orders,a,{action:null}),null)
    assert.equal(M.fieldBudget(s,orders,a,{goal,action:a}),null)
    assert.equal(M.fieldBudget(s,orders,a,{goal,action:goal}).action,a)
    assert.ok(M.act(s,a))
  }finally{
    M.budgetWeights=previous
    M.budgetEnabled=enabled
  }
})

test('saved observations replay from the same snapshots, without hidden seed input',()=>{
  for(const stage of [0,1,2]){
    const r=rows.find(r=>r.x&&r.stage===stage&&r.split==='validation'&&r.round===1)
    const {s}=fixture(M,r.index)
    for(let i=0;i<80;i++){
      const a=M.standardAI(s,orders)
      const plan=M.superInvestment(s,orders,a)
      if(plan?.goal&&JSON.stringify(a)===JSON.stringify(r.action)){
        const before=structuredClone(s)
        assert.deepEqual(M.budgetFeatures(s,a,plan),r.x)
        const chosen=M.fieldBudget(s,orders,a,plan)
        assert.deepEqual(s,before)
        if(chosen)assert.deepEqual(chosen.action,a)
        assert.ok(M.act(s,chosen?.action??plan.action??a))
        break
      }
      assert.ok(i<79&&M.act(s,a))
    }
  }
})
