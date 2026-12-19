import {test} from 'node:test'
import assert from 'node:assert/strict'
import {create,admit,order,tally,update} from '../scripts/mistvale-evolution-inlet-lance-kestrel-trust.mjs'

const c={n:3,goal:'city',slots:1},v={c,incumbent:'base'}
const q=['guild','line','caravan','foundry']
const y=(hash,win=false,actions=100)=>({hash,win,timeout:false,actions,rounds:20,losses:5})
const results=()=>({base:y('b'),line:y('l'),caravan:y('c',true),foundry:y('f'),guild:y('g')})

test('transfer scores before seeing results and counts only distinct paths',()=>{
  const s=create(),ys=results(),before=structuredClone(s)
  const prior=tally(s,v,'caravan','caravan',ys,q)
  assert.equal(prior.accept,false)
  assert.equal(prior.selected,ys.base)
  assert.equal(prior.trial.win,true)
  assert.deepEqual(s,before)
  update(s,c,'base','wait','line',{...ys,line:ys.base},q)
  assert.deepEqual(s.gates,{})
  update(s,c,'base','caravan','caravan',ys,q)
  assert.equal(admit(s,c,'base','caravan'),true)
  update(s,c,'base','caravan','caravan',{...ys,base:y('b',true),caravan:y('c')},q)
  assert.equal(admit(s,c,'base','caravan'),false)
})
test('timeouts have a cost but escaping one without winning is not a rescue',()=>{
  const s=create(),ys=results()
  ys.base.timeout=true
  update(s,c,'base','wait','guild',ys,q)
  assert.equal(s.gates.all.value,.2)
  assert.equal(s.rank['0/3/guild'].value,0)
  assert.equal(s.dry,1)
})
test('fixed and learned orders stop with first unaffordable action and share the same cap',()=>{
  const s=create(),ys=results()
  ys.guild.actions=101
  ys.line.win=true
  const {attempts}=tally(s,v,'caravan','caravan',ys,['line','guild','foundry','caravan'])
  assert.deepEqual(attempts,{fixed:{hits:0,win:false},learned:{hits:1,win:true}})
  ys.base.win=true
  ys.line.rounds=19
  ys.line.losses=6
  assert.equal(tally(s,v,'wait','line',ys,['line','guild','foundry','caravan']).attempts.learned.hits,0)
})
test('a dry run rotates the leading trial and the next improvement clears the counter',()=>{
  const s=create(),ys=results()
  ys.caravan.win=false
  const choose=()=>order(s,c,ys.base,'base',[],'wait')
  for(let k=0;k<3;k++)update(s,c,'base','wait','line',ys,choose())
  assert.equal(s.dry,3)
  const a=choose()
  update(s,c,'base','wait','line',ys,a)
  const b=choose()
  assert.notEqual(a[0],b[0])
  assert.deepEqual(new Set(b),new Set(q))
  ys[b[0]].win=true
  update(s,c,'base','wait','line',ys,b)
  assert.equal(s.dry,0)
  assert.equal(s.rotations,2)
  assert.equal(choose()[0],b[0])
})
test('a missing branch, repeated trial or control in the queue cannot update either model',()=>{
  const s=create(),ys=results()
  for(const bad of [q.slice(1),[...q.slice(1),'line'],['base',...q.slice(1)]])
    assert.throws(()=>update(s,c,'base','wait','line',ys,bad),/Missing trial/)
  assert.throws(()=>update(s,c,'base','wait','line',{...ys,line:null},q),/Missing trial/)
  assert.deepEqual(s,create())
})
