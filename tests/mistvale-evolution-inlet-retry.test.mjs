import test from 'node:test'
import assert from 'node:assert/strict'
import {train,options} from '../scripts/mistvale-evolution-inlet-retry-pair.mjs'
import {save,menu,stock} from '../scripts/mistvale-evolution-inlet-retry-horn.mjs'
import {withPrerequisites} from '../scripts/mistvale-evolution-inlet-retry-capital.mjs'
import {spending} from '../scripts/mistvale-evolution-inlet-retry-index.mjs'
const flyer={id:4,hero:{id:'kiri'},acted:false}
const view={round:3,phase:'playing',units:[{id:1,hp:50,type:'leader',side:0}],bag:{},get rng(){throw Error('Hidden state')}}
const stat=(reach,damage,strikes=3)=>({reach,damage,strikes})

test('a mobile hero can borrow the most effective legal ranged attacks',()=>{
  const current={active:true,reason:'active',attacks:[stat(1,8)]}
  const legal={type:'archer',branch:0,attacks:[stat(3,7)]}
  const blocked={type:'other',branch:1,reason:'locked',attacks:[stat(5,12)]}
  const P={heroInfo:()=>({level:1}),heroBonds:()=>[current,blocked,legal]}
  assert.deepEqual(train(P,view,flyer,{}),{kind:'bond',id:4,type:'archer',branch:0})
  assert.equal(train(P,view,{...flyer,acted:true},{}),undefined)
  legal.attacks=[stat(1,8)]
  assert.equal(train(P,view,flyer,{}),undefined)
})
test('the scout and heavy attacker use separate talent paths',()=>{
  const P={heroInfo:()=>({level:3,points:1}),heroTree:()=>[{id:'footwork'},{id:'strength'}]}
  const next=id=>train(P,view,{...flyer,acted:true,hero:{id}},{train:true})
  assert.equal(next('kiri').talent,'footwork')
  assert.equal(next('lark').talent,'strength')
})
test('reserve the second shot before spending on movement',()=>{
  const P={v11Orders:{craft:(s,type)=>({kind:'economy',op:'craft',type}),build:()=>undefined}}
  assert.equal(stock(P,view,{s:view},{budget:1,fire:6}).type,'skyhorn')
  const stocked=Object.create(view,{bag:{value:{skyhorn:1}}})
  assert.equal(stock(P,stocked,{s:stocked},{budget:1,fire:6}).type,'hawkbrew')
})
test('the rally hands off immediately if enemy fire can reach the lord',()=>{
  const P={v4Visible:s=>s,townLimits:()=>({}),distance:()=>3,stats:()=>({reach:2,mp:4})}
  const s=Object.create(view,{units:{value:[...view.units,{id:7,hp:23,side:1,type:'archer'}]}})
  const opening=()=>assert.fail('Expected emergency response')
  const answer={kind:'end'}
  const policy=save(P,{},opening,()=>({next:()=>answer}),{start:2,fire:6})
  assert.equal(policy(s).next(),answer)
  assert.equal(policy(view).next(),answer)
})
test('preparation uses an earlier launch when historical defeats occur sooner',()=>{
  const past=early=>[{report:{early}}]
  assert.equal(menu(past(6),[])[0].fire,4)
  assert.equal(menu(past(10),[])[0].fire,6)
  assert.equal(new Set(options.map(t=>t.mode)).size,4)
})

test('sky horn preparation checks the capital requirement of the recipe building without changing the engine',()=>{
  const P={v11Orders:Object.freeze({build:(s,type,n)=>[type,n]}),economy:{recipes:{skyhorn:{need:'sanctum',level:4}}},
    buildingGate:(s,type,n)=>{assert.equal(type,'sanctum');return {capital:n-1}}}
  const Q=withPrerequisites(P)
  assert.deepEqual(Q.v11Orders.build(view,'capital',2),['capital',3])
  assert.deepEqual(Q.v11Orders.build(view,'forge',2),['forge',2])
  assert.deepEqual(P.v11Orders.build(view,'capital',2),['capital',2])
})
test('the audit distinguishes buying before the first shot, buying afterwards and actually using a horn',()=>{
  const t=[[1,3,{op:'craft',type:'skyhorn'}],[0,5,{kind:'attack'}],
    [0,5,{kind:'economy',op:'craft',type:'skyhorn'}],[0,5,{kind:'use',item:'skyhorn'}]]
  const x=spending(t,0,{own:[{offset:1}]})
  assert.equal(x.made,1)
  assert.equal(x.prepared,false)
  assert.equal(x.used,1)
  assert.equal(spending(t,0,{own:[{offset:4}]}).prepared,true)
  assert.equal(spending(t,0,{own:[]}).prepared,false)
})
