import test from 'node:test'
import assert from 'node:assert/strict'
import {verifyMaps} from '../scripts/mistvale-evolution-sentry-rivals.mjs'

function sample(){
  return Array.from({length:36},(_,j)=>{
    const i=j+36,players=2+j%3
    return Array.from({length:players},(_,seat)=>({
      i,players,seat,index:1,terrain:i.toString(16).padStart(64,'0'),
      results:{anchor:{hash:String(i),win:seat===0}}
    }))
  }).flat()
}
test('完整回转按图去重，后续组不能重复使用已见地图',()=>{
  const seen=verifyMaps(sample(),[1],'anchor')
  assert.equal(seen.size,36)
  assert.throws(()=>verifyMaps(sample(),[1],'anchor',seen),/Duplicate terrain/)
})
test('拒绝重复座次、人数错配、基准轨迹分叉和多赢家',()=>{
  for(const tamper of [
    a=>a.pop(),a=>{a[1].seat=0},a=>{a[1].players=4},a=>{a[2].terrain=a[0].terrain},
    a=>{a[1].results.anchor.hash='other'},a=>{a[1].results.anchor.win=true},
    a=>{a[5].index=3}
  ]){
    const a=sample()
    tamper(a)
    assert.throws(()=>verifyMaps(a,[1],'anchor'))
  }
})
