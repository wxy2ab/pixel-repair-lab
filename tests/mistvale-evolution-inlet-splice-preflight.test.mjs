import assert from 'node:assert/strict'
import test from 'node:test'
import {digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {validate,prefix,validateSources} from '../scripts/mistvale-evolution-inlet-splice-preflight.mjs'

const key='a'.repeat(64),hash='b'.repeat(64)
const plan={split:'search',revision:key,limit:36000}
const check=(lane,n,fields,files)=>prefix(lane,key,n,hash,{...plan,...fields},files)
const series={begin:72,limit:36,trained:'41c9ca5278cba93132d96e7b2615da59383c2067b03343768c193bb608533344'}
test('only the five SEARCH workers can be verified, with a pinned version and plan',()=>{
  for(const name of ['duet-loop','splice-check','splice-timing','ladder-arena','../splice-lab','splice-lab/'])
    assert.throws(()=>validate(name,key,6,hash))
  assert.throws(()=>validate('splice-budget','../',1,hash))
  assert.throws(()=>validate('splice-cut',key,1,''))
  assert.throws(()=>check('splice-cut',1,{split:'dev'},['closed-0.json']))
  assert.throws(()=>check('splice-budget',1,{revision:hash},['closed-0.json']))
  assert.throws(()=>validate('splice-cut',key,1.5,hash))
  assert.throws(()=>validate('splice-lab',key,36000,hash))
})
test('budget and cutoff start at zero and reject missing, extra or completed prefixes',()=>{
  for(const lane of ['splice-budget','splice-cut']){
    check(lane,2,{},['closed-1.json','closed-0.json'])
    for(const files of [['closed-1.json'],['closed-0.json','closed-2.json'],
      ['closed-0.json','closed-1.json','checked-2.json'],['closed-0.json','closed-1.json','summary.json']])
      assert.throws(()=>check(lane,2,{},files))
  }
})
test('lab is counted in maps, with one committed seal per six and a separate unfinished block',()=>{
  const files=['closed-5.json','closed-11.json','block-12']
  assert.deepEqual(check('splice-lab',12,{size:6},files),{begin:0,step:6,limit:36000})
  for(const n of [0,2,5,6,11,13])assert.throws(()=>check('splice-lab',n,{size:6},files))
  assert.throws(()=>check('splice-lab',12,{size:6},['closed-0.json','closed-6.json']))
  assert.throws(()=>check('splice-lab',12,{size:1},files))
})
test('both nonzero origins pass lengths rather than absolute indices to run',()=>{
  const f={begin:48,limit:35952,unseen:54}
  check('splice-forward',2,f,['closed-48.json','closed-49.json'])
  assert.throws(()=>check('splice-forward',2,f,['closed-0.json','closed-1.json']))
  assert.throws(()=>check('splice-forward',0,f,['plan.json']))
  check('splice-timing-series',1,series,['closed-72.json'])
  assert.throws(()=>check('splice-timing-series',1,series,['closed-71.json']))
  for(const n of [36,72])assert.throws(()=>validate('splice-timing-series',key,n,hash))
})
test('only a pristine, frozen waiting series qualifies before its first map',()=>{
  check('splice-timing-series',0,series,['plan.json'])
  assert.throws(()=>check('splice-timing-series',0,{...series,trained:key},['plan.json']))
  for(const extra of ['trainer.pid','map-72','closed-72.json','pause','STOP'])
    assert.throws(()=>check('splice-timing-series',0,series,['plan.json',extra]))
})
test('reject disconnected upstream SEARCH plans and mismatched source splits',()=>{
  const teacher={...plan},climb={...plan,source:digest(teacher)}
  const budget={...plan,source:digest(climb),pilot:50}
  const lab={...plan,source:digest(budget),size:6}
  const forward={...plan,limit:35952,begin:48,checkpoint:key}
  const parents=[teacher,climb,budget,lab,forward]
  validateSources('splice-budget',budget,...parents)
  validateSources('splice-cut',{source:digest(budget)},...parents)
  validateSources('splice-lab',lab,...parents)
  validateSources('splice-forward',forward,...parents)
  validateSources('splice-timing-series',series,...parents)
  for(const i of parents.keys()){
    const bad=structuredClone(parents)
    bad[i].split='dev'
    assert.throws(()=>validateSources('splice-timing-series',series,...bad))
  }
  assert.throws(()=>validateSources('splice-lab',{source:hash},...parents))
})
