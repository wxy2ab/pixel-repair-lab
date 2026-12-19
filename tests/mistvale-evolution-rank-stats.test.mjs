import assert from 'node:assert/strict'
import test from 'node:test'
import {compare} from '../scripts/mistvale-evolution-rank-stats.mjs'

// Synthetic terminal observations. No engine, model or archive is loaded.
const game=(hash,actions=4,result='loss',link=hash)=>({hash,link,actions,win:result==='win',
  timeout:result==='timeout',rounds:2,losses:1,edits:1})
function row(i,left,right,stage=6,players=3,rootActions=10){
  const trials=entries=>entries.map(t=>({stage,i,players,seat:1,stream:0,combat:19+i,...t}))
  return {id:stage+'-'+i,stage,i,players,rootActions,ranked:trials(left),random:trials(right)}
}
const win=game('win',5,'win'),loss=game('loss'),timeout=game('timeout',8,'timeout')

test('Map coverage keeps ties and shared winners with equal logical costs on each arm',()=>{
  const rows=[
    row(0,[win,win],[loss,win]),
    row(1,[loss,win],[loss,timeout],7,4),
    row(2,[timeout,timeout],[win,loss],7,2),
    row(3,[loss,timeout],[timeout,timeout])
  ]
  const result=compare(rows)
  assert.deepEqual(compare(rows.toReversed()),result)
  const {all,byAttempts,byStage,byPlayers}=result
  assert.deepEqual([all.maps,all.both,all.neither,all.gained,all.lost,all.net],[4,1,1,1,1,0])
  assert.deepEqual([all.pExact,all.deltaPP],[1,0])
  assert.equal(all.rootActions,40)
  assert.deepEqual(all.overlap,{maps:3,trajectories:3,winningMaps:1,sameFirstWin:1,jobs:3})
  const a=all.ranked
  assert.deepEqual([a.games,a.solved,a.wins,a.actions,a.firstWinGames,a.firstWinActions],[8,2,3,47,7,42])
  assert.deepEqual([a.duplicates,a.duplicateRate,a.timeouts,a.timeoutRate],[2,.25,3,3/8])
  assert.equal(a.coverage,.5)
  assert.equal(byAttempts[1].ranked.solved,1)
  assert.deepEqual(byAttempts[2],all)
  assert.equal(byPlayers[4].net,1)
  assert.equal(byPlayers[2].net,-1)
  assert.equal(byStage[7].maps,2)
  assert.equal(byPlayers[4].ci95PP,null)
})

test('Exact discordant-pair test and empirical bootstrap use entire maps',()=>{
  const gain=i=>row(i,[win],[loss])
  const gains=Array.from({length:6},(_,i)=>gain(i))
  const {all}=compare(gains)
  assert.equal(all.pExact,1/32)
  assert.deepEqual(all.ci95PP,[100,100])
  const mixed=[...gains,row(6,[loss],[win]),row(7,[loss],[loss])]
  const x=compare(mixed).all
  assert.ok(Math.abs(x.pExact-1/8)<1e-14)
  assert.equal(x.net,5)
  assert.equal(x.deltaPP,62.5)
  const reversed=compare(mixed.map(r=>({...r,ranked:r.random,random:r.ranked}))).all
  assert.equal(reversed.pExact,x.pExact)
  assert.equal(reversed.net,-x.net)
  assert.deepEqual(reversed.ci95PP,x.ci95PP.toReversed().map(v=>v?-v:0))
  // Four empirical bootstrap draws per map give 4^4 ordered samples.
  // For two gains and two ties, both extreme totals have mass 1/16.
  const four=[gain(0),gain(1),row(2,[loss],[loss]),row(3,[win],[win])]
  assert.deepEqual(compare(four).all.ci95PP,[0,100])
  const repeated=four.map(r=>({...r,ranked:Array(8).fill(r.ranked[0]),random:Array(8).fill(r.random[0])}))
  assert.deepEqual(compare(repeated).all.ci95PP,[0,100])
  assert.equal(compare(repeated).all.pExact,.5)
})

test('Common command budgets censor the expensive terminal and never skip ahead',()=>{
  const expensive=game('expensive',11),cheap=game('cheap',2,'win')
  const {all,byActions}=compare([row(1,[expensive,cheap],[loss,loss])])
  assert.equal(all.net,1)
  assert.equal(all.ranked.firstWinActions,13)
  assert.equal(all.random.firstWinActions,8)
  const x=byActions.matched
  assert.equal(x.capActions,8)
  assert.deepEqual([x.ranked.games,x.random.games,x.neither,x.net],[0,2,1,0])
  assert.equal(x.ranked.emptyMaps,1)
  assert.equal(x.ranked.timeoutRate,null)
  assert.equal(x.ranked.duplicateRate,null)
  assert.equal(x.pExact,1)
  assert.equal(byActions['1x'].ranked.actions,0)
  assert.deepEqual(byActions['1x'].exhausted,{ranked:0,random:1})
  assert.equal(byActions['2x'].ranked.solved,1)
  const boundary=compare([row(0,[win,win],[loss,loss])]).byActions
  assert.equal(boundary['1x'].ranked.actions,10)
  assert.equal(boundary.matched.ranked.actions,5)
  assert.equal(boundary.matched.net,1)
})

test('Same commands with different programs count as overlap without extra paired gains',()=>{
  const variant={...win,link:'different-program',edits:3}
  const shared=row(1,[win,variant],[variant,variant])
  const {all,byAttempts}=compare([shared,row(2,[timeout],[loss])])
  assert.deepEqual(Object.keys(byAttempts),['1'])
  assert.equal(all.overlap.trajectories,1)
  assert.equal(all.overlap.jobs,1)
  assert.equal(byAttempts[1].overlap.jobs,0)
  assert.equal(all.ranked.reusedJobs,0)
  assert.equal(all.random.reusedJobs,1)
  assert.equal(all.ranked.duplicates,1)
  assert.deepEqual([all.both,all.neither,all.net],[1,1,0])
  assert.deepEqual(all.ci95PP,[0,0])
})

test('Reject incomplete or unpaired data and contradictory replays',()=>{
  const base=row(0,[win],[win])
  for(const rows of [[],[base,base],[base,{...base,id:'other'}],[{...base,rootActions:0}],
    [{...base,ranked:[],random:[]}],[{...base,random:[]}],[{...base,ranked:Array(1)}]]){
    assert.throws(()=>compare(rows),assert.AssertionError)
  }
  for(const patch of [{stage:7},{players:4},{i:2},{seat:2},{combat:20},{stream:1},{win:false},
    {win:1},{timeout:true},{hash:''},{link:''},{actions:0},{actions:6},{losses:2},{rounds:3},
    {edits:2},{hash:'another-hash'}]){
    const copy=structuredClone(base)
    Object.assign(copy.random[0],patch)
    assert.throws(()=>compare([copy]),assert.AssertionError)
  }
})
