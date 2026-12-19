import assert from 'node:assert/strict'
import test from 'node:test'
import {runInNewContext} from 'node:vm'
import {digest} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {core} from '../scripts/mistvale-evolution-campaign-trials.mjs'
import {frozen} from '../scripts/mistvale-evolution-maneuver-intent-fit.mjs'
import {intentions} from '../scripts/mistvale-evolution-maneuver-intent.mjs'
import {render,kernel,validate,candidate} from '../scripts/mistvale-evolution-maneuver-export.mjs'
import {agree,masked} from '../scripts/mistvale-evolution-maneuver-browser.mjs'

test('离线包仅携带共享控制器与 43 维实时意图模型',()=>{
  const {model,plan,seal}=frozen(),{shared}=core()
  assert.equal(seal.key,candidate)
  const {html,ffa,hash}=render(shared,model.x)
  assert.equal(hash,digest({shared,gate:true,maneuver:model.x}))
  for(const page of [html,ffa]){
    assert.ok(page.includes('name="mistvale-maneuver-model" content="'+hash+'"'))
    assert.match(page,/Formation and contact trial/)
    assert.doesNotMatch(page,/reserveDriver|frontierChange|<script\s+src=|maneuver-intent-fit|maneuver-stage-games/)
    assert.ok(!plan.terrains.some(key=>page.includes(key)))
  }
  assert.throws(()=>validate(model.clock))
  assert.throws(()=>validate([{...model.x[0],samples:[]},...model.x.slice(1)]))
  const bad=structuredClone(model.x)
  bad[0].trees[0]=[43,2,[0,0,0],[1,0,0]]
  assert.throws(()=>validate(bad))
})
test('内联预测与 Node 对可见移动历史的评分逐值一致',()=>{
  const {model}=frozen()
  const homes=[{side:0,x:2,y:1},{side:1,x:25,y:3}]
  const history=[1,2,3].map(round=>({round,homes,players:2,fog:1,city:0,leaders:1,limited:0,
    units:homes.map((p,i)=>({...p,id:i+1,type:'leader',x:i?p.x-round:p.x,hp:48,mp:5,reach:2}))}))
  const M={}
  runInNewContext(kernel().replace('return (M,ctx,x)=>staged','M.check=intentions\nreturn (M,ctx,x)=>staged'),{M})
  assert.deepEqual(JSON.parse(JSON.stringify(M.check(model.x,history))),intentions(model.x,history))
})
test('迷雾样例剔除未知地形、宝物、占点和穿过未知区的路径',()=>{
  const p=x=>({x,y:0,z:0})
  const live={ffaId:1,side:0,seat:0,config:{seed:12},seed:11,fog:['0011'],units:[{...p(1),id:1,mp:4,side:0}],
    commands:[{},{points:0,used:false}],gold:[21,0],eco:{stocks:[{},{wood:0}]}}
  const M={v4Visible:s=>s,explored:(_,a)=>a.x<2,
    mapOf:()=>({w:4,h:1,tiles:['.ckf'],loot:[p(3)],economy:{plots:[p(2)]},
      spawns:[{...p(2),side:1,type:'leader'},{...p(3),side:1,type:'bow'}]}),
    moves:()=>[{...p(0),path:[p(0)],cost:1},{...p(0),path:[p(3),p(0)],cost:2},{...p(2),path:[p(2)],cost:1}]}
  const {v,layout,routes}=masked(M,live)
  assert.equal(v.config.seed,0)
  assert.equal(v.seed,0)
  assert.deepEqual(layout.tiles,['.cmm'])
  assert.equal(layout.spawns.length,1)
  assert.equal(layout.loot.length+layout.economy.plots.length,0)
  assert.equal(routes[1].length,1)
  assert.throws(()=>masked(M,{...live,units:[{...p(3),side:1}]}))
  assert.throws(()=>masked(M,{...live,gold:[21,14]}))
  assert.throws(()=>masked(M,{...live,rng:15}))
})
test('阶段、角色、目标阵营与实际出令逐项核对，仅迷雾单独核对交回原策略的时点',()=>{
  const action={kind:'move',id:2,x:4,y:6,z:0}
  const event={action,stage:'deploy',role:'screen',side:2,round:7}
  const entry={...event,offset:15}
  agree({action,event},action,entry,15,true)
  for(const delta of [{role:'lord'},{stage:'finish'},{side:1}]){
    assert.throws(()=>agree({action,event:{...event,...delta}},action,entry,15,true))
  }
  agree({action:null,event:null},action,null,16,true)
  assert.throws(()=>agree({action:null,event:null},action,null,16,false))
})
