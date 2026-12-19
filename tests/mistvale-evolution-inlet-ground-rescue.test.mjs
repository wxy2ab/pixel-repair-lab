import assert from 'node:assert/strict'
import test from 'node:test'
import {programs} from '../scripts/mistvale-evolution-inlet-ground-rescue.mjs'
import {menu,score} from '../scripts/mistvale-evolution-inlet-ground-retime.mjs'

const earlier={win:false,hash:'a',rounds:7,losses:1}
const seat={record:{frontier:[]},results:{base:earlier}}
test('A procurement win suppresses the recovery round, still allow different approaches to an unwon seat',()=>{
  assert.deepEqual(programs({...seat,record:{frontier:['won']}}),[])
  const proposals=programs(seat)
  assert.equal(new Set(proposals.map(q=>JSON.stringify(q))).size,4)
  assert.deepEqual(proposals.map(q=>q.at),[5,6,5,5])
  assert.deepEqual(proposals.map(q=>q.family),['rush','rush','defend','defend'])
})
test('Fire one turn earlier and later without repeating the same controller settings',()=>{
  const earlierOptions=programs(seat)
  const m=menu(earlier,earlierOptions.map(q=>({q})))
  for(const {kind,at} of earlierOptions.slice(0,2))
    assert.deepEqual(m.filter(q=>q.kind===kind).map(q=>q.at),[at-1,at+1])
  assert.deepEqual(m.filter(q=>q.kind==='team').map(q=>q.axis),[-1,1])
})
test('Track rescues, repetition and strict improvements against the strongest previous wins',()=>{
  const a={...earlier,win:true,hash:'b'}
  assert.equal(score([earlier],a),'rescue')
  assert.equal(score([earlier,a],a),'miss')
  const b={...a,hash:'c',rounds:6}
  assert.equal(score([a],b),'record')
  assert.equal(score([a,b],{...a,losses:0,hash:'d'}),'win')
  assert.equal(score([a,b],{...b,losses:0,hash:'e'}),'record')
})
