import test from 'node:test'
import assert from 'node:assert/strict'
import {features,portable} from '../scripts/mistvale-evolution-truce-learn.mjs'
import {validate,project,render} from '../scripts/mistvale-evolution-truce-port-bundle.mjs'
import {reference,isolated} from '../scripts/mistvale-evolution-truce-port-check.mjs'
const model=(shield,wait)=>({shield:{w:[shield,...Array(28).fill(0)]},wait:{w:[wait,...Array(28).fill(0)]}})
const point=()=>({round:20,cap:1,players:4,fog:true,visible:2,others:1,ratio:1,evade:44,cover:0,
  support:3,ready:3,army:25,attackers:0,threat:0,gold:50,points:2,spent:false,
  stored:{elixir:0,tailwind:0,skyhorn:0,potion:0},away:18,kill:0,loss:0})
test('Projection reads only public features and never visits private properties',()=>{
  const p=point(),extra=structuredClone(p)
  for(const k of ['action','target','playersIndex','id','seed','index','outcome','trace','initial','results','memory'])
    Object.defineProperty(extra,k,{enumerable:true,get(){throw Error('Private field read')}})
  Object.defineProperty(extra.stored,'unknown',{enumerable:true,get(){throw Error('Extra inventory read')}})
  assert.deepEqual(project(extra),project(p))
  assert.deepEqual(features(project(extra)),features(p))
})
test('Reject invalid public inputs, trainer heads and non-finite coefficients',()=>{
  const p=point()
  assert.throws(()=>project({...p,army:Infinity}))
  assert.throws(()=>project({...p,spent:0}))
  assert.throws(()=>project({...p,stored:{potion:2}}))
  assert.throws(()=>render({...model(1,2),retry:{}}))
  assert.throws(()=>validate({...model(1,2),shield:{w:Array(28).fill(0)}}))
  const m=model(1,2)
  m.wait.w[3]=NaN
  assert.throws(()=>render(m))
})
test('Trainer metadata and retry coefficients cannot change the executable',()=>{
  const m=model(.15,.2)
  const x={'play/shield':{...m.shield,examples:['secret-id']},'play/wait':m.wait,'recover/base/wait/gain':{w:[12345]}}
  const before=render(portable(x))
  assert.equal(before,render(m))
  x['recover/base/wait/gain'].w[0]=890
  x['play/shield'].examples[0]='different-id'
  assert.equal(before,render(portable(x)))
  assert.doesNotMatch(before,/secret-id|different-id|recover|retry|examples|seed|terrain|require|import|process|fetch/)
})
test('No-Node realm reproduces the exact threshold, tiebreak and missing point fallback',()=>{
  const p=point()
  for(const [a,b,choice] of [[.025,.025,'base'],[.026,.026,'shield'],[.026,.027,'wait'],[-.1,.01,'base']]){
    const m=model(a,b)
    const out=isolated(render(m),[p])
    assert.deepEqual(out,[reference(m,p)])
    assert.equal(out[0].choice,choice)
  }
})
test('All terms, including interactions, clipping and command availability, reach the same two heads',()=>{
  const inputs=[point(),{...point(),round:50,players:3,cap:0,cover:3,spent:true,gold:999,army:0,
    stored:{elixir:1,tailwind:2,skyhorn:1,potion:3}}]
  const m=model(0,0)
  for(let i=0;i<29;i++){m.shield.w[i]=(i-8)/31;m.wait.w[i]=Math.cos(i)*.5}
  const out=isolated(render(m),inputs)
  assert.deepEqual(out,inputs.map(p=>reference(m,p)))
  assert.ok(out.every(r=>r.x.length===29&&r.x.every(v=>v>=-1&&v<=1)))
  assert.equal(out[1].x[19],0)
})
