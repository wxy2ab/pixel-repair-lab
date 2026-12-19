import assert from 'node:assert/strict'
import test from 'node:test'
import {fit,rank,report} from '../scripts/mistvale-evolution-relief-compare.mjs'
import {options,strategy} from '../scripts/mistvale-evolution-relief-axis.mjs'
import {merge} from '../scripts/mistvale-evolution-relief-union.mjs'
import {farthest} from '../scripts/mistvale-evolution-relief-audit.mjs'

const goal=(side,x)=>({side,x})
const unit=x=>({side:0,type:'archer',hp:30,maxHp:30,x,reach:3,mp:5})
const frame={homes:[goal(1,16),goal(2,21),goal(3,51)],units:[unit(0),unit(4),unit(3),unit(15)]}
const d=(a,b)=>Math.abs(a.x-b.x)
test('rank the same reachable opponents by relative pressure, exclude a distant distraction',()=>{
  const teams=[{side:1,press:.41,probe:.1,elsewhere:.12},{side:2,press:.31,probe:.02,elsewhere:.65},
    {side:3,press:1,probe:0,elsewhere:0}]
  const bids=options(d,frame,teams)
  assert.equal(bids.length,2)
  assert.equal(strategy(bids,'pressure').side,1)
  assert.equal(strategy(bids,'flank').side,2)
  assert.equal(farthest(bids).side,2)
  assert.equal(strategy(bids.slice(1),'pressure'),null)
  assert.equal(strategy([bids[0],{...bids[1],value:bids[0].value}],'flank'),null)
  assert.equal(options(d,{...frame,units:frame.units.slice(0,3)},teams).length,0)
})
const result=(win,hash,actions=300)=>({score:{win,hash,actions}})
test('the live model requires net wins while a search attempt can recover just one of two lost seats',()=>{
  const a={terrain:'X',players:3,flank:result(true,'a'),budget:result(false,'b'),pressure:result(false,'c'),live:'budget',search:'pressure'}
  const b={...a,budget:result(true,'d'),flank:result(false,'e')}
  const m=fit({},[a,b])
  assert.equal(rank(m,3,false),'budget')
  assert.equal(rank(m,3,true),'flank')
  assert.equal(rank(m,4,false),'budget')
  assert.throws(()=>fit({},[a,{...b,terrain:'Y'}]))
  assert.equal(report([a,b]).either,1)
})
const row={i:1,players:3,seat:0,index:3,terrain:'A',base:{hash:'a'},shared:{hash:'b'},
  witnessed:{link:'c'},arm:'test',score:{win:true,rounds:10,losses:2}}
test('merge requires same terrain, opponents, seats and a verified strict improvement',()=>{
  const rows=[structuredClone(row)]
  assert.throws(()=>merge(rows,[{...row,terrain:'B'}],()=>{}))
  assert.throws(()=>merge(rows,[{...row,seat:1}],()=>{}))
  assert.throws(()=>merge(rows,[{...row,shared:{hash:'other'}}],()=>{}))
  assert.equal(merge(rows,[row],()=>assert.fail()).length,0)
  const shorter={...row,score:{...row.score,rounds:9}}
  assert.throws(()=>merge(rows,[shorter],()=>{throw Error('missing receipt')}))
  assert.equal(rows[0].score.rounds,10)
  assert.equal(merge(rows,[shorter],()=>{})[0].newWin,false)
  assert.equal(merge(rows,[{...row,score:{win:false}}],()=>assert.fail()).length,0)
  assert.equal(rows[0].score.rounds,9)
})
