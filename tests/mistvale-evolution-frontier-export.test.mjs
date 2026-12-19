import test from 'node:test'
import assert from 'node:assert/strict'
import {runInNewContext} from 'node:vm'
import {digest} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {core} from '../scripts/mistvale-evolution-campaign-trials.mjs'
import {reserve,kernel,render} from '../scripts/mistvale-evolution-frontier-export.mjs'
import {visible,compareOrder} from '../scripts/mistvale-evolution-frontier-browser.mjs'

test('只内联冻结的 Shared 与预备队策略，两页共享指纹且无训练样本',()=>{
  const {shared}=core()
  const {html,ffa,hash}=render(shared)
  assert.equal(hash,digest({shared,gate:true,reserve}))
  for(const s of [html,ffa]){
    assert.ok(s.includes('name="mistvale-frontier-model" content="'+hash+'"'))
    assert.ok(s.includes("T('预备队实验','Reserve trial')"))
    assert.equal(s.split('session.start??=reserveDriver(').length,2)
    assert.doesNotMatch(s,/<script\s+src=|frontier-arena|frontier-games|frontier-browser|dev-31|dev-32/i)
  }
  assert.match(html,/if\(s\.ffaId&&!M\.marchFfaHeroes\)/)
  assert.doesNotMatch(ffa,/if\(s\.ffaId&&!M\.marchFfaHeroes\)/)
  assert.match(ffa,/M\.marchFfaHeroes=/)
  assert.throws(()=>render(shared,{...reserve,radius:6}))
  assert.throws(()=>render(shared,{...reserve,trace:[]}))
  assert.throws(()=>render({...shared,gate:true}))
})
test('独立控制器在首次越界时重排，隐藏信息不可见，回合之后取消限制',()=>{
  const driver=runInNewContext(kernel()+'\nreserveDriver')
  const M={v4Visible:v=>v,mapOf:()=>({rules:{victory:'eliminate'},spawns:[]}),formation:()=>null,
    distance:(a,b)=>Math.abs(a.x-b.x),townLimits:()=>({actions:0}),
    stats:()=>({hp:44,mp:5,attacks:[],heal:0,reach:1}),
    moves:()=>[{x:8,y:0},{x:1,y:0}]}
  const moves=M.moves
  const v={round:7,side:0,config:{},gold:[28,0],units:Array.from({length:8},(_,i)=>
    ({id:i+1,type:i?'wolf':'leader',side:0,hp:44,x:0,y:0}))}
  const events=[]
  const start=driver(M,{notify:t=>events.push(t),fallback:s=>({next:()=>({kind:'move',id:1,...M.moves(s,1)[0]})})},reserve)
  assert.equal(start(v).next(v).x,1)
  assert.equal(events.length,1)
  assert.equal(events[0].opening,true)
  assert.equal(events[0].original.x,8)
  assert.equal(M.moves,moves)
  v.round=12
  assert.equal(start(v).next(v).x,8)
  assert.equal(events.length,1)
})
test('只接受遮蔽后的本席公开局面，拒绝对手指令记录和非零隐藏库存',()=>{
  const v={seed:621,config:{seed:17,fog:'off'},ffaId:1,side:0,seat:0,units:[],gold:[18,0],
    eco:{stocks:[{gem:1},{gem:0}]},commands:[{points:4},{points:0,used:false}]}
  const M={v4Visible:v=>v}
  const s=visible(M,v)
  assert.equal(s.seed,0)
  assert.equal(s.config.seed,0)
  assert.equal(v.config.seed,17)
  for(const patch of [{trace:[]},{rng:13},{history:[1]},{actions:[2]},{gold:[18,3]},{fog:{}},
    {commands:[{}, {points:0,used:false,orders:[1]}]},{eco:{stocks:[{gem:1},{gem:8}]}}])
    assert.throws(()=>visible(M,{...v,...patch}))
})
test('逐令匹配包括首次改招前的原始动作、角色和实时特征',()=>{
  const action={kind:'move',id:6,x:6,y:28,z:0}
  const event={action,stage:'frontier',role:'bow',round:18,x:[18,4],opening:true,original:{...action,x:9,y:27}}
  const result={action,event},record={...event,offset:330}
  compareOrder(result,action,record,330)
  compareOrder({action,event:null},action,undefined,331)
  for(const delta of [{role:'guard'},{opening:false},{x:[18,3]},{original:{...event.original,id:9}}])
    assert.throws(()=>compareOrder({action,event:{...event,...delta}},action,record,330))
  assert.throws(()=>compareOrder(result,action,undefined,330))
  assert.throws(()=>compareOrder(result,event.original,record,330))
})
