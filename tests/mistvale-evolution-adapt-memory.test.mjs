import test from 'node:test'
import assert from 'node:assert/strict'
import {commit,scene,update} from '../scripts/mistvale-evolution-adapt-memory.mjs'
import {query,order} from '../scripts/mistvale-evolution-adapt-budget.mjs'
import {posture,changes,supply} from '../scripts/mistvale-evolution-adapt-play.mjs'
import {count} from '../scripts/mistvale-evolution-adapt-stats.mjs'
const win={hash:'a',win:true,rounds:22,losses:9,actions:1800,timeout:false}
const loss={hash:'b',win:false,rounds:21,losses:15,actions:900,timeout:false}
const row={players:3,scene:scene(null,null,3,1),available:{pressure:true,flank:true},
  results:{base:loss,pressure:win,flank:loss}}
test('alternative outcomes, map identifiers and the current block never enter ranking',()=>{
  const before=commit({},row)
  const db=update({},[row])
  const expected=commit(db,row)
  const blind={...row,i:1,seat:2,results:{base:loss,get pressure(){throw Error('leak')}}}
  assert.deepEqual(commit(db,blind),expected)
  assert.deepEqual(order(db,[row],blind,2000),order(db,[row],row,2000))
  assert.equal(before.firstScores[0].n,0)
  assert.equal(expected.firstScores[0].n,1)
  assert.deepEqual(count([row]).all.pressure,{n:1,won:1,lost:0,timeout:0,flipped:1,dropped:0,changed:1})
})
test('polishing a win requires both time and casualties to be no worse',()=>{
  const t={...row,results:{base:win,pressure:{...win,losses:11,rounds:12},flank:{...win,losses:8}}}
  const model=update({},[t])
  assert.equal(model['polish/pressure/'].hits,0)
  assert.equal(model['polish/flank/'].hits,1)
  assert.equal(model['rescue/pressure/'],undefined)
})
test('a timeout during retry cannot reveal its result or unlock another game',()=>{
  const t={...row,results:{...row.results,pressure:{actions:1100,get win(){throw Error('leak')}}}}
  assert.deepEqual(query(t,()=> 'pressure',1000),{best:'base',used:[],partial:'pressure',spent:1000})
  assert.deepEqual(query(row,(_,prev,hit)=>prev&&hit?'flank':'pressure',2700),
    {best:'pressure',used:['pressure','flank'],partial:null,spent:2700})
})
test('only quiet multiplayer approaches reserve a turn, and a visible threat cancels it',()=>{
  const s={round:8,roles:Array(6).fill({reach:3}),teams:[{seen:2,press:.55}],zones:[{step:3}],strong:true,move:{id:2},
    defending:true,deployment:{before:{screens:0,evasion:10},after:{screens:0,evasion:16}}}
  assert.ok(posture(s,3,'reserve').prepare)
  assert.ok(posture(s,4,'guard').protect)
  assert.equal(posture(s,2,'reserve').prepare,false)
  s.teams.push({seen:2,press:.6})
  assert.deepEqual(posture(s,4,'reserve'),{prepare:false,contested:true,imminent:false,protect:true})
  s.teams=[{intent:'lord'}]
  assert.equal(posture(s,4,'reserve').prepare,false)
  const v={gold:[19],bag:{}}
  assert.equal(supply({v11Orders:{craft:()=>({op:'sell'})}},v,s),undefined)
  assert.equal(supply({v11Orders:{craft:()=>({op:'craft'})}},v,s).op,'craft')
})
test('a new ally is not a reassignment; a living partner can change when contact moves',()=>{
  const state=(partner,x)=>({roles:[{id:1,role:'guard',partner}],teams:[],zones:[{own:{x,y:1},side:1}]})
  const next=state(3,7)
  next.roles.push({id:4,role:'ranged',partner:1})
  assert.deepEqual(changes(state(2,5),next),{partners:1,roles:0,redirect:true,intent:0})
})
