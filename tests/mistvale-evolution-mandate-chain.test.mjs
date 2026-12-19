import assert from 'node:assert/strict'
import test from 'node:test'
import {chained,validate} from '../scripts/mistvale-evolution-mandate-chain.mjs'
import {measure,follow} from '../scripts/mistvale-evolution-mandate-second.mjs'

const original={kind:'hireHero',hero:'x'}
const replacement={kind:'recruit',type:'infantry',x:1,y:2}
const point={original,context:{gold:20},picks:[{action:replacement,mode:'line',bill:{gold:12},reserve:8}]}
const task={round:7,ordinal:1,arm:0,offset:16}
test('a purchase checks the intended order, resets the queue and preserves subsequent free choices',()=>{
  let calls=0
  const events=[]
  const ctx={notify:t=>events.push(t),fallback:()=>{
    calls++
    const q=calls===1?[{kind:'move'},original,{kind:'end'}]:[{kind:'attack'}]
    return {next:()=>q.shift()}
  }}
  const driver=chained({},ctx,{point,task})({round:7,gold:[20]})
  assert.equal(driver.next().kind,'move')
  assert.deepEqual(driver.next(),replacement)
  assert.equal(driver.next().kind,'attack')
  assert.equal(calls,2)
  assert.equal(events.length,1)
  assert.equal(events[0].budget.reserve,8)
})
test('if the planned purchase changed, no free replacement is possible',()=>{
  const ctx={fallback:()=>({next:()=>({kind:'end'})})}
  const driver=chained({},ctx,{point,task})({round:7,gold:[20]})
  driver.next()
  assert.throws(()=>driver.next())
})
test('chain rejects an earlier divergence and actions beyond the coordination window',()=>{
  const c={events:[{offset:16}],trace:[...Array(18).fill(1),0]}
  assert.equal(validate(task,c,c),null)
  const first={offset:18,round:9,opening:true,decided:{mode:'line'},action:{}}
  const alt={events:[...c.events,first],trace:[...Array(18).fill(1),2]}
  assert.equal(validate(task,c,alt).round,9)
  assert.throws(()=>validate(task,c,{...alt,events:[...alt.events,{round:14}]}))
  assert.throws(()=>validate(task,c,{...alt,events:[...c.events,{...first,round:7}]}))
  assert.throws(()=>validate(task,c,{...alt,trace:[2,...alt.trace.slice(1)]}))
})
const tree=(n,p=0)=>({n,mean:[p,0,0],trees:[[p,0,0]]})
const gate={risk:0,margin:0,models:{1:tree(67),2:tree(67),3:tree(58),4:tree(72)}}
const ranker={2:tree(89),3:tree(80),4:tree(94,1)}
const make=()=>({events:[{arms:[1,2],offset:5,x:Array(64).fill(0)},
  {arms:[3],offset:6,x:Array(55).fill(0)},{arms:[4],offset:7,x:Array(69).fill(0)}],
  games:[false,false,false,false,true].map(win=>({win,timeout:false,rounds:20,losses:5,actions:300}))})
test('only the second retry may change, even when the high-ranked arm is available earlier',()=>{
  const r=make(),a=measure([r],gate,null),b=measure([r],gate,ranker)
  assert.deepEqual(a.picks,[[0,1,3]])
  assert.deepEqual(b.picks,[[0,1,4]])
  assert.deepEqual(a.report.cost,b.report.cost)
  assert.equal(a.report.second,0)
  assert.equal(a.report.possible,1)
  assert.equal(b.report.second,1)
  Object.defineProperty(r.games,3,{get(){throw Error('unobserved alternative')}})
  assert.deepEqual(follow(r,gate,ranker).picks,[0,1,4])
})
