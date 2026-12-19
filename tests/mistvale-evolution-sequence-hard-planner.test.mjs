import {test} from 'node:test'
import assert from 'node:assert/strict'
import {bound} from '../scripts/mistvale-evolution-sequence-hard-menu.mjs'
import {alternative} from '../scripts/mistvale-evolution-sequence-hard-policy.mjs'
import {orders,relation} from '../scripts/mistvale-evolution-sequence-hard-review.mjs'

function scene(){
  const cells=[{x:4},{x:7},{x:9},{x:12},{x:12,z:1}]
  const body=(id,x,side=0)=>({id,x,side,hp:10,mp:8})
  const v={config:{},fog:true,units:[{...body(1,0),type:'leader'},body(2,3),body(3,10,1),body(4,13,2)]}
  const M={moves:()=>cells,v4Visible:t=>t,distance:(u,t)=>Math.abs(u.x-t.x),
    stats:()=>({reach:1}),formation:()=> 'archer',explored:(v,u)=>u.id!==4}
  return {cells,v,M,c:{actors:new Set(),removed:0}}
}
test('restrict only the live menu, preserve immediate attacks and do not rely on hidden foes',()=>{
  const {M,v,c,cells}=scene(),moves=M.moves
  bound(M,v,{radius:5},c,()=>{
    assert.deepEqual(M.moves(v,2),[cells[0],cells[2],cells[4]])
    assert.equal(M.moves(v,1),cells)
    assert.equal(M.moves({...v,side:1},2),cells)
    assert.equal(M.moves({...v,config:{}},2),cells)
  })
  assert.equal(M.moves,moves)
  assert.equal(c.removed,2)
  assert.deepEqual([...c.actors],[2])
})
test('restore global moves function even on a thrown plan, grant a returning route',()=>{
  const {M,v,c,cells}=scene(),moves=M.moves
  v.units[1].x=8
  assert.throws(()=>bound(M,v,{radius:5},c,()=>{
    assert.ok(M.moves(v,2).includes(cells[1]))
    throw Error('stop')
  }),/stop/)
  assert.equal(M.moves,moves)
})
test('substitution cannot cancel a purchase or an attack',()=>{
  for(const kind of ['recruit','order','economy','hireHero','attack','end'])
    assert.equal(alternative(null,null,{kind}),undefined)
})
test('same totals need not imply same sequence or same parameters',()=>{
  const a=[0,4,{kind:'recruit',type:'siren',x:0}],b=[0,4,{kind:'hireHero'}]
  const order=tr=>orders(tr,0,4,3)
  const old=order([a,b,[1,4,{kind:'recruit'}],[0,7,{kind:'economy'}]])
  assert.equal(relation(old,order([b,a])).equalCounts,true)
  assert.equal(relation(old,order([b,a])).equalKinds,false)
  const alt=relation(old,order([[0,4,{...a[2],x:3}],b]))
  assert.equal(alt.equalKinds,true)
  assert.equal(alt.equalActions,false)
  assert.equal(relation(old,order([a,b])).equalActions,true)
})
