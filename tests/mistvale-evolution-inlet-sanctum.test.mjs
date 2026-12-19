import assert from 'node:assert/strict'
import test from 'node:test'
import {refillIssue,honest} from '../scripts/mistvale-evolution-inlet-sanctum-refill.mjs'
import {danger} from '../scripts/mistvale-evolution-inlet-sanctum-policy.mjs'
const m={
  stats:()=>({mp:8}),
  usable(v,u,item){
    const targets=item==='tailwind'?v.units:[u]
    return v.bag[item]>0&&targets.some(t=>!t.side&&!t.acted&&t.mp<8)
  }
}
function position(mp=8){
  return {round:9,units:[{id:24,mp,side:0,acted:false}],bag:{elixir:1,tailwind:1}}
}
const a={kind:'use',item:'elixir',id:24}
test('The reservation does not create a legal movement refill',()=>{
  const v=position(),copy=structuredClone(v)
  assert.deepEqual(refillIssue(m,v,a),{round:9,id:24,item:'elixir',mp:8,cap:8,acted:false,stock:1,projected:true})
  assert.deepEqual(v,copy)
  assert.equal(refillIssue(m,position(4),a),undefined)
  v.units.push({id:25,side:0,mp:2,acted:false})
  assert.equal(refillIssue(m,v,{...a,item:'tailwind'}),undefined)
})
test('An impossible refill restarts on the real board and continues without ending the turn',()=>{
  const saved=[],v=position()
  let calls=0,attempts=0
  const plan=honest(m,()=>({next(){attempts++;return a}}),view=>{
    assert.equal(view,v)
    return {next(){return {kind:'move',id:26+calls++}}}
  },e=>saved.push(e))(v)
  assert.deepEqual(plan.next(v),{kind:'move',id:26})
  assert.deepEqual(plan.next(v),{kind:'move',id:27})
  assert.deepEqual([attempts,saved.length,calls],[1,1,2])
  assert.deepEqual(saved[0].requested,a)
})
test('Keep legal proposals, and fail closed if replanning proposes the same impossible refill',()=>{
  const ask=()=>({next:()=>a}),reject=()=>assert.fail('unexpected replan')
  const guarded=honest(m,ask,ask,reject)
  assert.equal(guarded(position(3)).next(),a)
  assert.throws(()=>guarded(position()).next(),/Invalid refill/)
})
test('Threat alarm distinguishes a four-hex physical shooter from a spell and a distant reserve',()=>{
  const P={distance:(a,b)=>Math.abs(b.x-a.x)}
  const enemy=(id,x,magic)=>({u:{id,x},r:{mp:4,reach:4,attacks:[{magic,reach:4}]}})
  const b={lord:{x:2},foes:[enemy(9,6,false),enemy(10,7,true),enemy(12,18,false)]}
  assert.deepEqual(danger(P,b),{danger:true,targets:[9,10],arrows:1})
  assert.equal(danger(P,{lord:b.lord,foes:[]}).danger,false)
})
