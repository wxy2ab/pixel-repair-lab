import test from 'node:test'
import assert from 'node:assert/strict'
import {runInNewContext} from 'node:vm'
import {digest} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {core} from '../scripts/mistvale-evolution-campaign-trials.mjs'
import {frozen} from '../scripts/mistvale-evolution-maneuver-intent-fit.mjs'
import {gap} from '../scripts/mistvale-evolution-rendezvous-zones.mjs'
import {flank} from '../scripts/mistvale-evolution-circuit-wave.mjs'
import {overview,score,decide} from '../scripts/mistvale-evolution-compass-policy.mjs'
import {kernel,render,validate} from '../scripts/mistvale-evolution-compass-export.mjs'
import {pick,samples} from '../scripts/mistvale-evolution-compass-browser.mjs'

const previous=frozen(),intent=previous.model.x
const head={trees:[['balance',1,0,1],['fog',0,0,1]],cut:0}
const model={intent,rule:{group:head,march:.5,threshold:.2}}
const plain=t=>JSON.parse(JSON.stringify(t))
function compiled(){
  const code=kernel().replace('return compass\n})()',
    'return {compass,pursue,overview,flank,score,decide}\n})()')
  return runInNewContext(code+'\nstartCompass')
}

test('只允许三种固定方案或双头选择器，拒绝隐私与后验特征',()=>{
  for(const rule of ['keep','group','march',model.rule,{group:.125,march:-.25,threshold:0}])
    validate({intent,rule})
  const bad=['rng','seed','seat','winner','damage','baseLength','retry','</script>']
    .map(k=>({...head,trees:[[k,0,1,0]]}))
  for(const group of [null,true,Infinity,{...head,cut:NaN},{...head,trees:[]},{...head,rows:[]},...bad])
    assert.throws(()=>validate({intent,rule:{...model.rule,group}}))
  assert.throws(()=>validate({intent,rule:'volley'}))
  assert.throws(()=>validate({...model,planner:{}}))
  assert.throws(()=>validate({intent,rule:{...model.rule,threshold:Infinity}}))
  assert.throws(()=>samples(model,[7,12]))
})
test('内联评分、平手和拒绝阈值与原版一致，追击阶段禁止主动集火',()=>{
  const lib=compiled()
  for(const balance of [.5,1,2])for(const fog of [0,1]){
    const x={balance,fog}
    assert.equal(lib.score(head,x),score(head,x))
    assert.equal(lib.decide(model.rule,x),decide(model.rule,x))
    assert.equal(lib.decide({...model.rule,threshold:1},x),'keep')
  }
  assert.throws(()=>lib.score(head,{}),/Unknown decision/)
  for(const attack of [true,undefined,0])assert.throws(()=>lib.pursue({},null,null,{attack},[]),/volley/)
  assert.equal(typeof lib.pursue({},null,null,{attack:false},[]),'function')
})
test('旧行军、侧翼与追击算法保留各自私有函数，能生成相同的会合点',()=>{
  const M={distance:gap},lib=compiled()
  const unit=(id,side,x,y,type='archer')=>({id,side,x,y,type,role:'line',hp:35,maxHp:40,
    mp:5,remaining:5,reach:3,fly:0,woods:2,hills:2})
  const target=unit(10,1,31,12,'leader')
  const frame={w:40,h:24,tiles:Array(24).fill('.'.repeat(40)),players:2,city:1,fog:0,
    leaders:1,gold:80,units:[unit(1,0,4,12,'leader'),
      ...Array.from({length:8},(_,i)=>unit(2+i,0,6+i,i+8)),target,unit(11,1,22,8)]}
  assert.deepEqual(plain(lib.overview(M,frame,9)),overview(M,frame,9))
  for(const side of [1,-1]){
    const point=flank(M,frame,target,side)
    assert.ok(point)
    assert.deepEqual(plain(lib.flank(M,frame,target,side)),point)
  }
})
test('按公开窗口挑选样本，包含无触发、拒绝改动、转场及带雾会合',()=>{
  const row=(round,fog,flank,balance)=>({
    decision:round?{offer:{round,x:{fog,flank,balance}}}:null,
    get results(){throw Error('Terminal leak')},get variants(){throw Error('Future leak')}
  })
  const rows=[row(),row(26,1,1,2),row(20,1,1,2),row(21,1,0,2),row(22,0,0,1)]
  assert.deepEqual(pick(model,rows).map(r=>[r.j,r.route]),
    [[0,'no-window'],[2,'rally'],[3,'spread'],[4,'march']])
  assert.deepEqual(pick({intent,rule:'keep'},rows).map(r=>r.route),['no-window','keep','keep'])
})
test('单机与多人页面只含意图和正式出棋分支，不带训练轨迹和调度器',()=>{
  const {shared}=core(),{html,ffa,hash}=render(shared,model)
  assert.equal(hash,digest({shared,gate:true,compass:model}))
  for(const page of [html,ffa]){
    assert.ok(page.includes('name="mistvale-compass-model" content="'+hash+'"'))
    assert.match(page,/后援行军实验/)
    assert.match(page,/Reinforcement routes/)
    assert.match(page,/session.vote=session.pendingVote\?\?null/)
    assert.doesNotMatch(page,/reserveDriver|maneuverProbe|frontierChange|<script\s+src=|compass-games|compass-cycle|baseLosses/)
    assert.ok(!previous.plan.terrains.some(t=>page.includes(t)))
  }
})

// Optional smoke check. The fixed rule and page stay in memory throughout.
if(process.env.MISTVALE_COMPASS_PROBE==='1')test('训练图强制会合，核对档案、Node 和断网 Chromium',async t=>{
  const {offline}=await import('./mistvale-browser.mjs')
  const {runtime}=await import('../scripts/mistvale-evolution-runtime.mjs')
  const {installKnownForts}=await import('../scripts/mistvale-evolution-known-forts.mjs')
  const {compare}=await import('../scripts/mistvale-evolution-compass-browser.mjs')
  const mock={intent,rule:'group'},cases=samples(mock,[7])
  const {html}=render(core().shared,mock),at=html.indexOf('const startCompass=')
  const content=html.slice(html.lastIndexOf('<script>',at)+8,html.indexOf('</script>',at))
  const M=runtime(),page=await offline(t)
  if(!page)return
  const undo=installKnownForts(M)
  try{
    page.setDefaultTimeout(120000)
    await page.addScriptTag({content})
    const chosen=[cases.find(t=>t.route==='rally'&&t.fog==='off')??cases.find(t=>t.route==='spread'&&t.fog==='off'),
      cases.find(t=>t.route==='rally'&&t.fog!=='off')??cases.find(t=>t.route==='spread'&&t.fog!=='off')]
    for(const sample of chosen){
      assert.ok(sample)
      const row=await compare(page,M,mock,sample)
      assert.equal(row.votes[0].arm,'group')
      assert.ok(row.calls)
      console.log(row.i,row.seat,row.route,row.fog,row.calls,row.orders,row.stages)
    }
  }finally{undo()}
})
