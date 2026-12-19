import assert from 'node:assert/strict'
import test from 'node:test'
import {design,label,retry,choices} from '../scripts/mistvale-evolution-entry-retry.mjs'

const first={round:5,mode:'zone0',input:Array(64).fill(1)}
const second={round:8,mode:'wall',input:Array(64).fill(3)}
const outcome={win:false,rounds:27,timeout:false,losses:20,actions:270,hash:'original'}
const row={key:'map',outcome,first,second}
const win={win:true},loss={win:false}
const constant=v=>({mean:[v],trees:[[v]]})

test('An offline retry can inspect the completed shared game but never a branch outcome',()=>{
  const x=design(row)
  assert.equal(x.length,198)
  assert.deepEqual(x.slice(0,6),[3,0,19,0,20,10])
  assert.deepEqual(x.slice(-64),Array(64).fill(2))
  assert.deepEqual(design({...row,games:[loss,win,win]}),x)
  assert.deepEqual(design({...row,outcome:{...outcome,hash:'different'}}),x)
  assert.throws(()=>design({...row,second:{...second,round:5}}))
  assert.throws(()=>design({...row,second:{...second,round:25}}))
  assert.throws(()=>label(row,[loss,loss,win]))
})

test('The pair target is neutral when neither or both candidates solve the failure',()=>{
  assert.deepEqual(label(row,[outcome,loss,loss]).y,[.5])
  assert.deepEqual(label(row,[outcome,win,win]).y,[.5])
  assert.deepEqual(label(row,[outcome,loss,win]).y,[1])
  assert.deepEqual(label(row,[outcome,win,loss]).y,[0])
  assert.equal(label({...row,outcome:win},[win,win,loss]),null)
  assert.equal(label({...row,second:null},[outcome,win,loss]),null)
})

test('A retry cannot defer until an unavailable opportunity',()=>{
  const forest=constant(.6)
  assert.equal(retry(row,forest),2)
  assert.equal(retry(row,constant(.5)),1)
  assert.equal(retry({...row,first:null,second:null},forest),0)
  assert.equal(retry({...row,outcome:win},forest),1)
  const cycle={arms:[.1,.3].map(n=>({search:constant(n),policy:{mean:[0,0,0],trees:[[.7,.3,.1]]}})),caution:0,margin:0}
  assert.deepEqual(choices({...row,second:null},{cycle,forest}),{live:2,search:2,legal:1,retry:1})
  assert.deepEqual(choices(row,{cycle,forest}),{live:2,search:2,legal:2,retry:2})
})
