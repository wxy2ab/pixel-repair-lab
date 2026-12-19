import assert from 'node:assert/strict'
import test from 'node:test'
import {runInNewContext} from 'node:vm'
import {digest} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {core} from '../scripts/mistvale-evolution-campaign-trials.mjs'
import {frozen} from '../scripts/mistvale-evolution-maneuver-intent-fit.mjs'
import {consult} from '../scripts/mistvale-evolution-council-policy.mjs'
import {kernel,render,validate} from '../scripts/mistvale-evolution-council-export.mjs'
import {votes,pick,publicFrame,fixture,compare} from '../scripts/mistvale-evolution-council-browser.mjs'

const {model:{x:intent},plan}=frozen()
const rule={trees:[['pressure',.5,-1,1],['threat',3,.25,-.75]],cut:.125}
test('两层判断可用布尔常量或具名数值树，拒绝不合法字段和私有参数',()=>{
  for(const adopt of [true,false,rule])for(const alert of [false,true,rule])validate({intent,adopt,alert})
  for(const bad of [null,1,'false',{...rule,cut:NaN},{...rule,trees:[]},{...rule,training:[]},
    {trees:[['seed',0,1,0]],cut:0},{trees:[['seat',0,1,0]],cut:0},
    {trees:[['</script>',0,1,0]],cut:0},{trees:[['mass',0,1,Infinity]],cut:0}])
    assert.throws(()=>validate({intent,adopt:true,alert:bad}))
  assert.throws(()=>validate({intent,adopt:true,alert:rule,observations:[]}))
})
test('内联投票与原生比较完全相同，包括左右阈值和等于票线',()=>{
  const code=kernel().replace('return council\n})()','return consult\n})()')
  const f=runInNewContext(code+'\nstartCouncil')
  for(const pressure of [.49,.5,.51])for(const threat of [3,4])
    for(const model of [true,false,rule])assert.equal(f(model,{pressure,threat}),consult(model,{pressure,threat}))
  assert.equal(f(rule,{pressure:.51,threat:4}),true)
  assert.throws(()=>f(rule,{pressure:.51}),/Unknown public/)
})
test('拒绝布阵后不查第二次选择，示例筛选不检查胜负或时间成本',()=>{
  const at=(kind,round,pressure)=>({kind,round,fields:{fog:0,pressure,threat:3},proposal:{stage:'deploy'}})
  const model={intent,adopt:rule,alert:true}
  const first=at('adopt',7,.1)
  const forbidden={get kind(){throw Error('Unreached decision')}}
  assert.deepEqual(votes(model,[first,forbidden]),[{...first,accepted:false}])
  const decisions=[[first],[at('adopt',5,.1)],[at('adopt',6,.6),at('alert',10,.8)]]
  const rows=decisions.map((d,i)=>({i,seat:1,decisions:d,get results(){throw Error('Outcome leak')}}))
  assert.deepEqual(pick(model,rows).map(r=>[r.i,r.route]),[[1,'adopt-false'],[2,'alert-true']])
})
test('浏览器复核只接收当前席位无雾视野，去除随机性并隔离对手库存',()=>{
  const M={v4Visible:v=>v}
  const v={seed:27,seat:1,side:0,ffaId:3,gold:[3,0],commands:[{},{points:0,used:false}],
    eco:{stocks:[{},{iron:0}]},config:{seed:27,fog:'off'}}
  const frame=publicFrame(M,v,1)
  assert.equal(frame.seed+frame.config.seed,0)
  assert.equal(v.config.seed,27)
  assert.throws(()=>publicFrame(M,v,0))
  for(const delta of [{rng:1},{trace:[]},{gold:[3,8]},{eco:{stocks:[{},{ore:4}]}},{fog:[1]}])
    assert.throws(()=>publicFrame(M,{...v,...delta},1))
})
test('标准页和多人页均只内联 live 组件、冻结意图模型和两个判断头',()=>{
  const {shared}=core(),model={intent,adopt:true,alert:rule}
  const {html,ffa,hash}=render(shared,model)
  assert.equal(hash,digest({shared,gate:true,council:model}))
  for(const page of [html,ffa]){
    assert.ok(page.includes('name="mistvale-council-model" content="'+hash+'"'))
    assert.match(page,/布阵与临敌应变实验/)
    assert.match(page,/Formation and response trial/)
    assert.doesNotMatch(page,/reserveDriver|maneuverProbe|frontierChange|<script\s+src=|council-games|council-fit/)
    assert.ok(!plan.terrains.some(t=>page.includes(t)))
  }
})

// Optional mechanism check. Install the generated capsule in memory only.
// The actual export and its receipts use frozen() exclusively.
if(process.env.MISTVALE_COUNCIL_PROBE==='1')test('布尔判断覆盖训练图的采纳、拒绝和临阵接管',async t=>{
  const {offline}=await import('./mistvale-browser.mjs')
  const {runtime}=await import('../scripts/mistvale-evolution-runtime.mjs')
  const {installKnownForts}=await import('../scripts/mistvale-evolution-known-forts.mjs')
  const {setup}=await import('../scripts/mistvale-evolution-council-response.mjs')
  const {input}=await import('../scripts/mistvale-evolution-council-games.mjs')
  const get=input(),db=setup(),M=runtime(),undo=installKnownForts(M)
  const page=await offline(t)
  try{
    if(!page)return
    page.setDefaultTimeout(120000)
    for(const [i,seat,adopt,alert,route,orders] of [
      [166,0,true,true,'response',363],[185,1,true,false,'staged',208],[166,2,false,true,'shared',83]
    ]){
      const model={intent,adopt,alert}
      const entry=db.tasks.find(x=>x.t.i===i&&x.t.seat===seat)
      const sample=fixture(model,entry,get(entry.t))
      const {html}=render(sample.policy,model)
      const at=html.indexOf('const startCouncil=')
      const content=html.slice(html.lastIndexOf('<script>',at)+8,html.indexOf('</script>',at))
      await page.reload()
      await page.waitForFunction(()=>globalThis.MV?.board?.s&&MV.board.scale>0)
      await page.addScriptTag({content})
      const result=await compare(page,M,model,sample)
      assert.deepEqual([result.route,result.orders],[route,orders])
      assert.deepEqual(result.votes.map(x=>x.accepted),adopt?[adopt,alert]:[false])
    }
  }finally{undo()}
})
