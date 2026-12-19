import test from 'node:test'
import assert from 'node:assert/strict'
import {Script} from 'node:vm'
import {publicModel,compile} from '../scripts/mistvale-evolution-inlet-duet-web.mjs'

function sample(){
  return {attack:{live:Array(33).fill(.002),heads:Array.from({length:4},()=>Array(55).fill(.002)),
    mix:.3,margin:.02,penalty:1.25,maxLoss:.22,margin2:.02},
    space:{heads:Array.from({length:4},()=>Array(50).fill(.1)),mix:.2,margin:.02,penalty:1.25},
    gate:{weights:Array(12).fill(.05),mix:.2}}
}
test('joint policy needs all three public models without hindsight data',()=>{
  assert.deepEqual(publicModel(sample()),sample())
  const cold=sample()
  cold.attack.heads=[null,null,null,null]
  cold.attack.mix=0
  cold.space.heads=null
  cold.space.mix=0
  cold.gate={weights:null,mix:0}
  assert.deepEqual(publicModel(cold),cold)
  for(const change of [m=>m.attack.rescue=[],m=>m.gate.winner=2,m=>m.space.ranks=[],
    m=>m.space.heads[0].pop(),m=>m.attack.live.pop(),m=>m.attack.heads[1].pop(),
    m=>m.gate.weights[1]=Infinity,m=>m.gate.weights.pop(),m=>m.gate.mix=1.2]){
    const m=sample()
    change(m)
    assert.throws(()=>publicModel(m))
  }
})
test('the standalone closure keeps the original opening and a single dispatcher',async()=>{
  const code=await compile(sample())
  const api=new Script(code+'\n;stancePlayer').runInNewContext({},
    {contextCodeGeneration:{strings:false,wasm:false}})
  assert.deepEqual(Object.keys(api),['wrap'])
  const expected={kind:'end'},base=()=>({next:()=>expected})
  let built=0
  const start=api.wrap(()=>{built++;return base})({}, {notify:assert.fail},base)
  assert.equal(start({}).next(),expected)
  assert.equal(built,1)
})
