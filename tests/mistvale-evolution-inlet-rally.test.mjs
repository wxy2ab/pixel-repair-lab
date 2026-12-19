import assert from 'node:assert/strict'
import test from 'node:test'
import {formation,propose,execute,rally} from '../scripts/mistvale-evolution-inlet-rally-policy.mjs'

const at=(s,id)=>s.units.find(u=>u.id===id)
function board(){
  const make=(id,x,y,reach)=>({x,y,id,reach,side:0,type:'fighter',mp:2,hp:24})
  const target={...make(40,4,4,1),type:'leader',hp:15,side:1}
  const units=[{...make(10,0,0,1),type:'leader'},make(20,1,3,2),make(30,6,3,1),target]
  const s={side:0,units,fog:true,phase:'playing',round:6,commands:[{used:false,points:4}],config:{},
    get seed(){assert.fail('seed')},get rng(){assert.fail('rng')}}
  const distance=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y)
  const P={distance,commandTypes:{charge:{cost:3}},v4Visible:v=>v,explored:(s,p)=>!p.hidden,
    routes:()=>assert.fail('Unexpected fog projection in open-field test'),
    mapOf:()=>({w:8,h:6,tiles:Array(6).fill('........')}),sight:()=>true,
    recipients:(s,id)=>s.units.filter(u=>!u.side&&distance(u,at(s,id))<=1),
    moves(s,id){
      if(!at(s,id).mp||at(s,id).blocked)return []
      const x=id===20?3:4,y=3
      return [{x,y,z:0,cost:2,path:[{x,y,z:0}]}]
    },
    stats:u=>({reach:u.reach,hp:24,attacks:[{reach:u.reach}]}),
    forecast:(s,u)=>({damage:u.order==='charge'?8:5}),
    preview:(s,id,t)=>distance(at(s,id),at(s,t))<=at(s,id).reach?P.forecast(s,at(s,id)):null,
    exchangeOdds:(u,t,p)=>({kill:Number(t.hp<=p.damage),loss:0,dealt:p.damage,taken:0})}
  return {s,P,target}
}
test('two preparatory moves change the real command radius and open a joint attack',()=>{
  const {s,P,target}=board()
  const before=s.units.map(u=>[u.id,u.x,u.y,u.mp])
  assert.equal(formation(P,s,target,0),undefined)
  assert.equal(formation(P,s,target,1),undefined)
  const p=formation(P,s,target,2)
  assert.deepEqual(s.units.map(u=>[u.id,u.x,u.y,u.mp]),before)
  assert.deepEqual(p.actions.map(a=>a.kind),['move','move','order'])
  assert.equal(p.expected,16)
  assert.deepEqual(p.affected,[20,30])
  for(let i=0;i<2;i++){
    const a=execute(P,s,p,false)
    Object.assign(at(s,a.id),{x:a.x,y:a.y,mp:0})
  }
  const order=execute(P,s,p,false)
  for(const u of P.recipients(s,order.id))u.order='charge'
  assert.equal(execute(P,s,p,false).id,20)
  assert.equal(execute(P,s,p,true).id,30)
  target.hp=0
  assert.equal(execute(P,s,p,false),undefined)
})
test('no future recipient, blocked route or hidden target can justify a command',()=>{
  const {s,P,target}=board()
  const a={kind:'order',id:10,order:'charge'}
  const plan=propose(P,s,a,2)
  at(s,plan.actions[0].id).blocked=true
  assert.equal(execute(P,s,plan,false),undefined)
  plan.actions.splice(0,2)
  assert.equal(execute(P,s,plan,false),undefined)
  target.hidden=true
  assert.equal(propose(P,s,a,2),undefined)
  target.hidden=false
  s.commands[0].used=true
  assert.equal(propose(P,s,a,2),undefined)
})
test('preserves every normal command until the first eligible order',()=>{
  const {P,s}=board()
  s.fog=false
  const actions=[{kind:'economy'},{kind:'order',id:10,order:'charge'}],events=[],marks=[]
  const turn=rally(P,{notify:e=>events.push(e)},()=>({next:()=>actions.shift()}),e=>marks.push(e),'wing')(s)
  assert.equal(turn.next(s).kind,'economy')
  assert.equal(events.length,0)
  const first=turn.next(s)
  assert.equal(first.kind,'move')
  assert.deepEqual(events[0].action,first)
  assert.equal(marks[0].plan.actions.length,3)
})
