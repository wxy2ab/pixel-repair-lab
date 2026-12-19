import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {Script} from 'node:vm'
const root=new URL('../training/mistvale/evolution/',import.meta.url)
const read=path=>readFileSync(new URL(path,root),'utf8')
const report=JSON.parse(read('inlet-outlook-web/outlook-web-verification.json'))
const code=read('inlet-outlook-web/outlook-web.js')
const api=new Script(code+'\n;globalThis.MistvaleOutlook').runInNewContext(Object.create(null),
  {contextCodeGeneration:{strings:false,wasm:false}})
const page=JSON.parse(read('inlet/outlook-data/'+report.archive+'/batch-205.json'))
const x=page.maps[0].points[0].x
test('Verified offline build exposes only the manual interface',()=>{
  assert.equal(createHash('sha256').update(code).digest('hex'),report.hash)
  assert.deepEqual(Object.keys(api).sort(),['advice','decide','scan','schema','session'])
  assert.deepEqual([...api.schema],Object.keys(x))
  assert.deepEqual([report.automatic,report.offline,report.nodeGlobals,report.requests,report.positions,report.scans],
    [false,true,0,0,1005,70])
  assert.ok(report.maxScoreError<1e-14)
})
test('Advice uses only the public schema and rejects invalid inputs',()=>{
  const dirty={...x,get winner(){throw Error('Outcome accessed')}}
  assert.deepEqual(api.advice(dirty),api.advice(x))
  assert.equal(api.decide(dirty),api.decide(x))
  for(const invalid of [{round:0},{players:3},{limited:0},{wind:NaN},{nextRound:99}])
    assert.throws(()=>api.advice({...x,...invalid}),/Expected|invalid/)
  assert.throws(()=>api.scan({}, {config:{seed:123},side:0,seat:0}),/public/)
  assert.equal(api.scan({}, {config:{seed:0,sides:4},side:0,seat:0}),null)
  assert.equal(api.advice(null),null)
  assert.equal(api.decide(null),'base')
})
test('Use one seat once per round and only act on an alert',()=>{
  const next=api.session()
  assert.equal(next(x).arm,'base')
  assert.throws(()=>next(x),/increasing/)
  assert.throws(()=>next({...x,round:2,secondSeat:1,nextRound:3}),/seat/)
  assert.equal(next(null).arm,'base')
})
