import test from 'node:test'
import assert from 'node:assert/strict'
import {fitGroup,family,rank,schedule,nextExtra} from '../scripts/mistvale-evolution-inlet-flow.mjs'
import {allocate,controller} from '../scripts/mistvale-evolution-inlet-roster.mjs'
import {training} from '../scripts/mistvale-evolution-inlet-training.mjs'
import {explore,summarize} from '../scripts/mistvale-evolution-inlet-loop.mjs'
import {choose} from '../scripts/mistvale-evolution-inlet-model.mjs'
const group='eliminate/open/4',arms=family(group)
const outcome=(hash,win=false,timeout=false)=>({hash,win,timeout,rounds:12,losses:5})
const row=(index,seat=0)=>({group,index,i:100*index,seat,players:4,calendar:'raid',active:'base',
  ref:'base',fog:'all',duplicate:false,trials:['raid','late'],links:{base:'a',raid:'b',late:'c'},
  results:{base:outcome('x'),raid:outcome('y',true),late:outcome('z',true)}})
test('promotion waits for multiple batches and ignores wins from outcome-guided search',()=>{
  const xs=[181,182,183].map(n=>row(n))
  assert.equal(fitGroup(group,xs.slice(0,2)).active,'base')
  const state=fitGroup(group,xs)
  assert.equal(state.active,'raid')
  assert.equal(state.stats.late.n,0)
  assert.equal(state.samples.late.loss.length,3)
  xs[2].results.raid=outcome('p',false,true)
  assert.equal(fitGroup(group,xs).active,'base')
  assert.equal(fitGroup(group,xs).stats.raid.timeout,1)
})
test('multiple seats of one map cannot substitute for independent batches',()=>{
  const xs=Array.from({length:4},(_,s)=>row(181,s))
  assert.equal(fitGroup(group,xs).active,'base')
  const result=summarize(xs)
  assert.deepEqual([result.games,result.rescued,result.first,result.improvedWin,result.unsolved],[9,4,4,0,0])
  assert.equal(result.all.arms.player.wins,0)
})
test('each execution gets repeated whole-map rotations and no decision reads the current outcome',()=>{
  const {maps}=training(),seen=new Map()
  for(let n=181;n<=210;n++){
    const part=maps.filter(t=>t.index===n)
    const {tasks}=allocate(part,n,[])
    assert.equal(tasks.length,36)
    assert.equal(new Set(tasks.map(t=>t.i)).size,36)
    assert.deepEqual(allocate(part.map(t=>({...t,config:{...t.config,seed:0}})),n,[]).tasks,tasks)
    for(const t of tasks){
      assert.notEqual(t.active,t.calendar)
      assert.equal(typeof controller(t.group,t.calendar,{}),'function')
      if(!seen.has(t.group))seen.set(t.group,new Map())
      const counts=seen.get(t.group)
      if(!counts.has(t.calendar))counts.set(t.calendar,new Set())
      counts.get(t.calendar).add(n)
    }
  }
  for(const [g,counts] of seen)for(const a of family(g))assert.ok(counts.get(a).size>=7)
  assert.throws(()=>allocate(maps.slice(0,36),181,[row(181)]))
  const recent=[181,182,183].map(n=>row(n))
  const {tasks}=allocate(maps.filter(t=>t.index===185),185,recent)
  assert.equal(schedule(group,185,0),'raid')
  assert.ok(tasks.filter(t=>t.group===group).every(t=>t.active==='raid'&&t.calendar!=='raid'))
})
test('plateaus and duplicate trajectories trigger a distinct third attempt',()=>{
  const history=[181,182,183].map(n=>({...row(n),results:{base:outcome('a'),raid:outcome('b')}}))
  const state=fitGroup(group,history)
  assert.equal(state.diagnosis,'plateau')
  const task=row(184)
  const played=[]
  const trial=explore(state,task,0,'all',a=>{played.push(a);return outcome(a)})
  assert.equal(new Set(played).size,4)
  assert.equal(trial.trials.length,3)
  assert.ok(arms.includes(nextExtra(state,played,outcome('0'))))
  history[2].duplicate=true
  assert.equal(fitGroup(group,history).diagnosis,'duplicate')
  const dec=rank(state,task,outcome('0'),outcome('1'))
  assert.ok(!['raid','base'].includes(dec.arm))
  assert.equal(explore(fitGroup(group,[]),task,1,'off',a=>outcome(a)).trials.length,2)
})
test('search distinguishes improving wins from recovering losses and penalizes duplicates',()=>{
  const rows=[181,182,183].map(n=>{
    const t=row(n)
    t.results.raid=outcome('x')
    t.results.needle=outcome('x')
    return t
  })
  const state=fitGroup(group,rows)
  const {arm,scores}=rank(state,rows[0],outcome('x'),outcome('x'))
  assert.equal(arm,'late')
  assert.ok(scores.needle<scores.relief)
  assert.equal(state.samples.late.win.length,0)
  const win={...row(181),results:{base:outcome('x',true),raid:{...outcome('y',true),losses:4}}}
  assert.equal(fitGroup(group,[win]).samples.raid.win[0].hit,true)
  win.results.raid.rounds++
  assert.equal(fitGroup(group,[win]).samples.raid.win[0].hit,false)
})
test('post-kill selector keeps prior under the margin and rejects missing observations',()=>{
  const model={trees:[['hp',10,{means:[.02,.03]},{means:[.02,.09]}]],arms:['chase','wheel'],margin:.035}
  assert.equal(choose(model,{hp:10}),'prior')
  assert.equal(choose(model,{hp:11}),'wheel')
  assert.throws(()=>choose(model,{}),/Missing public feature/)
})
