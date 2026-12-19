import assert from 'node:assert/strict'
import test from 'node:test'
import {report} from '../scripts/mistvale-evolution-campaign-stats.mjs'

const result=hash=>({win:hash==='win',timeout:hash==='timeout',hash})
function board(i,players,values){
  return Array.from({length:players},(_,seat)=>({i,players,seat,
    results:Object.fromEntries(Object.entries(values(seat)).map(([k,v])=>[k,result(v)]))}))
}

test('Every pair counts gains, regressions and command changes in the requested direction',()=>{
  const rows=board(9,2,k=>k?{base:'win',shared:'timeout',learned:'win'}:
    {base:'loss',shared:'win',learned:'other-loss'})
  const {all,byPlayers}=report(rows)
  assert.deepEqual(byPlayers,{2:all})
  assert.equal(all.maps,1)
  assert.equal(all.games,2)
  assert.deepEqual(all.arms.shared,{wins:1,winRate:.5,timeouts:1,timeoutRate:.5})
  assert.deepEqual(all.arms.learned,{wins:1,winRate:.5,timeouts:0,timeoutRate:0})
  assert.deepEqual(all.pairs.sharedVsBase,{gained:1,lost:1,net:0,deltaPP:0,changed:2,changeRate:1,
    ci95PP:null,timeoutDeltaPP:50,timeoutCI95PP:null})
  assert.equal(all.pairs.learnedVsBase.changed,1)
  assert.equal(all.pairs.learnedVsBase.gained,0)
  assert.equal(all.pairs.learnedVsShared.timeoutDeltaPP,-50)
  assert.equal(all.pairs.learnedVsShared.lost,1)
  assert.equal(all.pairs.learnedVsShared.gained,1)
  const names=['base','shared','learned','alt']
  for(const r of rows)r.results.alt=result('win')
  const more=report(rows,names)
  assert.equal(Object.keys(more.all.pairs).length,6)
  assert.equal(more.all.pairs.altVsShared.gained,1)
})

test('Pooled resampling holds map counts fixed within each player count and weights physical seats',()=>{
  const rows=[2,3,4,2,4,3,3].flatMap((players,i)=>board(i,players,()=>({
    old:players===4?'win':'timeout',next:players===2?'win':players===3?'timeout':'loss'
  })))
  const x=report(Object.freeze(rows),['old','next'])
  assert.deepEqual(report(rows.toReversed(),['old','next']),x)
  assert.equal(x.all.maps,7)
  assert.equal(x.all.games,21)
  const pair=x.all.pairs.nextVsOld
  assert.deepEqual([pair.gained,pair.lost,pair.changed,pair.net],[4,8,12,-4])
  assert.deepEqual(pair.ci95PP,[-400/21,-400/21])
  assert.deepEqual(pair.timeoutCI95PP,[-400/21,-400/21])
  for(const players of [2,3,4]){
    const expected=(3-players)*100
    const contrast=x.byPlayers[players].pairs.nextVsOld
    assert.equal(contrast.deltaPP,expected)
    assert.deepEqual(contrast.ci95PP,[expected,expected])
  }
})

test('All seats on one map always travel together in the paired bootstrap',()=>{
  const rows=Array.from({length:12},(_,i)=>board(i,4,s=>({
    base:i%2?'win':'loss',shared:i%2?'loss':'win',
    learned:s%2?'win':'loss',opposite:s%2?'loss':'win'
  }))).flat()
  const {all}=report(rows,['base','shared','learned','opposite'])
  assert.deepEqual(all.pairs.sharedVsBase.ci95PP,[-50,50])
  const pair=all.pairs.oppositeVsLearned
  assert.deepEqual([pair.gained,pair.lost],[24,24])
  assert.deepEqual(pair.ci95PP,[0,0])
})

test('Partial rotations, ambiguous names and contradictory records are rejected',()=>{
  const rows=board(6,3,()=>({base:'loss',shared:'win',learned:'timeout'}))
  const [a,b,c]=rows
  for(const bad of [[],Array(1),[a,b],[a,b,b],[a,b,{...c,players:4}],[a,b,{...c,seat:3}],
    [a,b,{...c,i:-1}],[a,b,{...c,players:5}]])assert.throws(()=>report(bad),assert.AssertionError)
  for(const arms of [['shared'],['base','base'],['base','absent'],['base',''],['base',null]])
    assert.throws(()=>report(rows,arms),assert.AssertionError)
  for(const patch of [{win:1},{timeout:null},{timeout:true},{hash:''},{hash:'loss'}]){
    const copy=structuredClone(rows)
    Object.assign(copy[1].results.shared,patch)
    assert.throws(()=>report(copy),assert.AssertionError)
  }
})
