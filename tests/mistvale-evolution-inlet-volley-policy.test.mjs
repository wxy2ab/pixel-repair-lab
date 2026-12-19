import assert from 'node:assert/strict'
import test from 'node:test'
import {M} from '../scripts/mistvale-free-for-all.mjs'
import {distribution} from '../scripts/mistvale-evolution-detach-chance.mjs'
import {arms,controller,estimate,follow,plan,residual,volley} from '../scripts/mistvale-evolution-inlet-volley-policy.mjs'

const strike=(damage,chance=100,strikes=1)=>({damage,chance,strikes})
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' vs '+b)
function board(preview){
  const unit=(id,side,type='archer')=>({id,side,type,hp:20,x:id,y:0})
  const s={round:17,units:[unit(0,0,'leader'),unit(1,0),unit(2,0),unit(3,1),unit(4,1)],fog:true}
  const P={v4Visible:s=>s,townLimits:()=>({actions:1}),mapOf:()=>({w:7,h:1,tiles:['.......']}),
    explored:(s,u)=>u.x!==6,distance:(a,b)=>Math.abs(a.x-b.x),
    stats:()=>({mp:2,reach:2,attacks:[{reach:2}]}),exchangeOdds:M.exchangeOdds,preview}
  return {s,P}
}
function opener(P,s,id,t=3){
  const u=s.units[id],target=s.units[t],odds=P.preview(s,id,t)
  return {u,t:target,odds,f:P.exchangeOdds(u,target,odds),priority:{bonus:25},value:12}
}

test('the first result distribution includes first strike, prior miss and early death',()=>{
  const {s,P}=board(()=>({attacker:strike(10,50,2),first:true,defender:strike(20,50)}))
  const h=opener(P,s,1),left=residual(P,h)
  // Half die before firing, otherwise both attacks are rolled.
  const p=hp=>left.find(t=>t[0]===hp)?.[1]??0
  near(p(20),.5+.5*.5*.3)
  near(p(0),.5*.5*.5)
  near(left.reduce((n,[hp,p])=>n+p*(20-hp),0),h.f.dealt)
  near(p(0),h.f.kill)
})
test('sparse thresholds match the full HP sweep with critical and precision hits',()=>{
  for(const first of [true,false])for(const hp of [1,5,10,24,65,140]){
    const {s,P}=board(()=>({
      attacker:{...strike(7,72,4),crit:12,critDamage:15,precision:7,precisionDamage:9},
      defender:{...strike(8,68,3),crit:20,critDamage:12},first}))
    s.units[3].hp=hp
    const h=opener(P,s,1)
    const expected=distribution(P,h.u,h.t,h.odds).map(([d,p])=>[hp-d,p])
    const observed=residual(P,h)
    for(const [health,probability] of expected)near(observed.find(([v])=>v===health)?.[1]??0,probability)
    near(observed.reduce((n,[,p])=>n+p,0),1)
  }
})
test('the partner does not spend an action or absorb retaliation on a dead target',()=>{
  const {s,P}=board((s,id)=>id===1?{attacker:strike(20,60)}:
    {attacker:strike(20),defender:strike(6),first:true})
  const a=opener(P,s,1),b=opener(P,s,2)
  const q=estimate(P,s,a,b,null,'relay')
  near(q.follow,.4)
  near(q.taken,.4*6)
  near(q.kill,1)
  near(q.damage,20)
  near(estimate(P,s,b,a,null,'relay').taken,6)
  assert.equal(plan(P,s,'relay').action.id,1)
})
test('a surviving rival gets a fresh preview at its actual HP band',()=>{
  const {P,s}=board((s,id)=>({attacker:strike(id===1?15:s.units[3].hp<=5?5:1)}))
  const before=structuredClone(s)
  const a=opener(P,s,1),b=opener(P,s,2)
  near(estimate(P,s,a,b,null,'relay').kill,1)
  near(estimate(P,s,b,a,null,'relay').kill,0)
  assert.deepEqual(s,before)
})
test('screen can switch targets while relay preserves the normal continuation',()=>{
  const {P,s}=board(()=>({attacker:strike(20)}))
  const a=plan(P,s,'relay'),b=plan(P,s,'screen')
  assert.equal(a.action.id,1)
  assert.equal(b.action.id,1)
  near(a.switching,0)
  near(b.switching,1)
  const next=structuredClone(s)
  next.units[1].acted=true
  next.units[3].hp=0
  assert.equal(follow(P,next,a,'relay'),undefined)
  assert.deepEqual(follow(P,next,b,'screen'),{kind:'attack',id:2,target:4,attack:0})
  next.units[2].acted=true
  assert.equal(follow(P,next,b,'screen'),undefined)
})
test('the partner may answer a more urgent rival after a miss',()=>{
  const {P,s}=board((s,id,t)=>({attacker:strike(t===4?20:8)}))
  const opening={partner:2,target:3}
  assert.equal(follow(P,s,opening,'relay').target,3)
  assert.equal(follow(P,s,opening,'screen').target,4)
})
test('no hidden alternative, duplicate partner, or unsupported plume path is assumed',()=>{
  const {P,s}=board(()=>({attacker:strike(20)}))
  s.units[4].x=6
  assert.deepEqual(plan(P,s,'screen'),plan(P,{...s,units:s.units.slice(0,4)},'screen'))
  s.units[3].gear='phoenix'
  assert.equal(plan(P,s,'screen'),undefined)
  delete s.units[3].gear
  s.units[2].acted=true
  assert.equal(plan(P,s,'screen'),undefined)
})
test('the driver consults the next view and hands off once after at most two shots',()=>{
  assert.deepEqual(arms,['relay','screen'])
  assert.throws(()=>controller('other'))
  const {P,s}=board(()=>({attacker:strike(20)}))
  const logs=[],orders=[]
  let fallback=0
  const base=()=>{fallback++;return {next:()=>({kind:'end'})}}
  const play=volley(P,{notify:e=>orders.push(e)},base,e=>logs.push(e),'screen')
  const t=play(s)
  assert.equal(t.next(s).target,3)
  const next=structuredClone(s)
  next.units[3].hp=0
  next.units[1].acted=true
  assert.equal(t.next(next).target,4)
  assert.equal(t.next(next).kind,'end')
  assert.equal(t.next(next).kind,'end')
  assert.equal(fallback,1)
  assert.deepEqual(orders.map(e=>e.why),['opening','redirect'])
  assert.deepEqual(logs.map(e=>e.action),orders.map(e=>e.action))
  assert.equal(play({...s,round:13}).next().kind,'end')
})
