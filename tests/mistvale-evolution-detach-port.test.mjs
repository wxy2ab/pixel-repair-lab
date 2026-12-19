import test from 'node:test'
import assert from 'node:assert/strict'
import {runInNewContext} from 'node:vm'
import {kernel,parameters} from '../scripts/mistvale-evolution-detach-port.mjs'
import {tasks} from '../scripts/mistvale-evolution-detach-port-fixtures.mjs'
import {review} from '../scripts/mistvale-evolution-detach-port-browser.mjs'
import {digest} from '../scripts/mistvale-v13-auto-jobs.mjs'

test('封存源码与权重一致，页面不内联训练样本或文件访问',()=>{
  const {intent,shared}=parameters()
  assert.equal(intent.length,3)
  assert.equal(shared.classifier.version,1)
  const src=kernel()
  assert.doesNotMatch(src,/456\/0|420\/0|315\/1|readFile|process\.|\.rng\b|\.seed\b|workerData|import\(/)
  assert.match(src,/const P=masked\(M,s\)/)
  assert.match(src,/M\.sight\(s,p,lord,field\.tiles\)/)
  assert.deepEqual(tasks().map(t=>[t.index,t.i,t.seat]),[[12,456,0],[11,420,0],[8,315,1]])
})
test('内联版保留歼灭战与无目标时的原控制器',()=>{
  const start=runInNewContext(kernel()+'\nstartSentry',{})
  for(const victory of ['leaders','eliminate']){
    const live={round:31,units:[],get rng(){assert.fail('private')}}
    const end={kind:'end'}
    const M={mapOf:()=>({rules:{victory}}),v4Visible:v=>v}
    const ctx={fallback:v=>{assert.equal(v,live);return {next:()=>end}},notify:assert.fail}
    assert.equal(start(M,ctx,{intent:[]},assert.fail)(live).next(live),end)
  }
})
test('拒绝未覆盖的指令、错误的射位或虚假的集火触发',()=>{
  const expected=[{round:1,id:17,target:1,x:2,y:3,offset:0}]
  const action={kind:'attack',id:17,target:1,attack:0}
  const fixture={seat:1,expected,events:[{offset:0,action}],fog:'partial',until:1,
    data:{hash:'a',trace:[[1,1,action],[0,1,{kind:'end'}]]}}
  const row={votes:expected,orders:1,commands:digest([{action,offset:0}]),stages:{'salvo-hit':1}}
  assert.equal(review(fixture,row).orders,1)
  assert.throws(()=>review(fixture,{...row,orders:0}))
  assert.throws(()=>review(fixture,{...row,votes:[{...expected[0],x:1}]}))
  assert.throws(()=>review(fixture,{...row,stages:{}}))
})
