import test from 'node:test'
import assert from 'node:assert/strict'
import {curve} from '../scripts/mistvale-evolution-cairn-budget.mjs'

const original=[{i:1,seat:0,best:{}},...([1,2].map(seat=>({i:1,seat,best:null,choices:[{result:{hash:'a'}}]})))]
const trial=(seat,n,hash,win=false)=>({i:1,seat,n,result:{win,hash},duplicate:hash==='a'?'old':null})
function fixture(){
  return [
    {i:1,seat:1,first:1,current:[trial(1,1,'b',true),trial(1,2,'a'),trial(1,3,'c',true)]},
    {i:1,seat:2,first:4,current:[trial(2,1,'a'),trial(2,2,'d'),trial(2,3,'e'),trial(2,4,'f',true)]}
  ]
}
test('finishing attempts still cost budget after first success, the map closes on the last seat',()=>{
  const bins=curve(original,fixture(),[1,3,4])
  assert.deepEqual(bins.map(t=>[t.entered,t.attempts,t.newPaths,t.newSolutions,t.cumulative,t.mapsComplete]),
    [[2,2,1,1,2,0],[1,4,3,0,2,0],[1,1,1,1,3,1]])
})
test('reject missing attempts, invented first wins, repeat credits and repeated seat IDs',()=>{
  const a=fixture()
  assert.throws(()=>curve(original,[a[0],a[0]],[4]))
  a[0].first=2
  assert.throws(()=>curve(original,a,[4]))
  a[0].first=1
  a[0].current[1].duplicate=null
  assert.throws(()=>curve(original,a,[4]))
  assert.throws(()=>curve(original,fixture(),[2,2,4]))
  const b=fixture()
  b[0].current.pop()
  assert.throws(()=>curve(original,b,[4]))
})
