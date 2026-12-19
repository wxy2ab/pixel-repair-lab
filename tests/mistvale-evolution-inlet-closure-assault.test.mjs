import assert from 'node:assert/strict'
import test from 'node:test'
import {assault} from '../scripts/mistvale-evolution-inlet-closure-assault.mjs'

const fighter=(id,x,y,reach=1,extra={})=>({id,x,y,z:0,hp:30,mp:0,side:0,type:'soldier',reach,...extra})
const distance=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y)
const step=(x,y)=>({x,y,z:0,cost:1,path:[{x,y,z:0}]})
const pair=()=>[fighter(2,2,2,2),fighter(3,3,2)]
const pick=(s,id)=>s.units.find(u=>u.id===id)
function setup(method,team=pair(),hp=12){
  const chief=fighter(1,0,0,1,{type:'leader'}),target=fighter(9,4,2,1,{type:'leader',hp,side:1})
  const s={round:9,phase:'playing',side:0,config:{},fog:true,commands:[{points:0,used:false}],bag:{},
    units:[chief,...team,target],get rng(){assert.fail('Private roll')},get seed(){assert.fail('Private seed')}}
  const menu=new Map(),events=[],fallback=[]
  const P={distance,v4Visible:v=>v,explored:(_,p)=>!p.hidden,
    sight:(s,a,t)=>!t.obstructed,mapOf:()=>({w:8,h:6,tiles:Array(6).fill('........')}),
    formation:u=>u.role??'ranged',canScreen:()=>true,routes:()=>assert.fail('Unexpected speculative route'),
    moves:(s,id)=>menu.get(id)??[],
    v11Orders:{move:(u,p)=>({kind:'move',id:u.id,x:p.x,y:p.y,z:0}),item:(u,item,kind)=>({kind,item,id:u.id})},
    stats:u=>({hp:30,reach:u.reach,attacks:[{reach:u.reach}]}),
    forecast(s,u,t){
      assert.ok(!t.hidden&&distance(u,t)<=u.reach)
      const damage=6+2*Number(u.gear==='prism')+2*Number(u.order==='charge')+Number(!!u.tonic)
      return {attacker:{damage,chance:100,strikes:1}}
    },
    preview(s,id,target){
      const u=pick(s,id),t=pick(s,target)
      return !u.acted&&!u.blocked&&!t.obstructed&&distance(u,t)<=u.reach?P.forecast(s,u,t):null
    },
    exchangeOdds(u,t,f){
      const amount=f.attacker.damage
      return {kill:Number(amount>=t.hp),loss:u.loss??0,taken:0,dealt:Math.min(amount,t.hp)}
    },
    usable:(s,u,k)=>!!s.bag[k]&&(k==='skyhorn'?u.acted:k==='prism'?u.gear!==k:!u.tonic),
    commandTypes:{charge:{cost:3}},
    recipients:(s,id)=>s.units.filter(v=>!v.side&&distance(v,pick(s,id))<=1)
  }
  const base=v=>{fallback.push(v);return {next:()=>({kind:'base'})}}
  const driver=assault(P,{notify:e=>events.push(e)},base,method)(s)
  function next(v=s){
    const count=events.length,a=driver.next(v)
    if(a.kind==='base')assert.equal(events.length,count)
    else{
      assert.equal(events.length,count+1)
      assert.deepEqual(events.at(-1),{stage:'assault',why:method,action:a,round:v.round})
    }
    return a
  }
  return {P,s,target,events,next,menu,fallback}
}

test('different openers and fresh target HP after a hit, miss or disappearance',()=>{
  for(const [method,order] of [['volley',[2,3]],['rush',[3,2]]]){
    const {next,target,s,events}=setup(method)
    assert.deepEqual(next(),{kind:'attack',target:9,attack:0,id:order[0]})
    pick(s,order[0]).acted=true
    target.hp=6
    assert.deepEqual(next(),{kind:'attack',target:9,attack:0,id:order[1]})
    target.hp=0
    assert.equal(next().kind,'base')
    assert.equal(events.length,2)
    const other=setup(method)
    const a=other.next()
    pick(other.s,a.id).acted=true
    // The expected opening deal missed, so no viable finish remains.
    assert.equal(other.next().kind,'base')
  }
})
test('no double allocation of a single landing and no stale route when a new view arrives',()=>{
  const team=[fighter(2,2,2,1,{mp:1}),fighter(3,3,1,1,{mp:1})]
  const a=setup('rush',team)
  for(const id of [2,3])a.menu.set(id,[step(3,2)])
  assert.equal(a.next().kind,'base')
  assert.deepEqual(a.events,[])
  const b=setup('rush',team)
  b.menu.set(2,[step(3,2)])
  b.menu.set(3,[step(3,2),step(4,1)])
  const move=b.next()
  assert.equal(move.kind,'move')
  assert.deepEqual([move.x,move.y],move.id===2?[3,2]:[4,1])
  // Cover the ray in the new frame. The previous proposed attack is void.
  const frame=Object.create(b.s,{units:{value:b.s.units.map(u=>u.id===9?{...u,obstructed:true}:u)}})
  assert.equal(b.next(frame).kind,'base')
  assert.equal(b.fallback[0],frame)
})
test('move before charge to actually reach both units and then check the real preview',()=>{
  for(const method of ['volley','rush']){
    const {P,s,next,menu}=setup(method,[fighter(2,1,2,2,{mp:1}),fighter(3,3,2)],16)
    s.commands[0].points=3
    menu.set(2,[step(2,2)])
    assert.deepEqual(next(),{kind:'move',id:2,x:2,y:2,z:0})
    Object.assign(pick(s,2),{x:2,mp:0})
    const order=next()
    assert.equal(order.order,'charge')
    assert.deepEqual(P.recipients(s,order.id).map(u=>u.id),[2,3])
    for(const u of P.recipients(s,order.id))u.order='charge'
    s.commands[0].used=true
    assert.equal(next().kind,'attack')
  }
})
test('support centre covers both shooters and charge + held gear is needed for a lethal pair',()=>{
  const team=[fighter(2,2,1,3),fighter(3,2,3,3),fighter(4,2,2,1,{acted:true})]
  const {s,P,next}=setup('volley',team,18)
  s.commands[0].points=3
  s.bag.prism=1
  assert.deepEqual(next(),{kind:'order',id:4,order:'charge'})
  for(const u of P.recipients(s,4))u.order='charge'
  s.commands[0].used=true
  const kit=next()
  assert.equal(kit.kind,'equip')
  assert.equal(kit.item,'prism')
  pick(s,kit.id).gear='prism'
  delete s.bag.prism
  assert.equal(next().kind,'attack')
})
test('rush spends a real horn only after the first attack left the target alive',()=>{
  const {s,target,next}=setup('rush',[fighter(2,2,2,2)],12)
  s.bag.skyhorn=1
  assert.equal(next().kind,'attack')
  const u=pick(s,2)
  u.acted=true
  target.hp=6
  assert.deepEqual(next(),{kind:'use',item:'skyhorn',id:2})
  u.acted=false
  delete s.bag.skyhorn
  assert.equal(next().kind,'attack')
  target.hp=0
  assert.equal(next().kind,'base')
})
test('no notification, item use or repeated fallback for an invalid or unaffordable attempt',()=>{
  assert.throws(()=>assault({},null,null,'unknown'))
  for(const patch of [{hidden:true},{obstructed:true},{hp:120},{guard:true},{type:'archer'}]){
    const {target,next,s,events,fallback}=setup('rush')
    Object.assign(target,patch)
    s.bag.prism=1
    assert.equal(next().kind,'base')
    assert.equal(next().kind,'base')
    assert.deepEqual([events.length,fallback.length,s.bag.prism],[0,1,1])
  }
  const denied=setup('volley')
  pick(denied.s,2).blocked=true
  assert.equal(denied.next().kind,'base')
  const risky=setup('volley')
  pick(risky.s,2).loss=.5
  assert.equal(risky.next().kind,'base')
})
