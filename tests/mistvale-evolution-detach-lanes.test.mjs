import test from 'node:test'
import assert from 'node:assert/strict'
import {assign,rankOpeners,publicField} from '../scripts/mistvale-evolution-detach-lanes.mjs'
import {commit} from '../scripts/mistvale-evolution-detach-policy.mjs'
import {detachment} from '../scripts/mistvale-evolution-detach-split.mjs'

const edge=(id,cell,value,move=true)=>({id,cell,value,dealt:value,p:{hold:!move}})
const sum=xs=>xs.reduce((n,t)=>n+t.value,0)
test('a flexible fighter leaves the only lane for the next attacker',()=>{
  const xs=assign([edge(1,'a',20),edge(1,'b',19),edge(2,'a',10),edge(2,'a',8),edge(3,'a',-1)])
  assert.equal(sum(xs),29)
  assert.equal(xs.find(t=>t.id===1).cell,'b')
  assert.deepEqual(assign([]),[])
})
test('matching agrees with exhaustive allocations including waits, blocked and repeated slots',()=>{
  let seed=128043
  const draw=n=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)%n
  for(let n=0;n<160;n++){
    const xs=Array.from({length:15},()=>edge(draw(5),draw(6),draw(19)-6))
    function best(i,used){
      if(i===5)return 0
      const choices=xs.filter(t=>t.id===i&&!(used&(1<<t.cell)))
      return Math.max(best(i+1,used),...choices.map(t=>t.value+best(i+1,used|1<<t.cell)))
    }
    const got=assign(xs)
    assert.equal(sum(got),best(0,0))
    assert.equal(new Set(got.map(t=>t.cell)).size,got.length)
    assert.equal(new Set(got.map(t=>t.id)).size,got.length)
  }
})
test('reopening a path after a real move can add a shooter absent from the first graph',()=>{
  const x=edge(1,'a',10),y=edge(1,'b',10)
  const a=rankOpeners([x,y],first=>first===y?[edge(2,'a',7)]:[])
  assert.equal(a.staticSlots,1)
  assert.equal(a.slots,2)
  assert.equal(a.first,y)
  assert.equal(commit(a,17),true)
  assert.equal(commit(a,30),false)
})
test('hidden terrain never participates in the public ray or a water endpoint forecast',()=>{
  const row=new Proxy(['w','.','.'],{get(a,k){assert.notEqual(k,'1');return a[k]}})
  const M={mapOf:()=>({w:3,h:1,tiles:[row]}),explored:(s,p)=>p.x!==1,neighbors:()=>[{x:1,y:0}]}
  const field=publicField(M,{fog:true})
  assert.equal(field.tiles[0],'wm.')
  assert.equal(field.safe({x:0,y:0}),false)
  assert.equal(field.safe({x:2,y:0}),true)
})
test('local contact cannot commandeer the main group, leader or healer',()=>{
  const team={roles:['screen','lord','medic','striker','archer'].map((role,id)=>({u:{id},role})),
    foes:[{u:{side:1}},{u:{side:2}}]}
  const part=detachment(team,[0,3],2)
  assert.deepEqual(part.roles.map(t=>t.u.id),[4])
  assert.deepEqual(part.foes.map(t=>t.u.side),[2])
})
