// Pure JS regression tests. The CLI independently checks the real browser
// against the engine and caller-supplied weights on SEARCH fixtures.
import test from 'node:test'
import assert from 'node:assert/strict'
import {runInNewContext} from 'node:vm'
import * as actor from '../scripts/mistvale-rl-actor.mjs'
import {encode,newTurn,random} from '../scripts/mistvale-rl-menu.mjs'
import {compile,compare,validateModel} from '../scripts/mistvale-rl-browser.mjs'

const eq=assert.deepEqual
const {S,A}=actor
function model(seed){
  const r=random(seed),w=n=>Array.from({length:n},()=>r()*.2-.1)
  const h=7,d=3
  return {format:1,s:S,a:A,hidden:h,action:d,weights:{
    W:w(S*h),R:w(h*h),K:w((h+1)*d),F:w(A*d),V:w(h+1)
  }}
}
function forecasts(api,weights){
  const r=random(223),vector=n=>Array.from({length:n},()=>r()-.5)
  const net=api.network(weights)
  return [3,13].map((n,i)=>{
    let previous=null
    return [n,n+2].map(count=>{
      const input={state:vector(S),features:Array.from({length:count},()=>vector(A)),bias:vector(count)}
      const options=Array.from({length:count},(_,x)=>({kind:'move',id:1,x,y:0,z:0}))
      const reply=api.infer(net,input,previous,i?r:null)
      const row={...reply,seat:0,round:1,previous,h:[...reply.h],input,raw:count,options}
      previous=row.h
      return row
    })
  })
}

test('one isolated browser script accepts independent weight sets and carries recurrent state',async()=>{
  const {js,sources}=await compile()
  eq(Object.keys(sources).length,5)
  const api=runInNewContext(js+'\n;MistvaleRL',{},{
    contextCodeGeneration:{strings:false,wasm:false}
  })
  for(const key of ['player','network','infer','observe','encode','menu','record','newTurn','sample']){
    eq(typeof api[key],'function',key)
  }
  let first
  for(const seed of [3,97]){
    const weights=model(seed),before=structuredClone(weights)
    validateModel(weights)
    const left=forecasts(actor,weights),right=forecasts(api,weights)
    eq(weights,before)
    const proof=compare(left,right,weights.hidden)
    eq(proof.maxAbsError,0)
    eq(proof.browser,proof.node)
    assert.notEqual(first,proof.browser)
    first=proof.browser
    for(const [row,next] of proof.checks){
      eq(row.previous,null)
      eq(next.previous,row.memory)
      assert.notEqual(row.memory,next.memory)
    }
  }
})

test('differences in input, choice, recurrence or value invalidate a receipt',()=>{
  const w=model(3),rows=forecasts(actor,w)
  for(const corrupt of [
    r=>r.input.features[0][0]++,
    r=>r.input.bias[0]+=Number.EPSILON,
    r=>r.chosen=(r.chosen+1)%r.options.length,
    r=>r.previous=null,
    r=>r.h[0]+=1e-5,
    r=>r.value=NaN,
    r=>r.logp-=.01
  ]){
    const copy=structuredClone(rows)
    corrupt(copy[1][1])
    assert.throws(()=>compare(rows,copy,w.hidden))
  }
})

test('class bias matches native encoding at all supported counts despite browser log rounding',async()=>{
  const {js}=await compile()
  const math=Object.create(Math)
  let calls=0
  math.log=n=>{calls++;return n===3?1.0986122886681098:Math.log(n)}
  const api=runInNewContext(js+'\n;MistvaleRL',{Math:math})
  const v={units:[{id:1,side:0,hp:10,type:'infantry',mp:2,x:0,y:0}]}
  const o={width:1,height:1,units:[[0,0]],tiles:[[0]],global:[]}
  const M={stats:()=>({hp:10,mp:3,attacks:[],reach:1}),evasion:()=>0}
  const turn=newTurn(v)
  const actions=[]
  for(let n=1;n<=256;n++){
    actions.push({kind:'economy',op:'buy',type:'wood',amount:n})
    const expected=encode(M,v,o,turn,actions,{}).bias
    const actual=api.encode(M,v,o,turn,actions,{}).bias
    eq(Array.from(actual),expected)
  }
  eq(calls,0,'Supported counts must not depend on browser Math.log')
})

test('reject wrong schema, missing coefficients and non-numeric JSON values',()=>{
  for(const corrupt of [
    m=>m.s--,
    m=>m.action=0,
    m=>m.weights.W.pop(),
    m=>m.weights.R[0]=null,
    m=>m.weights.F[0]=1e100
  ]){
    const w=model(1)
    corrupt(w)
    assert.throws(()=>validateModel(w))
  }
})
