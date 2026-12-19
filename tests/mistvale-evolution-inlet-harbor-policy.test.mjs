import test from 'node:test'
import assert from 'node:assert/strict'
import {confirmed,eligible,escape,packageFor,route} from '../scripts/mistvale-evolution-inlet-harbor-policy.mjs'

test('Harbor only governs four-way unlimited leader games',()=>{
  const P={townLimits:v=>({actions:v.limit})}
  const game=(sides=4,victory='leaders',limit=0)=>eligible(P,{config:{sides,victory},limit})
  assert.equal(game(),true)
  assert.equal(game(3),false)
  assert.equal(game(4,'eliminate'),false)
  assert.equal(game(4,'leaders',3),false)
})
test('A surviving enemy or an unexplored disappearance never activates the continuation',()=>{
  const watch={id:1,side:2},s={fog:true,units:[{id:1,hp:1}]}
  const P={explored:()=>true}
  assert.equal(confirmed(P,s,watch),false)
  s.units=[]
  assert.equal(confirmed({explored:()=>false},s,watch),false)
  assert.equal(confirmed(P,s,null),false)
  assert.equal(confirmed(P,s,watch),true)
})
test('A repeat attack consumes a stocked horn before requesting any new payment',()=>{
  let purchases=0
  const P={usable:(_,u)=>u.acted,v11Orders:{item:(u,k)=>[u.id,k],craft:(_,k,n)=>{purchases++;return [k,n]}}}
  const s={bag:{skyhorn:1}},u={id:1,acted:false}
  assert.equal(packageFor(P,s,u,'skyhorn'),undefined)
  u.acted=true
  assert.deepEqual(packageFor(P,s,u,'skyhorn',90),[1,'skyhorn'])
  assert.equal(purchases,0)
  s.bag.skyhorn=0
  assert.deepEqual(packageFor(P,s,u,'skyhorn',90),['skyhorn',90])
  assert.equal(purchases,1)
})
test('Target ranking follows the visible board and never relaunches against a fallen side',()=>{
  const u={type:'archer',hp:30,x:1,mp:4},r={reach:3,mp:5,attacks:[{damage:10,strikes:3}]}
  const c={line:[u],range:new Map([[u,r]]),ranked:[{side:1,lord:{x:4,hp:55}},{side:2,lord:{x:23,hp:55}}]}
  const P={distance:(x,y)=>Math.abs(x.x-y.x),stats:()=>({hp:55})}
  assert.equal(route(P,c,new Set()).side,1)
  assert.equal(route(P,c,new Set([1])).need,3)
  c.ranked[0].lord.x=29
  assert.equal(route(P,c,new Set()).side,2)
  u.acted=true
  assert.equal(route(P,c,new Set()),undefined)
})
test('A path through an unknown cell is unavailable even if its endpoint was explored',()=>{
  const c={s:{fog:true},chief:{x:2,id:1},foes:[]}
  const P={distance:(p,q)=>Math.abs(p.x-q.x),evasion:()=>0,explored:(_,p)=>p.x!==9,
    moves:()=>[{x:12,path:[{x:9},{x:12}]},{x:6,path:[{x:6}]}],v11Orders:{move:(u,p)=>p.x}}
  assert.equal(escape(P,{},c,{x:0}),6)
})
