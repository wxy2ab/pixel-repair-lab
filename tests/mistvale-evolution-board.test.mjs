import assert from 'node:assert/strict'
import test from 'node:test'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {root} from '../scripts/mistvale-evolution-jobs.mjs'
import {runtime} from '../scripts/mistvale-evolution-runtime.mjs'
import {installKnownForts} from '../scripts/mistvale-evolution-known-forts.mjs'
import {source} from '../scripts/mistvale-evolution-fork-source.mjs'
import {auditOne} from '../scripts/mistvale-evolution-board-audit.mjs'
import {candidates,lanes} from '../scripts/mistvale-evolution-board-lanes.mjs'
import {select} from '../scripts/mistvale-evolution-board-search.mjs'
import {compare} from '../scripts/mistvale-evolution-board-stock.mjs'
import {plan} from '../scripts/mistvale-evolution-board-pass.mjs'
import {reserve} from '../scripts/mistvale-evolution-board-stay.mjs'

const M=runtime()
const archive=join(root,'training/mistvale/evolution/reactive/control/summary.json')
const skip=!existsSync(archive)
function original(){
  const db=source()
  return db.load(db.tasks[4])
}

test('Same unit and movement budget can have different evasion and identical strategic scores',{skip},()=>{
  const record=original()
  const restore=installKnownForts(M)
  try{
    const {round,low,high,changed}=auditOne(M,record)
    assert.equal(round,5)
    assert.equal(low.action.id,high.action.id)
    assert.equal(M.distance(low.action,high.action),1)
    assert.equal(low.remaining,high.remaining)
    assert.ok(low.evade<high.evade)
    assert.deepEqual(changed,[])
    assert.deepEqual(low.scores,high.scores)
    assert.equal(low.choice,high.choice)
    assert.deepEqual(low.rules,high.rules)
  }finally{restore()}
})

test('The terrain search rediscovers the better firing cell without consulting future outcomes',{skip},()=>{
  const record=original()
  const point=candidates(M,record).find(t=>t.offset===568)
  assert.ok(point)
  const {before,after,options}=point
  assert.deepEqual(options.control,record.base.trace.slice(568,570).map(t=>t[2]))
  assert.deepEqual(options.position[1],options.control[1])
  assert.deepEqual(options.position[0],{...point.original,y:20})
  assert.equal(before.cost,after.cost)
  assert.equal(after.power-before.power,15)
  assert.ok(after.alternatives<before.alternatives)
  assert.ok(after.pressure<before.pressure&&after.dealt>before.dealt)
  assert.ok(after.taken<=before.taken&&after.kill>before.kill)
  assert.equal(after.dealt.toFixed(2),'22.36')
})

test('Reject unrelated commands and nonvisible targets before evaluating possible destinations',()=>{
  const move={kind:'move',id:1},attack={kind:'attack',id:1,target:2,attack:0}
  const engine={v4Visible:()=>({units:[{id:1,mp:4},{id:5,type:'leader',hp:8}]})}
  assert.deepEqual(lanes(engine,{},move,{...attack,id:3}),[])
  assert.deepEqual(lanes(engine,{},move,{...attack,kind:'skill'}),[])
  assert.deepEqual(lanes(engine,{},move,attack),[])
  const remnant={v4Visible:()=>({units:[{id:1,mp:4},{id:2,side:1}]})}
  assert.deepEqual(lanes(remnant,{},move,attack),[])
})

test('A sale at the same price can remove a legal upgrade without changing the strategic observation',{skip},()=>{
  const db=source(),record=db.load(db.tasks[18])
  const {gem,crystal,price}=compare(M,record)
  assert.equal(gem.gold,crystal.gold)
  assert.equal(gem.used,crystal.used)
  assert.ok(gem.stock.gem<price.gem&&crystal.stock.gem>=price.gem)
  assert.equal(gem.canUpgrade,false)
  assert.equal(crystal.canUpgrade,true)
  assert.deepEqual(gem.x,crystal.x)
  assert.equal(gem.choice,crystal.choice)
})

test('Predicted pass and shoulder are distinct reachable cells for the same frontliner',{skip},()=>{
  const record=original()
  const {step,hold,side,before,options,round,offset}=plan(M,record)
  assert.equal(round,29)
  assert.equal(record.base.trace[offset][1],round)
  assert.ok(record.base.trace[offset-1][0]!==record.proof.row.seat)
  assert.equal(M.distance(hold.a,step),0)
  assert.equal(M.distance(side.a,step),1)
  assert.equal(hold.a.id,side.a.id)
  assert.equal(hold.terrain,side.terrain)
  assert.equal(hold.cost,side.cost)
  assert.ok(step.choke>0&&hold.field.denial>before.denial)
  assert.deepEqual(options,{side:[side.a],hold:[hold.a]})
})

test('A promoted unit keeps its post. Other seats, future turns and the real unit remain unchanged',()=>{
  const unit={id:98,side:0,x:10,y:19,mp:2,acted:false}
  const v={round:29,seat:1,units:[unit]}
  const engine={distance:M.distance,v1313Turn:()=>({next(live){
    const u=live.units[0]
    return u.acted?{kind:'move',id:101}:{kind:'move',id:98}
  }})}
  const player=reserve(engine,1,29,{id:98,x:10,y:19,z:0})
  assert.equal(player.v1313Turn(v,{}).next(v).id,101)
  for(const other of [{...v,seat:0},{...v,round:30}]){
    assert.equal(player.v1313Turn(other,{}).next(other).id,98)
  }
  assert.equal(unit.acted,false)
  assert.equal(unit.mp,2)
  assert.equal(engine.v1313Turn().next(v).id,98)
})

test('Retry can rewind, skip duplicate edits, or improve a winning line without overwriting its attack',()=>{
  const point=offset=>({offset,options:{position:[{kind:'move',id:1},{kind:'attack',id:1}]}})
  const at=offset=>({point:point(offset),arm:'position'})
  const history=[{chain:[],result:{win:false,rounds:40}},
    {chain:[at(8)],result:{win:false,rounds:39}}]
  const propose=j=>j?[point(9),point(10)]:[point(8),point(3)]
  assert.deepEqual(select(history,propose),{parent:0,point:point(3)})
  history[1].result.win=true
  assert.deepEqual(select(history,propose),{parent:1,point:point(10)})
  assert.equal(select(history,j=>[point(j?9:8)]),undefined)
})
