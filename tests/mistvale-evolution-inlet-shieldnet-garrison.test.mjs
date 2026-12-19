import test from 'node:test'
import assert from 'node:assert/strict'
import {screenChoice} from '../scripts/mistvale-evolution-inlet-shieldnet-garrison-policy.mjs'

function fixture(){
  const P={
    distance:(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y),mapOf:()=>({w:8,h:8,tiles:[]}),
    formation:u=>u.type==='soldier'?'line':'bow',
    recruitTypes:()=>['bow','soldier'],twilightUnit:(s,u)=>u,stats:()=>({cost:12,hp:30}),
    recruitCells:()=>[{x:4,y:5,z:0},{x:5,y:4,z:0}],canScreen:(t,l,g)=>t.x===g.x,
    v11Orders:{funds:s=>s.cash,pay:(s,a,c,k)=>s.cash-c.gold>=k?a:null}
  }
  return {P,b:{lord:{x:4,y:4},s:{cash:82},friends:[]},sites:[{x:4,y:5,id:10,type:'close',value:35}]}
}
test('Occupy a reachable assault position with a true frontline recruit without breaching the reserve',()=>{
  const {P,b,sites}=fixture()
  const q=screenChoice(P,{},b,sites,new Set(),1,70)
  assert.deepEqual(q.action,{kind:'recruit',type:'soldier',x:4,y:5,z:0})
  assert.equal(q.after.peak,0)
  b.s.cash--
  assert.equal(screenChoice(P,{},b,sites,new Set(),1,70),undefined)
})
test('Stop recruiting when allowance is exhausted or no additional risk is removed',()=>{
  const {P,b,sites}=fixture()
  assert.equal(screenChoice(P,{},b,sites,new Set(),0,70),undefined)
  assert.equal(screenChoice(P,{},b,[],new Set(),1,70),undefined)
})
