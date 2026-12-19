import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import test from 'node:test'
import {M} from '../scripts/mistvale-v13-auto-search.mjs'
import {assessSupport,fitSupport,strategyMenu} from '../scripts/mistvale-evolution-support.mjs'

const context={round:5,left:29,slot:6,troops:4,threats:0,heroes:0,shooters:2,hall:0,
  contact:0,risk:0,pressure:0,foes:1,army:1,local:.5,promoted:0,eliminate:1,cash:.4}
function sample(seed,{hall=0,at=1,seat=0,to='battery',gain=1}={}){
  const options=strategyMenu({...context,hall}),choice=options.findIndex(p=>p.name===to)
  assert.equal(options[0].name,'levy')
  assert.ok(choice>0)
  return {kind:'strategy',seed,seat,at,rooted:true,naturalIndex:0,choice,
    b:options[0].x,a:options[choice].x,gain,swing:Math.sign(gain)}
}
const battery={schema:1,stage:4,strategyLimit:1,heads:{
  strategy:{trees:[['achoice_battery',0,0,1]],margin:.25}
}}

test('Reconstruct full historical menus, including legal alternatives that neither searcher tried',()=>{
  const root=new URL('../training/mistvale/evolution/warmup/',import.meta.url)
  const samples=JSON.parse(gunzipSync(readFileSync(new URL('examples.json.gz',root)))).flat()
  const model=JSON.parse(readFileSync(new URL('model.json',root),'utf8'))
  const s=assessSupport(samples,model)
  assert.deepEqual([s.boards,s.switches,s.observed,s.missing],[463,431,145,286])
  assert.equal(s.reason,'coverage')
  assert.equal(s.gained-s.lost,11)
})

test('An unsupported first change cannot draw credit from a later measured edit',()=>{
  const untested=sample(11,{to:'guard'}),later=sample(11,{at:2})
  const measured=sample(12),anotherChoice=sample(12,{to:'guard'})
  const edited={...sample(13),rooted:false}
  const s=assessSupport([later,untested,measured,anotherChoice,edited],battery)
  assert.deepEqual([s.boards,s.switches,s.missing,s.gained],[2,2,1,1])
  assert.equal(s.gain,1)
  assert.equal(s.coverage,.5)
  assert.equal(s.reason,'coverage')
})

test('Detect inconsistent baseline and alternate actions and exclude arena seed ranges',()=>{
  const row=sample(1)
  const check=change=>assessSupport([{...row,...change}],battery)
  assert.throws(()=>check({naturalIndex:1}),/V13.12/)
  assert.throws(()=>check({b:{...row.b,parentValue:123}}),/Baseline strategy/)
  assert.throws(()=>check({choice:1}),/Edited strategy/)
  assert.throws(()=>check({choice:99}),/Unknown strategy/)
  assert.throws(()=>check({seed:0x80000000}),/training seed/)
  assert.throws(()=>check({seed:0xc0000000}),/training seed/)
})

test('Learn a public state distinction in four held-out folds and export a single strategy head',()=>{
  const rows=Array.from({length:80},(_,i)=>sample(i+1,{hall:i%2,gain:i%2?1:-1}))
  const result=fitSupport(rows)
  assert.deepEqual(fitSupport(rows.toReversed()),result)
  const {model,stats}=result
  assert.equal(stats.accepted,true)
  assert.equal(stats.stable,4)
  assert.equal(stats.validation.gained,40)
  assert.equal(stats.validation.lost,0)
  assert.equal(stats.validation.missing,0)
  assert.equal(model.strategyLimit,1)
  assert.deepEqual(Object.keys(model.heads),['strategy'])
  assert.doesNotMatch(JSON.stringify(model),/round|seed|race|swing|winner|left/)
  for(const hall of [0,1]){
    const options=strategyMenu({...context,hall})
    const pick=M.v13AutoPick('strategy',options,JSON.parse(JSON.stringify(model)))
    assert.equal(options[pick].name,hall?'battery':'levy')
  }
})

test('Repeated maps, incomplete coverage and zero or negative gains cannot replace the baseline',()=>{
  const same=Array.from({length:24},(_,i)=>sample(i%6+1,{seat:Math.floor(i/6)}))
  const sparse=Array.from({length:40},(_,i)=>sample(i+1,i<16?{}:{to:'guard',gain:0}))
  assert.equal(assessSupport(same,battery).maps,6)
  assert.equal(assessSupport(sparse,battery).coverage,.4)
  const rows=gain=>Array.from({length:40},(_,i)=>sample(i+1,{gain}))
  for(const data of [same,sparse,rows(0),rows(-1)]){
    const {model,stats}=fitSupport(data)
    assert.equal(stats.accepted,false)
    assert.deepEqual(model.heads,{})
    assert.equal(model.strategyLimit,1)
    assert.equal(stats.folds.reduce((s,t)=>s+t.held.boards,0),stats.boards)
  }
})
