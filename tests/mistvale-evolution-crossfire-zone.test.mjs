import test from 'node:test'
import assert from 'node:assert/strict'
import {classify,measure} from '../scripts/mistvale-evolution-crossfire-zone.mjs'
import {score} from '../scripts/mistvale-evolution-crossfire-refresh.mjs'
import {advance} from '../scripts/mistvale-evolution-crossfire-advance.mjs'

const M={distance:(p,q)=>Math.abs(p.x-q.x),skills:{rally:{kind:'buff'},shock:{kind:'attack'}}}
const t={i:1,seat:2,players:3,point:{offset:12,proposal:{round:5,unit:{id:8,x:4},
  base:[{side:1,id:21,x:2},{side:2,id:22,x:3}],hunt:{attack:{target:21}}}},
  results:{base:{win:false},hunt:{win:true}}}
const base={orders:[{id:4,kind:'skill',skill:'rally',target:21},{id:5,kind:'skill',skill:'shock',target:21}],
  hits:[{target:9,actor:21,seat:0},{target:8,actor:22,seat:1,from:[3,4]},{target:8,actor:21,seat:0,from:[2,4]}],
  end:{threat:7}}
test('distinguish first attack on this unit from a later hit, allied buff or other target',()=>{
  const a=classify(M,t,base,base)
  assert.deepEqual(a.fired,[5])
  assert.equal(a.side,0)
  assert.equal(a.first.side,false)
  assert.equal(a.first.short,true)
  assert.equal(a.first.exact,false)
  assert.equal(a.topHit,true)
  assert.equal(a.flip,true)
  const s=measure([a,classify(M,t,{...base,hits:[]},base)])
  assert.deepEqual([s.n,s.attacked,s.competing,s.correctCompeting,s.topEver],[2,1,1,0,1])
})
test('refresh counts abstention as a missed warning if a real shot follows',()=>{
  const empty={threats:[]},seen={threats:[{id:7,value:6}],hunt:{}}
  const b=score([{actor:7,last:empty},{actor:null,last:seen},{actor:7,last:seen},{actor:7,last:null}],'last')
  assert.deepEqual(b,{n:3,warn:2,hit:2,miss:1,falseAlarm:1,lead:1,short:1,listed:1,hunt:2,cover:0})
})
test('reject an invalid continuation before reading or modifying archives',async()=>{
  await assert.rejects(advance('x',37,40,2))
  await assert.rejects(advance('0'.repeat(64),40,39,2))
  await assert.rejects(advance('0'.repeat(64),37,40,0))
})
