import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {market,advance} from '../scripts/mistvale-evolution-sally-policy.mjs'
import {offer} from '../scripts/mistvale-evolution-sally-strike.mjs'
import {approach,modes} from '../scripts/mistvale-evolution-sally-chance.mjs'
import {modes as gated} from '../scripts/mistvale-evolution-sally-confirmed.mjs'

const recipes={
  skyhorn:{need:'sanctum',level:4,cost:{gold:21,metal:4,crystal:6}},
  elixir:{need:'sanctum',level:1,cost:{gem:1,crystal:2}},
  hawkbrew:{need:'sanctum',level:1,cost:{gem:1,wood:1,crystal:1}},
  prism:{need:'forge',cost:{metal:3,crystal:1}}
}
const M={
  distance:(u,v)=>Math.abs(u.x-v.x),sight:()=>true,canStand:()=>true,
  economy:{recipes,courses:{},has:(s,side,k,b,l=1)=>s.level>=l,prices:()=>({buy:3,sell:2})},
  ecoStock:s=>s.stock,
  stats:()=>({hp:60,mp:3,reach:2,attacks:[{damage:25,strikes:1,reach:2,chance:100}]}),
  forecast:(_,a,b,w)=>({attacker:w}),
  expected:w=>w.damage,
  exchangeOdds:(_,b,{attacker:w})=>({loss:0,kill:+(b.hp<=w.damage),taken:0,dealt:Math.min(w.damage,b.hp)}),
  routes(s,u,goals,avoid,allowed){
    const moves=new Map()
    for(let cost=1;cost<=u.mp;cost++){
      const p={x:u.x+cost,y:0,z:0,cost}
      if(!allowed(p))break
      moves.set(p.x,p)
    }
    return moves
  }
}
function board(){
  const a={type:'bow',side:0,id:3,x:0,y:0,mp:3,acted:false,hp:45,
    training:{skill:'flurry',discipline:'aimcraft',temper:'temper'},gear:'prism',tonic:{item:'hawkbrew'}}
  const b={type:'leader',side:1,id:9,x:2,y:0,hp:45}
  const s={units:[a,b],gold:[200,0],stock:{},level:4,bag:{},round:7}
  for(const k of ['rng','seed'])Object.defineProperty(s,k,{get(){throw Error('Private '+k)}})
  return {a,b,s,t:{lord:b,goal:b,side:1},field:{tiles:['...........'],safe:p=>p.x>=0&&p.x<=10}}
}
test('aggregate demand subtracts bag once and cannot resell reserved ingredients',()=>{
  const {s}=board()
  s.stock={metal:4,gem:1,crystal:7,stone:3}
  s.gold[0]=17;s.bag.elixir=1
  const bill={elixir:2,skyhorn:1}
  assert.equal(market(M,s,bill),null)
  s.gold[0]++
  const q=market(M,s,bill)
  assert.equal(q.margin,0)
  assert.deepEqual(q.demand,{gem:1,crystal:8,gold:21,metal:4})
  assert.deepEqual(q.trade,{kind:'economy',op:'sell',type:'stone',amount:3})
  s.level=3
  assert.equal(market(M,s,bill),null)
  s.bag.skyhorn=1
  assert.equal(market(M,s,bill).margin,42)
})
test('planned two shots need a horn, which is skipped for a lethal first shot',()=>{
  const {s,a,b,field}=board(),before=JSON.stringify(s)
  const plan=offer(M,s,a,b,field)
  assert.deepEqual([plan.kill,plan.horns],[1,1])
  assert.equal(JSON.stringify(s),before)
  b.hp=24
  assert.equal(offer(M,s,a,b,field).horns,0)
  b.hp=45;s.level=3
  assert.equal(offer(M,s,a,b,field).kill,0)
  s.bag.skyhorn=1
  assert.equal(offer(M,s,a,b,field).kill,1)
})
test('a firing hex must be known, clear and within weapon reach',()=>{
  const {a,b,s,field}=board()
  assert.equal(offer({...M,sight:()=>false},s,a,b,field),undefined)
  assert.equal(offer(M,s,a,b,{...field,safe:p=>p.x<2}),undefined)
  b.x=3
  assert.equal(offer(M,s,a,b,field),undefined)
})
test('route legs account for movement cost, unknown cells and hostile village stops',()=>{
  const {s,a,b,t,field}=board()
  b.x=8
  const x=advance(M,s,a,t,field,1)
  assert.equal(x.shots[0].doses,1)
  assert.equal(x.shots[0].move.x,3)
  const blocked=advance(M,s,a,t,{...field,tiles:['...v.......']},1)
  assert.equal(blocked.shots.length,0)
  assert.equal(advance(M,s,a,t,{...field,safe:p=>p.x<=3},3).shots.length,0)
})
test('an unseen heading cannot trigger combat or access unobserved HP',()=>{
  const {s,a,field}=board(),goal={x:8,y:0,get hp(){throw Error('Hidden HP')}}
  s.units=[a]
  const P={...M,forecast:()=>{throw Error('Blind forecast')}}
  const step=approach(P,s,a,{goal},field,modes.raider,0,false)
  assert.deepEqual([step.move.x,step.blind,step.attack],[3,true,undefined])
  assert.equal(approach(P,s,a,{goal},field,gated.confirmed,0,false),undefined)
  s.level=3
  assert.equal(approach(P,s,a,{goal},field,modes.raider,0,false),undefined)
})
test('the visible-only controller changes one setting and preserves a visible strike',()=>{
  const {s,a,t,field}=board()
  assert.deepEqual(gated.confirmed,{...modes.raider,blind:0})
  assert.deepEqual(approach(M,s,a,t,field,gated.confirmed,0,false),
    approach(M,s,a,t,field,modes.raider,0,false))
})
test('an affordable repeat shot has priority over another refill and is rescored on remaining health',()=>{
  const {s,a,b,t,field}=board()
  const p=approach(M,s,a,t,field,modes.reserve,0,false)
  assert.equal(p.attack,0)
  assert.equal(p.horns,1)
  a.acted=true;a.mp=0;b.hp=20
  assert.equal(approach(M,s,a,t,field,modes.reserve,0,true).buy,'skyhorn')
  b.hp=58
  assert.equal(approach(M,s,a,t,field,modes.reserve,0,true),undefined)
})
test('candidate sources do not read random streams, use Node or access a trial bank',()=>{
  for(const key of ['policy','strike','chance']){
    const source=readFileSync(new URL('../scripts/mistvale-evolution-sally-'+key+'.mjs',import.meta.url),'utf8')
    assert.doesNotMatch(source,/node:|\.rng\b|\.seed\b|\.combat\b|\.seat\b|Math\.random|process\.|\.trace\b|\.outAt\b/)
  }
})
