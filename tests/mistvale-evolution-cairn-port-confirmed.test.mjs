import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Script} from 'node:vm'
import {standalone,training} from '../scripts/mistvale-evolution-cairn-port-core.mjs'
import {confirmedKernel,trainingGame} from '../scripts/mistvale-evolution-cairn-port-confirmed.mjs'
import {diagnose} from '../scripts/mistvale-evolution-cairn-port-recheck.mjs'
import {kernel} from '../scripts/mistvale-evolution-sally-pack.mjs'

test('confirmed deploys the blind zero branch without the older raider entry',()=>{
  const body=confirmedKernel()
  assert.ok(body.includes(kernel('confirmed')))
  assert.ok(!body.includes(kernel('raider')))
  const {weights}=training('raider+brace')
  const src=standalone({...weights,attack:'confirmed'},body)
  const script=new Script(src+'\n;MistvaleCairn.driver')
  assert.equal(typeof script.runInNewContext({}, {contextCodeGeneration:{strings:false,wasm:false}}),'function')
})

test('the 1772/1 regression fixture is a sealed training game with only observed targets',()=>{
  const {original}=trainingGame([49,1772,1])
  const records=original.one.observations
  assert.ok(records.length>0&&records.every(t=>t.value.seen))
  assert.equal(records.filter(t=>t.value.reason==='strike').length,3)
  assert.equal(records[0].offset,859)
  assert.deepEqual(original.one.data.trace[835],[1,10,{kind:'move',id:12,x:14,y:25,z:0}])
})

test('distinguish legal scouting through unknown terrain from an impossible step',()=>{
  const frame={v:{fog:['0011'],units:[{id:9,type:'rider',x:0,y:0}]},
    layout:{w:4},routes:{9:[{x:3,y:0,cost:3,path:[{x:1,y:0},{x:2,y:0},{x:3,y:0}]}]}}
  const move=x=>({action:{kind:'move',id:9,x,y:0},votes:[],changes:[]})
  const report=diagnose(frame,move(3),move(1))
  assert.equal(report.training.legal,true)
  assert.equal(report.training.known,false)
  assert.equal(report.training.unseen,2)
  assert.equal(report.browser.legal,false)
  assert.equal(report.browser.known,true)
})
