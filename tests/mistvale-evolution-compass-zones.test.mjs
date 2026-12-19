import test from 'node:test'
import assert from 'node:assert/strict'
import {M} from '../scripts/mistvale-v13-auto-search.mjs'
import {predict,stats} from '../scripts/mistvale-evolution-compass-zones.mjs'

test('按前队和支援抵达时间估算接战区，只接收公开投影',()=>{
  const frame={w:24,h:7,tiles:Array(7).fill('.'.repeat(24)),
    homes:[{side:0,x:0,y:3},{side:1,x:23,y:3}],units:[]}
  const teams=[{actor:1,side:1,press:.6,axis:{x:21,y:3}}]
  Object.defineProperty(frame,'rng',{get(){throw Error('private')}})
  Object.defineProperty(frame,'future',{get(){throw Error('future')}})
  const base=predict(M,frame,teams)
  assert.equal(M.distance(base.fixed,base.home),5)
  assert.deepEqual(base.fixed,base.meeting)
  frame.units=[9,10,17,18].map((x,i)=>({x,y:3,side:+(i>=2),mp:4,reach:2,type:'line'}))
  const result=predict(M,frame,teams)
  assert.equal(result.seen,2)
  assert.equal(result.warning,true)
  assert.ok(result.meeting.x>=10&&result.meeting.x<=17)
  assert.deepEqual(base.fixed,result.fixed)
})
test('区域命中单独计数，未遭攻击的窗口与判断错阵营的窗口不混淆',()=>{
  const row=(i,t)=>({i,gaps:[null,t]})
  const rows=[row(1,null),row(1,{correct:false,home:8,fixed:5,meeting:2}),
    row(2,{correct:true,home:7,fixed:4,meeting:6})]
  const report=stats(rows,1)
  assert.equal(report.maps,2)
  assert.equal(report.hits,2)
  assert.equal(report.correct,1)
  assert.equal(report.all.meeting.within4,1)
  assert.equal(report.onCorrect.meeting.within4,0)
  assert.equal(report.onCorrect.fixed.within4,1)
  assert.equal(stats(rows,0).all.home.median,null)
})
