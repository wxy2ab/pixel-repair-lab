import test from 'node:test'
import assert from 'node:assert/strict'
import {M} from '../scripts/mistvale-v13-auto-search.mjs'
import {firstChange,measure,totals} from '../scripts/mistvale-evolution-compass-shift.mjs'
import {traceHash} from '../scripts/mistvale-evolution-rescue.mjs'

const game=kind=>{
  const trace=[[0,4,{kind:'end'}],[1,4,{kind}]]
  return {trace,combat:10,terrain:'map',hash:traceHash(trace)}
}
test('只允许替换席在共同前缀后首次改令',()=>{
  const a=game('end'),b=game('move')
  assert.equal(firstChange(a,a,1),null)
  assert.equal(firstChange(a,b,1),1)
  assert.throws(()=>firstChange(a,b,0))
  assert.throws(()=>firstChange(a,{...b,combat:2},1))
})
const x={s:2,r:8,teams:[{actor:0},{actor:1}]}
const hit=(patch={})=>({offset:25,round:9,actor:0,defender:2,kind:'attack',
  from:{id:8,x:2,y:2,z:0},to:{id:1,x:3,y:2,z:0},...patch})
test('四轮窗口按观察席计算，只计实际分歧之后的首个来袭者',()=>{
  const a=measure(M,x,[[hit({offset:22}),hit({round:12})],[hit({round:13})]],24,0)
  assert.equal(a.any,true)
  assert.equal(a.both,false)
  assert.equal(a.incoming[0].round,12)
  assert.equal(a.incoming[1],null)
})
test('同方向和同片区域不要求相同出手者或精确位置',()=>{
  const a=measure(M,x,[[hit()],[hit({from:{id:9,x:3,y:2,z:0},to:{id:5,x:4,y:2,z:0}})]],24,0)
  for(const k of ['changedBoth','same','close','stableTop'])assert.equal(a[k],true)
  assert.equal(a.pair,false)
  assert.equal(a.exact,false)
  const b=measure(M,x,[[hit()],[hit({round:10})]],24,0)
  assert.equal(b.pair,true)
  assert.equal(b.exact,false)
  const c=measure(M,x,[[hit()],[hit({to:{id:1,x:3,y:2,z:1}})]],24,0)
  assert.equal(c.close,false)
  assert.equal(c.distance,null)
  const d=measure(M,x,[[hit()],[hit({actor:1})]],24,0)
  assert.equal(d.changedBoth,false)
  assert.equal(d.changedEither,true)
  assert.equal(d.stableTop,false)
  const t=totals([a,b,c,d].map(t=>({...t,i:100})))
  assert.deepEqual(t,{n:4,maps:1,any:4,both:4,same:3,close:3,pair:2,exact:0,stableTop:3,threats:4,top:3})
})
