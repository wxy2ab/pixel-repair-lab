import assert from 'node:assert/strict'
import test from 'node:test'
import {linked} from '../scripts/mistvale-evolution-inlet-return-order-quarry.mjs'

const citadel={kind:'economy',op:'capital',type:'citadel'}
const mill={kind:'economy',op:'upgrade',type:'mill'}
const trade={kind:'economy',op:'buy',type:'gem',amount:1}
const bond={kind:'bond',id:9,type:'archer',branch:0}
function play(deny){
  const notices=[],observations=[]
  const M={townLimits:()=>({actions:1}),v4Visible:v=>v,
    economy:{plotIndex:()=>4,quote:(s,a)=>a.type===deny?null:{cost:{wood:2}}}}
  const base=s=>{
    const steps=s.round===6?[citadel]:[trade,bond,mill,citadel]
    return {next:()=>steps.shift()}
  }
  const driver=linked(M,{notify:x=>notices.push(x)},base,x=>observations.push(x))
  const first=driver({round:6,units:[]}).next(),second=driver({round:7,units:[]})
  return {first,notices,observations,actions:Array.from({length:4},()=>second.next())}
}
test('R7 keeps preceding trade, bond, and later orders unchanged',()=>{
  const t=play()
  assert.equal(t.first.type,'hall')
  assert.deepEqual(t.actions,[trade,bond,{kind:'economy',op:'build',type:'quarry'},citadel])
  assert.deepEqual(t.notices.map(x=>x.stage),['exchange','quarry'])
})
test('an unavailable quote on either turn prevents the R7 intervention',()=>{
  for(const deny of ['hall','quarry','mill']){
    const t=play(deny)
    assert.deepEqual(t.actions,[trade,bond,mill,citadel])
    assert.equal(t.notices.some(x=>x.stage==='quarry'),false)
  }
})
