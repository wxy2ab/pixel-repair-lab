import test from 'node:test'
import assert from 'node:assert/strict'
import {dispatch,reconstruct} from '../scripts/mistvale-evolution-truce-fit-close.mjs'

test('Reconstructing all root outcomes disallows omitted active, duplicated or wrong-prefix edits',()=>{
  const base={win:true},trigger={prefix:'here',choice:2}
  const samples=[{id:'a',base,candidates:{p:{trigger}}},{id:'b',base,candidates:{p:{trigger:null}}}]
  const t={id:'a',candidate:'p',base,trigger,outcome:{win:false}}
  const x=reconstruct(samples,'p',[t])
  assert.equal(x[1].active,false)
  assert.equal(x[1].candidate.win,true)
  assert.equal(x[0].candidate.win,false)
  assert.throws(()=>reconstruct(samples,'p',[]))
  assert.throws(()=>reconstruct(samples,'p',[t,t]))
  assert.throws(()=>reconstruct(samples,'p',[{...t,trigger:{...trigger,choice:3}}]))
  assert.throws(()=>reconstruct(samples,'p',[t,{...t,id:'b'}]))
})
test('Rotate away from failed pairs, request new roots if exhausted, never promote',()=>{
  const p=[{id:'a'},{id:'b'}],r=[{id:'a',occupied:6},{id:'b',occupied:5}]
  const miss={id:'a',stats:{net:-1,reason:'win-regression'}}
  assert.equal(dispatch(p,r,[miss]).candidate,'b')
  assert.equal(dispatch(p,r,[miss,{...miss,id:'b'}]).action,'collect-new-roots')
  const good={id:'a',stats:{net:1,reason:'positive-training-signal'}}
  assert.equal(dispatch(p,r,[good]).action,'request-fresh-independent-screen')
})
