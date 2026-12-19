import test from 'node:test'
import assert from 'node:assert/strict'
import {options,escort} from '../scripts/mistvale-evolution-escort.mjs'
import {compare,waitForContact} from '../scripts/mistvale-evolution-escort-contact.mjs'
import {stats} from '../scripts/mistvale-evolution-escort-games.mjs'
import {integrate,stats as coverage} from '../scripts/mistvale-evolution-vanguard-coverage.mjs'

const scene={nearby:0,pressure:0,shields:2,ranged:1,swift:1,army:4,step:4,chance:.8}
test('only open a five-turn plan near contact and respond to current threats first',()=>{
  const modes=(s,step=0)=>options({...scene,...s},step).map(t=>t.mode)
  assert.deepEqual(modes({step:6}),[])
  assert.deepEqual(modes({chance:.2}),[])
  assert.deepEqual(modes({}),['hold','wall','wing'])
  assert.equal(modes({nearby:1})[0],'hold')
  assert.equal(modes({nearby:1},1)[0],'focus')
  assert.equal(modes({pressure:1,nearby:2})[0],'shelter')
  assert.deepEqual(modes({shields:0,nearby:1}),['focus','wing'])
})
test('the deployment stage does not change a single one of the five opening turns',()=>{
  const M={v4Visible:v=>v,mapOf:()=>({h:0,w:0,spawns:[],rules:{}}),townLimits:()=>({})}
  const pilot=escort(M,{},null,v=>({turn:v.round}))
  for(let round=1;round<=5;round++)assert.deepEqual(pilot({round,units:[],gold:[22,30]}),{turn:round})
})
test('orders are distinguished from changed order sequences and victories',()=>{
  const row={id:'a',orders:3,turns:2,prior:{rank:3,result:{hash:'a'}},actual:{rank:1,result:{hash:'b',win:true}}}
  const second={...row,id:'b',turns:1,actual:row.prior}
  assert.deepEqual(stats([row,second]),{n:2,commands:2,changed:1,repeated:1,better:1,worse:0,wins:['a']})
})
const win={hash:'a',win:true,rounds:32,losses:21},loss={hash:'b',win:false}
function add(previous,candidate,seat=0){
  const task={i:1,j:seat,key:'test',players:2,index:0,seat}
  const old={source:'base',result:previous}
  // Separate files give equal results distinct identities. preferred()
  // returns one of those two objects to identify the retained proof.
  return integrate({...task,best:previous.win?old:null,history:[old]},{...task,candidate:{...candidate},offer:{},link:'new'})
}
test('keep old proof on a tie or loss and record incremental gains on the same map',()=>{
  assert.ok(!add(win,win).accepted)
  assert.ok(!add(win,loss).accepted)
  const fast=add(win,{...win,rounds:19,hash:'fast'})
  assert.equal(fast.previous.result.rounds,32)
  assert.equal(fast.best.result.rounds,19)
  assert.equal(fast.history.length,2)
  assert.ok(add(win,{...win,losses:20}).accepted)
  assert.ok(!add(win,{...win,losses:22}).accepted)
  assert.deepEqual(coverage([fast,add(loss,win,1)]),
    {maps:1,seats:2,initial:1,added:1,improved:1,solved:2,remaining:0,any:1,all:1,different:2})
  assert.throws(()=>coverage([fast,fast]))
  assert.throws(()=>integrate(fast,{...fast,seat:1,candidate:win}))
})
test('a later activation may only skip a forecast while waiting for first contact',()=>{
  assert.equal(waitForContact(scene,null),true)
  assert.equal(waitForContact(scene,7),false)
  assert.equal(waitForContact({...scene,pressure:1},null),false)
  assert.equal(waitForContact({...scene,nearby:1},null),false)
  const first={id:'test',mode:'portfolio',prior:loss,start:7,actual:{result:loss,rank:2}}
  const late={...first,start:12,actual:{result:win,rank:1}}
  assert.deepEqual(compare([first],[late]),{changed:1,delayed:1,missed:0,same:0,better:1,worse:0})
  assert.throws(()=>compare([late],[first]))
  assert.throws(()=>compare([first],[{...late,start:7}]))
  assert.throws(()=>compare([first],[{...late,prior:win}]))
})
