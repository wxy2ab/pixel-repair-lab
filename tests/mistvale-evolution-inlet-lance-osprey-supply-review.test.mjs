import test from 'node:test'
import assert from 'node:assert/strict'
import {M} from '../scripts/mistvale-v11-runtime.mjs'
import {diagnose,targets,summary} from '../scripts/mistvale-evolution-inlet-lance-osprey-supply-review.mjs'

function town(actions=0,gold=0,building='academy'){
  const v=M.createExpedition({mode:'city',sides:2,seed:74,race:0,buildings:5,
    ...(actions?{townLimits:{actions}}:{})})
  const lord=v.units.find(u=>!u.side&&u.type==='leader'),stock=M.ecoStock(v,0)
  for(const k in stock)stock[k]=0
  v.gold[0]=gold
  if(building)v.eco.sites[M.economy.plotIndex(v,building)]={type:building,side:0,level:1}
  return {v,lord,stock}
}
function inspect(v){
  const before=structuredClone(v),limits=M.townLimits(v),quote=M.economy.quote,orders=M.v11Orders
  const t=diagnose(M,v)
  assert.deepEqual(v,before)
  assert.deepEqual(M.townLimits(v),limits)
  assert.equal(M.economy.quote,quote)
  assert.equal(M.v11Orders,orders)
  return t
}
test('selection uses all alarms and the absence of both offers, never outcomes',()=>{
  assert.deepEqual(targets({alarms:[0,3,1,2],seats:[{},{},{vigor:{r:8}},{mist:{r:7}}]}),[1])
  assert.throws(()=>targets({alarms:[],seats:[{}]}))
})
test('minimum gold supplement buys the missing stock and pays for the lesson',()=>{
  const {v}=town(0,4),t=inspect(v)
  assert.equal(t.category,'goldOnly')
  assert.equal(t.gold.extra,11)
  assert.equal(t.both.extra,11)
  assert.deepEqual(t.gaps.vigor.missing,{stone:3,gem:1})
  assert.equal(t.material.vigor.trades,0)
  const trial=structuredClone(v)
  trial.gold[0]+=t.gold.extra
  for(const a of t.gold.plans.vigor.actions)assert.ok(M.act(trial,a))
  assert.equal(trial.gold[0],0)
})
test('unlimited town, unspent allowance and direct material reserves are different scenarios',()=>{
  const a=inspect(town(1,15).v)
  assert.equal(a.category,'townOnly')
  assert.equal(a.townOnly.vigor.trades,2)
  assert.equal(a.reset.vigor,null)
  assert.equal(a.material.vigor.type,'vigor')
  const {v,stock}=town(1,15)
  stock.stone=3;stock.gem=1
  assert.ok(M.act(v,{kind:'economy',op:'buy',type:'wood',amount:1}))
  const b=inspect(v)
  assert.equal(b.category,'townOnly')
  assert.equal(b.used.actions,1)
  assert.equal(b.gaps.vigor.blocked,'actions')
  assert.equal(b.reset.vigor.type,'vigor')
  assert.equal(b.material.vigor,null)
})
test('when both constraints bind, neither isolated relaxation creates an offer',()=>{
  const t=inspect(town(1,2).v)
  assert.equal(t.category,'bothRequired')
  assert.equal(t.gold,null)
  assert.equal(t.townOnly.vigor,null)
  assert.equal(t.both.extra,13)
  assert.equal(t.both.plans.vigor.type,'vigor')
})
test('blocked slots and missing buildings can overlap in the same recipe and seat',()=>{
  const {v,lord}=town(0,100,null)
  lord.training={attribute:'march'};lord.gear='prism';lord.tonic={item:'hawkbrew',until:2}
  const t=inspect(v)
  assert.equal(t.category,'structural')
  assert.equal(t.gaps.vigor.slot,'march')
  assert.equal(t.gaps.cloak.slot,'prism')
  assert.equal(t.gaps.oakbalm.slot,'hawkbrew')
  const totals=summary([{j:51,alarms:2,...t}])
  assert.equal(totals.seats,1)
  assert.equal(totals.alarms,2)
  assert.equal(totals.allBuildingsMissing,1)
  assert.equal(totals.anyOccupied,1)
  assert.deepEqual(totals.restrictions.veilmist,{slot:1,building:1,both:1,feasible:0})
})
test('existing supplies bypass building requirements, private streams are never read',()=>{
  const {v}=town(1,0,null)
  v.bag.oakbalm=1
  for(const [o,k] of [[v,'seed'],[v,'rng'],[v.eco,'rng']])
    Object.defineProperty(o,k,{get(){throw Error('Unexpected private input')},enumerable:true})
  const t=diagnose(M,v)
  assert.equal(t.category,'available')
  assert.equal(t.baseline.mist.type,'oakbalm')
  assert.equal(t.gaps.oakbalm.building,false)
  assert.equal(v.bag.oakbalm,1)
})
