import test from 'node:test'
import assert from 'node:assert/strict'
import {distribution} from '../scripts/mistvale-evolution-relay-stats.mjs'

function block(stage,i,players,rounds,arms){
  return Object.entries(arms).map(([arm,hash])=>{
    const win=hash==='win',timeout=hash==='timeout'
    return {stage,i,players,arm,win,timeout,hash,rounds,actions:rounds*5,
      losses:rounds/10,alive:win||timeout,share:win?1:timeout?.3:0}
  })
}
const panel=()=>[
  ...block(1,0,2,10,{base:'loss',attack:'win',hold:'loss'}),
  ...block(1,1,2,20,{base:'win',attack:'timeout',hold:'win'}),
  ...block(1,2,3,30,{base:'timeout',attack:'win',hold:'win'}),
  ...block(2,0,3,40,{base:'win',attack:'win',hold:'loss'}),
  ...block(2,1,4,50,{base:'loss',attack:'loss',hold:'loss'}),
  ...block(2,2,4,60,{base:'loss',attack:'different-loss',hold:'win'})
]
const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-10,x+' versus '+y)

test('One block per stage and index, kept together across order, player counts and stages',()=>{
  const rows=panel(),copy=structuredClone(rows)
  const report=distribution(rows),{names,all,byPlayers,byStage}=report
  assert.deepEqual(rows,copy)
  assert.deepEqual(distribution(rows.toReversed()),report)
  assert.deepEqual(JSON.parse(JSON.stringify(report)),report)
  assert.deepEqual(names,['base','attack','hold'])
  assert.equal(all.maps,6)
  assert.equal(all.games,18)
  assert.deepEqual(Object.values(byPlayers).map(g=>g.maps),[2,2,2])
  assert.deepEqual(Object.values(byStage).map(g=>g.maps),[3,3])
  assert.equal(byStage[1].vsBase.attack.gained,2)
  assert.equal(byStage[2].vsBase.attack.gained,0)
  assert.equal(byPlayers[2].vsBase.attack.net,0)
  assert.equal(byPlayers[3].vsBase.attack.net,1)
  const base=all.arms.base
  assert.deepEqual([base.wins,base.defeats,base.timeouts,base.alive],[2,3,1,3])
  assert.equal(base.winRate,2/6)
  assert.equal(base.aliveRate,.5)
  assert.deepEqual(base.quantiles.rounds,
    {min:10,p10:15,p25:22.5,p50:35,p75:47.5,p90:55,max:60,mean:35})
  assert.equal(all.arms.attack.onWins.actions.p50,150)
  assert.equal(base.onWins.losses.p50,3)
  assert.equal(base.quantiles.share.p50,.15)
})

test('A different command hash counts as a change even when neither policy wins',()=>{
  const {all,boards}=distribution(panel()),p=all.vsBase.attack
  assert.deepEqual([p.a,p.b,p.gained,p.lost,p.net,p.flips,p.changed],['attack','base',2,1,1,3,4])
  assert.equal(p.deltaPP,100/6)
  assert.equal(p.changeRate,4/6)
  assert.equal(p.flipsPerChange,3/4)
  assert.equal(p.timeoutDeltaPP,0)
  assert.equal(all.vsBase.hold.timeoutDeltaPP,-100/6)
  assert.ok(p.stability.includes('oneMapMargin'))
  const alternate=all.pairs.find(t=>t.a==='hold'&&t.b==='attack')
  assert.deepEqual([alternate.gained,alternate.lost,alternate.sharedWins,alternate.neither],[2,2,1,1])
  assert.ok(boards[5].sameCommands.length===0)
  assert.deepEqual(boards[1].timeouts,['attack'])
  assert.deepEqual(boards[1].sameCommands,[['base','hold']])
})

test('Coverage counts overlapping and exclusive wins without crediting a single policy with their union',()=>{
  const {all,boards}=distribution(panel())
  assert.deepEqual(all.coverage,{covered:5,rate:5/6,uncovered:1,exclusive:2,shared:3,
    beyondBase:3,beyondBest:2,bestWins:3,bestArms:['attack','hold'],identicalCommands:1})
  assert.deepEqual(Object.values(all.arms).map(a=>a.exclusiveWins),[0,1,1])
  assert.deepEqual(boards.map(b=>b.winners),
    [['attack'],['base','hold'],['attack','hold'],['base','attack'],[],['hold']])
  assert.deepEqual(boards[4].sameCommands,[['base','attack','hold']])
})

test('Zero wins, perfect wins and zero differences retain finite uncertainty bounds',()=>{
  const rows=Array.from({length:20},(_,i)=>block(4,i,4,10,{base:'loss',same:'loss',better:'win'})).flat()
  const {all}=distribution(rows)
  assert.ok(all.warnings.includes('noBaseWins'))
  assert.equal(all.arms.base.onWins,null)
  assert.equal(all.arms.base.winCI95[0],0)
  near(all.arms.base.winCI95[1],1-.025**(1/20))
  near(all.arms.better.winCI95[0],.025**(1/20))
  assert.equal(all.arms.better.winCI95[1],1)
  const {better,same}=all.vsBase
  assert.equal(better.deltaPP,100)
  near(better.ci95PP[0],100*(2*.0125**(1/20)-1))
  assert.equal(better.ci95PP[1],100)
  const side=100*(1-.0125**(1/20))
  near(same.ci95PP[0],-side)
  near(same.ci95PP[1],side)
  assert.equal(same.flipsPerChange,null)
  assert.ok(same.stability.includes('identicalCommands'))
  const pair=distribution(panel().slice(0,6)).all
  near(pair.arms.attack.winCI95[0],1-Math.sqrt(.975))
  near(pair.arms.attack.winCI95[1],Math.sqrt(.975))
  const single=distribution(block(0,0,2,10,{base:'loss',second:'loss'})).all
  assert.equal(single.coverage.covered,0)
  assert.ok(single.warnings.includes('noWinningArm')&&single.warnings.includes('smallPanel'))
  assert.ok(single.vsBase.second.stability.includes('intervalIncludesZero'))
})

test('Missing comparisons, duplicates, malformed terminals and contradictory identical commands fail',()=>{
  const rows=panel()
  for(const bad of [[],Array(2),rows.slice(1),[...rows,rows[0]],rows.filter(r=>r.arm==='base'),
    rows.filter(r=>r.arm!=='base')])assert.throws(()=>distribution(bad),assert.AssertionError)
  for(const patch of [{stage:-1},{i:1.5},{players:3},{arm:'  '},{win:1},{hash:''},{alive:0},
    {rounds:-1},{losses:-2},{actions:1.5},{timeout:true,win:true},{share:NaN},{share:1.01},
    {share:-.1},{hash:'win'},{alive:true},{losses:2}]){
    const bad=structuredClone(rows)
    Object.assign(bad[0],patch)
    assert.throws(()=>distribution(bad),assert.AssertionError,JSON.stringify(patch))
  }
})
