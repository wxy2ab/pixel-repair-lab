import test from 'node:test'
import assert from 'node:assert/strict'
import {exchange,squad,forecast} from '../scripts/mistvale-evolution-inlet-crossfire-policy.mjs'

const M={stats:u=>({hp:u.max??u.hp,mp:2,reach:2,attacks:[{reach:2}]})}
const weapon=(damage,chance=100,strikes=1)=>({damage,chance,strikes})
const near=(p,q)=>assert.ok(Math.abs(p-q)<1e-10,p+' vs '+q)
const total=(z,condition)=>z.reduce((n,t)=>n+(condition(t)?t.p:0),0)
test('counterstrike, lethal interruption and Phoenix gear preserve joint outcomes',()=>{
  const opening={attacker:weapon(9),defender:weapon(7,50),first:true}
  const t=exchange(M,{hp:6},{hp:9},opening)
  assert.deepEqual(t,[{x:0,y:9,p:.5},{x:6,y:0,p:.5}])
  const p=exchange(M,{hp:6,max:21,gear:'phoenix'},{hp:9},opening)
  assert.deepEqual(p,[{x:-11,y:9,p:.5},{x:6,y:0,p:.5}])
  assert.deepEqual(exchange(M,{hp:6},{hp:9},{...opening,first:false}),[{x:6,y:0,p:1}])
})
test('miss bonus, crit and precision all conserve probability',()=>{
  const t=exchange(M,{hp:5},{hp:8},{attacker:{...weapon(1,50,2),
    crit:10,critDamage:9,precision:30,precisionDamage:2}})
  near(total(t,()=>true),1)
  near(total(t,e=>e.y===8),.5*.3)
  near(total(t,e=>e.y===0),.05+.5*.07+.45*.05)
  near(total(t,e=>e.y===4),.15*.15)
})
test('three distinct shooters and cells, alternate weapon and occupied choke',()=>{
  const edges=[[1,0,10],[1,0,11],[1,1,9],[2,0,20],[3,2,3],[4,3,4]]
    .map(([id,cell,value])=>({id,cell,value,side:1}))
  assert.deepEqual(squad(edges).map(t=>[t.id,t.cell]),[[2,0],[1,1],[4,3]])
  assert.throws(()=>squad([{value:NaN}]))
})
function fixture(){
  const s={config:{sides:2},phase:'playing',side:0,round:3,seat:0,units:[
    {id:1,side:0,x:0,y:0,hp:12,mp:1},{id:2,side:1,x:1,y:0,hp:8},
    {id:3,side:1,x:4,y:0,hp:9,acted:true,mp:0},{id:4,side:1,x:3,y:0,hp:9,acted:true,mp:0}]}
  for(const key of ['rng','seed'])Object.defineProperty(s,key,{get(){throw Error('private field')}})
  const engine={...M,skillTurn(){},mapOf:()=>({tiles:['.....'],w:5,h:1}),
    distance:(a,b)=>Math.abs(a.x-b.x),sight:()=>true,
    preview:()=>({attacker:weapon(1),defender:weapon(3)}),
    moves(board,id){
      assert.notEqual(board.config,s.config)
      const u=board.units.find(t=>t.id===id)
      assert.ok(!u.acted&&u.mp===2)
      return id===2?[]:[{x:2,y:0,cost:u.x-2,path:[{x:2,y:0}]}]
    },
    forecast:()=>({attacker:weapon(5)}),exchangeOdds:()=>({loss:0,kill:0,dealt:5})}
  return {s,engine,shot:{id:1,target:2,attack:0}}
}
test('post-counter HP, movement and collision change the damage distribution',()=>{
  const {s,engine,shot}=fixture(),old=JSON.stringify(s)
  const t=forecast(engine,s,shot)
  assert.equal(t.scenarios[0].reachable,3)
  assert.equal(t.scenarios[0].picks.length,2)
  assert.deepEqual(t.path.map(x=>x.meanHP),[9,4,0,0])
  assert.deepEqual(t.path.map(x=>x.lethal),[0,0,1,1])
  assert.equal(JSON.stringify(s),old)
})
test('a killed enemy cannot retaliate and an unexplored landing is excluded',()=>{
  const {s,engine,shot}=fixture()
  s.fog={}
  engine.explored=(_,p)=>p.x!==2
  engine.preview=()=>({attacker:weapon(9)})
  const t=forecast(engine,s,shot)
  assert.deepEqual(t.scenarios,[{killed:true,reachable:0,picks:[]}])
  assert.deepEqual(t.path.map(x=>x.meanHP),[12,12,12,12])
})
