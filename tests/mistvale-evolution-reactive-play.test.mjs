import test from 'node:test'
import assert from 'node:assert/strict'
import {M,empty} from '../scripts/mistvale-v13-auto-search.mjs'
import {installKnownForts} from '../scripts/mistvale-evolution-known-forts.mjs'
import {runtime} from '../scripts/mistvale-evolution-runtime.mjs'
import {gameFor} from '../scripts/mistvale-evolution-adaptive-stability.mjs'
import {recorder} from '../scripts/mistvale-evolution-adaptive-recipe.mjs'
import {traceHash} from '../scripts/mistvale-evolution-rescue.mjs'
import {playRules} from '../scripts/mistvale-evolution-reactive-play.mjs'

installKnownForts(runtime())
function fixture(){
  const config={seed:135,races:[0,1],size:3,fog:'all',limit:2}
  return {row:{seat:1,rival:'previous',config},pool:{champion:empty(),previous:empty()}}
}

test('Keep-only play preserves the baseline and logs complete candidate menus at all-seat offsets',t=>{
  const data=fixture(),original=M.v1313Turn,seen=new Set()
  t.mock.method(M,'v1313Turn',(v,model,...args)=>{
    assert.equal(v.config.seed,0)
    assert.equal(model.decide,undefined)
    seen.add(model.weights)
    return original(v,model,...args)
  })
  const base=playRules(data,1)
  assert.deepEqual(base.menus,[])
  assert.equal(base.hash,traceHash(base.trace))
  assert.equal(base.win,base.result.winner===data.row.seat)
  assert.ok(seen.has(data.pool.champion)&&seen.has(data.pool.previous))
  data.row.terrain=base.terrain
  const offered=[]
  const {menus,...actual}=playRules(data,1,(kind,plans,natural)=>{
    assert.equal(natural,0)
    offered.push({kind,plans})
    return natural
  })
  assert.deepEqual({...actual,menus:[]},base)
  assert.equal(data.row.config.seed,135)
  assert.deepEqual(menus.map(({kind,plans})=>({kind,plans})),offered)
  assert.ok(menus.some(m=>m.kind==='edit-axis'&&m.plans.some(p=>p.x.span===3)))
  assert.ok(menus.some(m=>m.kind!=='edit-axis'))
  assert.ok(menus[0].offset>0)
  for(const {kind,plans,choice,offset,round} of menus){
    assert.ok(kind.startsWith('edit-'))
    assert.equal(choice,0)
    assert.equal(plans[0].name,'keep')
    const [seat,r,order]=actual.trace[offset]
    assert.equal(seat,data.row.seat)
    assert.equal(round,r)
    if(kind!=='edit-axis')assert.deepEqual(plans[0].plan.actions,[order])
  }
  assert.equal(JSON.parse(JSON.stringify(menus)).length,menus.length)
})

test('A changed order reproduces the recipe evaluator on the same combat stream',()=>{
  const data=fixture(),record=recorder()
  const base=playRules(data,0)
  data.row.terrain=base.terrain
  const {menus,terrain,...observed}=playRules(data,3,(kind,plans,natural)=>{
    const choice=!record.steps.length&&kind==='edit-upgrade'?1:natural
    record.record(kind,plans,natural,choice)
    return choice
  })
  assert.equal(terrain,base.terrain)
  assert.equal(observed.combat,(base.combat+Math.imul(3,0x9e3779b9))>>>0)
  assert.equal(record.steps.length,1)
  const [edit]=menus.filter(m=>m.choice)
  assert.equal(edit.kind,'edit-upgrade')
  assert.deepEqual(edit.plans[edit.choice].plan.actions,[observed.trace[edit.offset][2]])
  const {used,...reference}=gameFor(data.row,data.pool,3,record.steps)
  assert.equal(used,1)
  assert.deepEqual(observed,reference)
})

test('Wrong terrain, malformed streams and invalid selector outputs fail before returning a result',()=>{
  const data=fixture()
  data.row.terrain='wrong'
  assert.throws(()=>playRules(data,1),/Terrain mismatch/)
  delete data.row.terrain
  for(const stream of [-1,.5,NaN,2**32])assert.throws(()=>playRules(data,stream),assert.AssertionError)
  assert.throws(()=>playRules(data,0,(_,plans)=>plans.length),/Invalid menu choice/)
})
