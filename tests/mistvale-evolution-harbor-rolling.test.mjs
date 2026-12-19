import test from 'node:test'
import assert from 'node:assert/strict'
import {choose,training} from '../scripts/mistvale-evolution-harbor-rolling.mjs'
import {duty,restrict} from '../scripts/mistvale-evolution-harbor-retain.mjs'

const point={index:58,players:3,fog:true,won:false,arm:'watch',family:'opportunity',
  signal:'noShot',alternatives:['march','widen','salvo']}
const prior=y=>({x:{...point,index:57},y})
test('Matched second choices credit only discordant improvements after the first failed',()=>{
  const tied=[prior([0,0,0]),prior([1,1,1])]
  assert.deepEqual(choose(tied,point).support,[0,0,0])
  assert.equal(choose(tied,point).arm,'march')
  assert.equal(choose([...tied,prior([0,1,0])],point).arm,'widen')
  assert.equal(choose([prior([0,0,1])],point).arm,'salvo')
  assert.throws(()=>choose([{x:point,y:[1,0,1]}],point))
  assert.deepEqual(training([{hit:true}]),[])
})
test('A successful branch in a different strategy cannot change this within-family second choice',()=>{
  const v=prior([0,0,1])
  v.x.family='saving'
  assert.equal(choose([v],point).arm,'march')
})
test('Keeping a front unit and healer releases other attackers without concealing wind stock or orders',()=>{
  const M={distance:(a,b)=>Math.abs(a.x-b.x),formation:t=>t.role,stats:t=>t}
  const friends=[{id:1,x:1,role:'armor',hp:20},{id:2,x:1,role:'line',hp:22},
    {id:3,x:1,heal:4,hp:10},{id:4,x:3,heal:5,hp:90}]
  const b={friends,lord:{id:5,x:0}}
  assert.deepEqual(duty(M,b,false),[2])
  const pair=duty(M,b,true)
  assert.deepEqual(pair,[2,3])
  const v={units:[b.lord,...friends].map(t=>({...t,mp:5,acted:false})),bag:{tailwind:2},commands:[{used:false}]}
  const view=restrict(v,pair)
  assert.deepEqual(view.units.map(t=>t.mp),[5,5,0,0,5])
  assert.ok(v.units.every(t=>t.mp===5&&!t.acted))
  assert.equal(view.bag,v.bag)
  assert.equal(view.commands,v.commands)
  assert.equal(restrict(v,[]),v)
})
