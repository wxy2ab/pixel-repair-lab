import test from 'node:test'
import assert from 'node:assert/strict'
import {Script} from 'node:vm'
import {existsSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {distribution,filename,pack,fit,origin,sha} from '../scripts/mistvale-evolution-inlet-avenue-web.mjs'

const read=k=>readFileSync(join(distribution,k),'utf8')
const summary=JSON.parse(read('verification.json'))
const js=read(filename)
const example=read('README.md').split('```js\n')[1].split('\n```')[0]
function session(){
  return new Script(js+'\n'+example+'\n;({api,input,result})').runInNewContext(
    {console:{log(){}}},{contextCodeGeneration:{strings:false,wasm:false}})
}
test('documented guarded trial runs without a host game, imports or Node globals',()=>{
  const {api,result}=session()
  assert.equal(sha(js),summary.hash)
  assert.equal(Buffer.byteLength(js),summary.bytes)
  assert.deepEqual(Object.keys(api).sort(),['decide','schema'])
  assert.ok(Object.isFrozen(api)&&Object.isFrozen(api.schema))
  assert.deepEqual([result.arm,result.chance,result.sites.length],['base',.384009845,9])
  assert.deepEqual({...result.sites[0]},{x:15,y:11,k:'cross'})
  assert.ok(Object.values(result.intent).every(v=>v>=.02&&v<=1))
  assert.equal(new Set(result.sites.map(t=>t.x+'/'+t.y)).size,result.sites.length)
})
test('only live fields are read and input and internal model remain isolated',()=>{
  const {api,result,input}=session(),snapshot=JSON.stringify(input)
  const forbidden={get(){assert.fail('Read a non-public field')}}
  for(const obj of [input,input.enlist,input.offers.guild,input.intent,input.field,input.field.home])
    for(const k of ['attack','rng','seed','results','winner','orders','trace','losses','labels'])
      Object.defineProperty(obj,k,forbidden)
  const first=api.decide(input)
  first.sites.length=0
  first.intent.cross=0
  assert.deepEqual(api.decide(input),result)
  assert.equal(JSON.stringify(input),snapshot)
  input.zone=[]
  assert.ok(api.decide(input).sites.length>0)
  input.offers.line.metrics.failed=1
  input.offers.guild.metrics.failed=1
  assert.equal(api.decide(input).arm,'base')
})
test('missing numbers, incorrect turn, invalid board and mismatched seat counts are rejected',()=>{
  const {api,input}=session()
  for(const modify of [
    t=>delete t.intent.front,t=>t.avenue.fast=NaN,t=>t.enlist.x.round=4,t=>t.enlist.x.actions=0,
    t=>t.enlist.x.players=4,t=>t.zone[0].x=t.field.w,t=>t.field.rivals=[],t=>t.race=6]){
    const row=structuredClone(input)
    modify(row)
    assert.throws(()=>api.decide(row),/Invalid|Expected|outside/)
  }
})
test('esbuild browser output reconstitutes from the two frozen live models',
  {skip:!existsSync(join(fit,'summary.json'))},async()=>{
    const rebuilt=await pack(true)
    assert.equal(rebuilt.js,js)
    assert.equal(summary.weights,origin.weights)
    assert.equal(summary.automatic,false)
    assert.deepEqual([summary.matches,summary.maps,summary.nodeGlobals,summary.requests,summary.errors],
      [432,144,0,0,0])
  })
