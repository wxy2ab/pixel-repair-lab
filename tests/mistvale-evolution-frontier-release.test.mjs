import test from 'node:test'
import assert from 'node:assert/strict'
import {compare,propose,prefix} from '../scripts/mistvale-evolution-frontier-release.mjs'
import {screening} from '../scripts/mistvale-evolution-frontier-screen.mjs'
import {profile} from '../scripts/mistvale-evolution-frontier-diagnosis.mjs'

const trial=(span=5,survived=18,win=false)=>({
  id:'example',link:'source-'+span,family:'reserve',spec:{span,share:.5},start:8,stop:7+span,
  log:[{round:7+span}],actual:{rank:win?1:2,survived,result:{win,losses:21,rounds:survived}}
})
test('a release search preserves other settings, avoids repeats and follows a better child',()=>{
  const five=trial(),six=trial(6,21)
  assert.deepEqual(propose([five]),{id:five.id,arm:'reserve-6',family:'reserve',spec:six.spec,parent:five.link,through:12})
  assert.equal(propose([five,six]).arm,'reserve-7')
  assert.equal(propose([five,trial(6,14)]).arm,'reserve-4')
  assert.equal(propose([trial(5,12)]).through,11)
  assert.equal(propose([{...five,start:null}]),null)
  assert.equal(propose([{...five,actual:trial(5,12).actual,log:[]}]),null)
  assert.equal(five.spec.span,5)
})
test('victory takes precedence over survival, then time, then losses',()=>{
  const fast=trial(5,18,true),slow=trial(5,19,true),loss=trial(5,52)
  assert.ok(compare(fast,slow)<0)
  assert.ok(compare(slow,loss)<0)
  const equal=trial(5,18,true)
  equal.actual.result.losses--
  assert.ok(compare(equal,fast)<0)
  assert.equal(compare(fast,fast),0)
})
test('a verified opening fixes all players commands through the selected round',()=>{
  const trace=[[0,1,{kind:'move',id:1}],[1,1,{kind:'end'}],[0,2,{kind:'end'}]]
  assert.equal(prefix({trace},1),prefix({trace:trace.slice(0,2)},1))
  assert.notEqual(prefix({trace},1),prefix({trace:trace.slice(0,1)},1))
})
test('guard arrival after a move counts only with the engine screen modifier',()=>{
  const M={stats:()=>({reach:3}),preview:()=>({distance:3,attacker:{tactics:[{label:{en:'Screen'}}]}}),
    canScreen:(a,b,g)=>g.id===3}
  const s={units:[{id:1},{id:2},{id:3}]},a={id:1,target:2}
  assert.equal(screening(M,s,a,new Map([[2,5],[3,6]])).after,true)
  assert.equal(screening(M,s,a,new Map([[2,6],[3,5]])).after,false)
  assert.equal(screening(M,s,a,new Map([[3,6]])).after,false)
  M.preview=()=>({distance:3,attacker:{tactics:[]}})
  assert.throws(()=>screening(M,s,a,new Map()))
  M.preview=()=>({distance:3,attacker:{magic:true,tactics:[]}})
  assert.equal(screening(M,s,a,new Map()).covered,false)
})
test('paired diagnosis does not mix incomplete contact windows into loss totals',()=>{
  const event={offset:15,x:[],role:'bow'},base={first:{round:5,offset:20},early:{losses:9}}
  const group=profile([{event,base,alt:null}])
  assert.equal(group.n,1)
  assert.equal(group.complete,0)
  assert.equal(group.noContact,1)
  assert.equal(group.base.losses,0)
  assert.equal(group.before,1)
})
