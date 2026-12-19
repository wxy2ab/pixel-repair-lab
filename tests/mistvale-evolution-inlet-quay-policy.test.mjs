import assert from 'node:assert/strict'
import test from 'node:test'
import {choose,forecast,predict} from '../scripts/mistvale-evolution-inlet-quay-policy.mjs'
import {examples,calibrate} from '../scripts/mistvale-evolution-inlet-quay-learn.mjs'
import {opening} from '../scripts/mistvale-evolution-inlet-shoal-policy.mjs'

const eq=assert.deepEqual
const c={n:2,goal:'leaders',slots:0,city:1,first:1,fog:'off',rich:2,size:3,race:0}
const arms=['a','b','c']
const names={board:['own'],matrix:['enemy']},x={own:12},m={enemy:3,round:1}
const width=opening(c,'local').length
const constant=(value,trees=[])=>({nx:width+2+arms.length,bias:[value],trees})
const group={arms,flip:constant(.4),direction:constant(.5,[{splits:[[0,0]],values:[-.25,.25]}])}
const model={names,groups:{duel:group}}
const zero=Array(width).fill(0)
const prior={groups:{duel:{arms:['b'],live:{local:[[1,...zero.slice(1)],zero]}}},
  live:{kind:'local',margin:0,risk:0}}
const won={hash:'1',win:true,timeout:false},lost={hash:'2',win:false,timeout:false}

test('the same label on two aliases is counted once for direction',()=>{
  const results={a:won,b:lost,c:lost}
  const {flip,direction,stats}=examples([{c,x,m,results}],names)
  eq([flip.length,direction.length,stats.sameTrace,stats.uniquePairs],[3,4,1,1])
  eq(flip.reduce((s,t)=>s+t.w,0),1.5)
  eq(direction.reduce((s,t)=>s+t.w,0),1.5)
  eq(direction.reduce((s,t)=>s+t.w*t.y[0],0),.75)
  assert.throws(()=>examples([{c,x,m,results:{...results,c:{...lost,win:true}}}],names))
})

test('reversing a pair preserves flip and swaps its loss and gain',()=>{
  const v=zero.concat([0,0]),ab=predict(group,v,'a','b'),ba=predict(group,v,'b','a')
  eq([ab.flip,ab.direction,ba.direction,ab.gain,ab.loss],[.4,.75,.25,ba.loss,ba.gain])
  assert.throws(()=>predict(group,v,'a','a'))
})

test('policy reads only the specified public features and defaults to Shoal on missing boards',()=>{
  const blocked={get win(){throw Error('terminal')},get hash(){throw Error('trajectory')}}
  const live=forecast(model,prior,{...c,get seed(){throw Error('seed')}},
    Object.assign(Object.create(blocked),x),m)
  eq(live.anchor,'b')
  eq(choose(live,{margin:0,risk:0}),'a')
  eq(choose(live,{margin:.3,risk:0}),'b')
  eq(choose(forecast(model,prior,c,null,null),{margin:0,risk:0}),'b')
  assert.throws(()=>forecast(model,prior,c,x,{...m,round:2}))
  assert.throws(()=>forecast(model,prior,c,x,{...m,enemy:NaN}))
})

test('calibration keeps Shoal when every deviation loses',()=>{
  const pred=forecast(model,prior,c,x,m)
  const cal=[{i:1,pred,results:{a:lost,b:won,c:won}}]
  eq(calibrate(cal).rule,{keep:true})
})
