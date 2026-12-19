import test from 'node:test'
import assert from 'node:assert/strict'
import {care,careDriver,retained} from '../scripts/mistvale-evolution-pivot-care.mjs'
import {checkPrefix,totals} from '../scripts/mistvale-evolution-pivot-care-games.mjs'

function scene(){
  const v={side:0,round:2,phase:'playing',config:{},gold:[1,1],fog:false,
    get rng(){assert.fail('rng')},get seed(){assert.fail('seed')},
    units:[
      {id:1,side:0,type:'archer',x:1,y:0,mp:0,hp:10},
      {id:2,side:0,type:'medic',x:0,y:0,mp:0,hp:40},
      {id:3,side:1,type:'leader',x:2,y:0,mp:0,hp:10}
    ]}
  const M={v4Visible:t=>t,explored:()=>true,distance:(a,b)=>Math.abs(a.x-b.x),
    mapOf:()=>({w:3,h:1,tiles:['...'],spawns:[],rules:{victory:'leaders'}}),
    abilities:u=>u.type==='medic'?['heal']:[],skills:{heal:{kind:'heal',reach:1}},
    stats:()=>({hp:40,mp:1,reach:1,attacks:[{reach:1,damage:20,strikes:1}]}),
    formation:()=>'',townLimits:()=>({}),sight:()=>true,moves:()=>[],routes:()=>new Map(),
    skillPreview:(s,id,skill,target)=>id===2&&skill==='heal'&&target===1?{amount:15}:null,
    forecast:()=>({}),exchangeOdds:()=>({dealt:10,taken:0,loss:0,kill:.96}),preview:()=>true}
  return {M,v}
}
test('firing commitment must survive on the same leader with at most one slot lost',()=>{
  const before={target:3,damage:50,slots:4}
  const enough={target:3,plan:{slots:3,damage:45}}
  assert.equal(retained(before,enough),true)
  assert.equal(retained(before,null),false)
  assert.equal(retained(before,{...enough,target:4}),false)
  assert.equal(retained(before,{target:3,plan:{slots:2,damage:50}}),false)
  assert.equal(retained(before,{target:3,plan:{slots:4,damage:44.9}}),false)
})
test('projected care requires a previous veteran, public healing and enough health restored',()=>{
  const {M,v}=scene(),first={target:3,slots:1,damage:10}
  assert.equal(care(M,v,first,new Set()).choice,null)
  const old=new Set([1,2])
  assert.deepEqual(care(M,v,first,old).choice.heal,{kind:'skill',skill:'heal',id:2,target:1})
  assert.equal(v.units[1].acted,undefined)
  M.skillPreview=()=>({amount:7})
  assert.equal(care(M,v,first,old).choice,null)
  M.skillPreview=()=>({amount:15})
  M.sight=()=>false
  assert.equal(care(M,v,first,old).choice,null)
})
test('only the first salvo can be delayed, and the buffered order is not issued twice',()=>{
  const {M,v}=scene(),events=[],log={salvo:[]}
  const driver=careDriver(M,{notify:e=>events.push(e),fallback:()=>({next:()=>({kind:'end'})})},[],log)
  const earlier={side:0,round:1,phase:'playing',config:{},gold:[1,1],units:v.units.slice(0,2)}
  assert.equal(driver(earlier).next(earlier).kind,'end')
  const active=driver(v)
  assert.equal(active.next(v).kind,'skill')
  assert.equal(log.salvo.length,0)
  v.units[1].acted=true
  v.units[0].hp=25
  const attack=active.next(v)
  assert.equal(attack.kind,'attack')
  assert.equal(attack.target,3)
  assert.equal(log.salvo.length,1)
  assert.deepEqual(events.map(t=>t.stage),['care-heal','salvo-hit'])
  assert.equal(log.probe.first.target,3)
})
test('prefix authentication rejects altered opponent orders, missing heals and cross-seat differences',()=>{
  const a={kind:'attack',id:4,target:5},move={kind:'move',id:3,x:1,y:2,z:0},heal={kind:'skill',skill:'heal',id:3,target:2}
  const prefix=[1,3,{kind:'end'}],point={offset:1,probe:{first:{round:4},original:a,choice:{move,heal}}}
  const old={terrain:'x',combat:42,trace:[prefix,[0,4,a]],events:[]}
  const data={...old,trace:[prefix,[0,4,move],[0,4,heal]],
    events:[{offset:1,round:4,stage:'care-move',action:move},{offset:2,round:4,stage:'care-heal',action:heal}]}
  assert.ok(checkPrefix(old,data,point,0))
  assert.throws(()=>checkPrefix(old,{...data,trace:[[1,3,a],...data.trace.slice(1)]},point,0))
  assert.throws(()=>checkPrefix(old,{...data,events:data.events.slice(0,1)},point,0))
  assert.throws(()=>checkPrefix(old,data,point,1))
  assert.throws(()=>checkPrefix(old,{...data,combat:41},point,0))
})
test('same-map seats, unchanged outcomes and regressions stay in the denominator',()=>{
  const score=win=>({win,timeout:false,rounds:4,actions:7,losses:0})
  const x=totals([[false,true],[true,false],[false,false]].map(([a,b],i)=>({
    terrain:i===2?'b':'a',before:score(a),after:score(b),proof:i===2?null:{moved:true}})))
  assert.deepEqual([x.seats,x.maps,x.triggered,x.staged,x.care,x.gains,x.losses],[3,2,2,1,1,1,1])
})
