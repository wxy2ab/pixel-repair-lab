import test from 'node:test'
import assert from 'node:assert/strict'
import {windows,proposals,seeds,variations} from '../scripts/mistvale-evolution-inlet-prefix.mjs'
import {coverage} from '../scripts/mistvale-evolution-inlet-book.mjs'
import {run,train} from '../scripts/mistvale-evolution-inlet-residual.mjs'
import {compare} from '../scripts/mistvale-evolution-inlet-replay.mjs'

const r=(hash,win=false)=>({win,hash,losses:2,rounds:8,timeout:false})
const row=(i=1)=>({i,index:i,seat:1,players:3,gate:{x:{round:6,players:3,hit:.3,next:2,fog:0}},
  results:{prior:r('p'),wheel:r('w',i%2===1),chase:r('c',i%2===0),rampart:r('a'),cache:r('b')}})
test('the second search reads exactly two distinct results, never the rest of the panel',()=>{
  const model=train([row(1),row(2),row(3),row(4)])
  const {gate,results}=row(5)
  const bought=[]
  const result=run(model,gate.x,results.prior,a=>{bought.push(a);return results[a]})
  assert.deepEqual(bought,[result.first,result.second])
  assert.equal(new Set(bought).size,2)
  assert.equal(result.improved,true)
  assert.throws(()=>compare([row(1),row(2)],[row(2)]))
  assert.throws(()=>compare([row(1),row(2)],[{...row(1),index:3}]))
})
test('two complementary alternatives can help more than one higher-frequency action',()=>{
  const game=compare([row(1),row(2)],[row(3),row(4)])
  for(const k of ['fixed','dynamic','residual'])assert.equal(game.stats[k].rescued,2)
  assert.equal(game.stats.possible,2)
  assert.equal(game.stats.fixed.first,1)
})
const prefix={seat:1,report:{hit:2,early:3,kills:0,alive:4,own:[{offset:3,left:6,attacker:9}],incoming:[{offset:5}]},result:r('r')}
test('lead-turn search crosses distinct causal prefixes, then varies the role',()=>{
  const trace=[[0,1,{}],[1,1,{}],[0,2,{}],[1,2,{kind:'attack'}],[1,2,{}],[0,3,{kind:'attack'}]]
  const w=windows(prefix,trace)
  assert.deepEqual(w.map(t=>t.cut),[4,1,3])
  assert.equal(w[0].q.shots,1)
  assert.equal(w[1].q.at,1)
  const group={old:prefix,windows:w},menu=proposals([group,group])
  assert.equal(menu.length,3)
  const killed={...prefix,report:{...prefix.report,kills:1},changed:true}
  const extra=variations([{...prefix,changed:true},killed],menu)
  assert.deepEqual(extra.map(t=>t.q.mode),['defile','recruit'])
  assert.equal(extra[0].prefix,w[1].prefix)
  assert.deepEqual(variations([prefix],menu),[])
  const options=['one','two','three'].map(link=>({...prefix,link}))
  assert.deepEqual(seeds(options,'one',2).map(t=>t.link),['two','three'])
})
test('one recovered seat does not imply full map coverage',()=>{
  const a={i:1,players:2,seat:0,won:[{}]},b={...a,seat:1,won:[]}
  assert.deepEqual(coverage([a,b]),{maps:1,seats:2,won:1,complete:0,none:0})
  assert.throws(()=>coverage([a,a]))
  assert.throws(()=>coverage([b]))
})
