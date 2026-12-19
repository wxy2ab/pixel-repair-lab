import assert from 'node:assert/strict'
import test from 'node:test'
import {runInNewContext} from 'node:vm'
import {digest} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {core} from '../scripts/mistvale-evolution-campaign-trials.mjs'
import {frozen as risk} from '../scripts/mistvale-evolution-circuit-fit.mjs'
import {frozen as intent} from '../scripts/mistvale-evolution-maneuver-intent-fit.mjs'
import {project} from '../scripts/mistvale-evolution-circuit-vector.mjs'
import {allows} from '../scripts/mistvale-evolution-circuit-policy.mjs'
import {kernel,render,validate} from '../scripts/mistvale-evolution-circuit-export.mjs'
import {pick,samples} from '../scripts/mistvale-evolution-circuit-browser.mjs'

const current=risk(),pressure=intent()
const rule={trees:[['riskDelta',0,1,-1],['closeDelta',1,-.5,.5]],cut:.25}
const mock={risk:current.model,intent:pressure.model.x,minimum:1.6,accept:rule}
test('校验 58 维风险树、落点阈值和可见决策字段，拒绝隐私数据与旧版输入',()=>{
  for(const accept of [true,false,rule])validate({...mock,accept})
  for(const accept of [null,1,{...rule,cut:Infinity},{...rule,trees:[]},{...rule,samples:[]},
    ...['seed','winner','seat','rng','</script>'].map(k=>({trees:[[k,1,0,1]],cut:0}))])
    assert.throws(()=>validate({...mock,accept}))
  assert.throws(()=>validate({...mock,minimum:0}))
  assert.throws(()=>validate({...mock,training:[]}))
  assert.throws(()=>validate({...mock,risk:{...mock.risk,n:57}}))
  const bad=structuredClone(mock)
  bad.risk.trees[0]=[58,0,[0,0,0],[1,1,1]]
  assert.throws(()=>validate(bad))
  assert.throws(()=>samples(mock,[8,9]))
})
test('内联风险预测、投票临界点与 Node 一致',()=>{
  const code=kernel().replace('return circuit\n})()','return {project,allows}\n})()')
  const lib=runInNewContext(code+'\nstartCircuit')
  for(const scale of [0,.1,1,2]){
    const x=Array.from({length:58},(_,i)=>i%7*scale)
    assert.deepEqual([...lib.project(mock.risk,x)],project(mock.risk,x))
  }
  for(const riskDelta of [-1,0,1])for(const closeDelta of [1,2]){
    const x={riskDelta,closeDelta}
    assert.equal(lib.allows(rule,x),allows(rule,x))
  }
  assert.equal(lib.allows(rule,{riskDelta:0,closeDelta:1}),true)
  assert.throws(()=>lib.allows(rule,{}),/Unknown public/)
})
test('只依据决策当时的输入选样，避免读取后续战绩或实际损失',()=>{
  function item(round,fog,riskDelta,kind,next){
    return {decision:{round,x:{fog,riskDelta,closeDelta:1},pick:{original:{kind},action:{kind:next}}},
      get pair(){throw Error('Aftermath leak')},get results(){throw Error('Result leak')}}
  }
  const picked=pick(mock,[item(3,1,-1,'attack','move'),item(5,0,-1,'move','attack'),
    item(7,0,0,'move','attack'),item(9,0,1,'move','move'),item(10,0,-1,'attack','move')])
  assert.deepEqual(picked.map(t=>[t.j,t.route]),[[1,'move-attack'],[3,'declined'],[4,'attack-move']])
})
test('离线包包含冻结风险、意图及决策模型，不含训练图、重放或评分入口',()=>{
  const {shared}=core(),{html,ffa,hash}=render(shared,mock)
  assert.equal(hash,digest({shared,gate:true,circuit:mock}))
  for(const page of [html,ffa]){
    assert.ok(page.includes('name="mistvale-circuit-model" content="'+hash+'"'))
    assert.match(page,/交锋落点实验/)
    assert.match(page,/Safer firing positions/)
    assert.doesNotMatch(page,/reserveDriver|maneuverProbe|frontierChange|<script\s+src=|circuit-games|circuit-fit|circuit-select/)
    assert.ok(!current.plan.maps.some(t=>page.includes(t)))
    assert.ok(!pressure.plan.terrains.some(t=>page.includes(t)))
  }
})

// A forced refusal checks the unchanged staged continuation independently
// of the learned gate. The mock capsule only lives in a disconnected page.
if(process.env.MISTVALE_CIRCUIT_PROBE==='1')test('第 10 批训练图 361 拒绝换位，与原局指令和 Node 一致',async t=>{
  const {offline}=await import('./mistvale-browser.mjs')
  const {setup,input}=await import('../scripts/mistvale-evolution-council-games.mjs')
  const {proposal,rules}=await import('../scripts/mistvale-evolution-circuit-games.mjs')
  const {packed}=await import('../scripts/mistvale-evolution-jobs.mjs')
  const {runtime}=await import('../scripts/mistvale-evolution-runtime.mjs')
  const {installKnownForts}=await import('../scripts/mistvale-evolution-known-forts.mjs')
  const {compare}=await import('../scripts/mistvale-evolution-circuit-browser.mjs')
  const M=runtime(),db=setup([10]),model={...rules(10).model,accept:false}
  const entry=db.tasks.find(s=>s.i===361&&!s.seat),{i,index,seat}=entry
  const {proof,env}=input()(entry),{data,link,log}=packed(entry.file)
  assert.equal(link,digest([entry.key,proof,data,log]))
  const d=proposal(M,proof,data,model)
  assert.equal(d.round,17)
  const sample={proof,policy:env.config.policy,data,events:data.events,expected:[{...d,accepted:false}],
    index,i,seat,route:'declined',until:Math.max(d.round,data.events.at(-1).round)+1,link}
  const {html}=render(sample.policy,model)
  const at=html.indexOf('const startCircuit=')
  const content=html.slice(html.lastIndexOf('<script>',at)+8,html.indexOf('</script>',at))
  const page=await offline(t)
  if(!page)return
  const undo=installKnownForts(M)
  try{
    page.setDefaultTimeout(120000)
    await page.addScriptTag({content})
    const row=await compare(page,M,model,sample)
    assert.equal(row.orders,314)
    assert.equal(row.votes[0].accepted,false)
    assert.equal(row.stages.adjust,undefined)
  }finally{undo()}
})
