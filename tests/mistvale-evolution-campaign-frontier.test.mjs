import assert from 'node:assert/strict'
import test from 'node:test'
import {incumbent,improves,allocate} from '../scripts/mistvale-evolution-campaign-frontier.mjs'
import {review,signTest} from '../scripts/mistvale-evolution-campaign-trend.mjs'
import {interruptible} from '../scripts/mistvale-evolution-campaign-escape.mjs'
import {compareEvidence} from '../scripts/mistvale-evolution-campaign-comparison.mjs'
import {traceHash} from '../scripts/mistvale-evolution-rescue.mjs'

test('A winning incumbent remains eligible for local mutations, immune to a proxy-score regression',()=>{
  const game={win:true,rounds:22,losses:3,actions:145,reward:1,hash:'one',program:{base:'shared'},
    events:[{role:'army',mode:'line',picks:{keep:0,shared:1,support:2,
      volley:2,selective:1,mix:2},choice:1}]}
  const proposal=allocate([game],0,{i:17},2,{wins:[],table:{},restart:false},[],new Map())
  assert.equal(proposal.origin,'refine')
  assert.notEqual(proposal.program['line.army'],'shared')
  const bad={...game,win:false,rounds:17,reward:99}
  const faster={...game,rounds:21,losses:5},cleaner={...game,rounds:21,losses:4}
  assert.equal(incumbent([game,bad,faster,cleaner]),cleaner)
  assert.ok(improves(faster,game))
  assert.ok(!improves(game,faster))
  assert.ok(!improves(game,game))
})
test('A bad challenger alone does not trigger a cold-start recommendation',()=>{
  const stages=Array.from({length:6},(_,i)=>({
    stage:i+1,planner:{active:0},champion:0,promote:false,evalMaps:32,
    gate:{gained:0,lost:10},wins:[15,5]
  }))
  assert.equal(signTest(0,10),2/1024)
  assert.equal(signTest(0,0),1)
  assert.ok(!review(stages.slice(0,3)).considerColdComparison)
  assert.ok(review(stages).considerColdComparison)
  stages[3].promote=true
  assert.ok(!review(stages).considerColdComparison)
})
test('A retreat discards stale commands and can only be selected once in a turn',()=>{
  const lord={id:1,type:'leader',mp:7,hp:10,side:0,x:0,y:0}
  const s={phase:'playing',side:0,units:[lord,{id:2,hp:8,x:1,y:0,side:1},{id:3,hp:7,x:2,y:0,side:1}]}
  const M={v4Visible:v=>v,distance:(a,b)=>Math.abs(a.x-b.x),
    stats:()=>({mp:2,reach:2,attacks:[{reach:2,damage:7,strikes:1}]}),
    terrainInfo:()=>({defense:0}),moves:()=>[{x:-7,y:0,cost:7,path:[{x:-7,y:0}]}]}
  let drivers=0,interruptions=0
  function turn(){
    const id=++drivers
    return {next:()=>({kind:'end',id})}
  }
  const driver=interruptible(M,turn,'early',()=>interruptions++)(s,{})
  assert.equal(driver.next(s).kind,'move')
  assert.equal(driver.next(s).id,2)
  assert.equal(driver.next(s).id,2)
  assert.equal(interruptions,1)
})
test('No intervention means the stored control is binding, even if both results are wins',()=>{
  const trace=[[0,1,{kind:'end'}]]
  const base={trace,hash:traceHash(trace),menus:[],combat:1,win:true,terrain:'map',result:{winner:0}}
  const model={shared:{classifier:{version:1,trees:{}},split:{}},gate:true}
  const args=[{seat:0},{base,shared:base,proof:{row:{terrain:'map'}}},model]
  assert.equal(compareEvidence(...args,base).switchAt,-1)
  assert.throws(()=>compareEvidence(...args,{...base,hash:'changed'}))
})
