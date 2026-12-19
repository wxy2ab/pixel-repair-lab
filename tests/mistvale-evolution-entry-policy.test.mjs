import test from 'node:test'
import assert from 'node:assert/strict'
import {entryChoice} from '../scripts/mistvale-evolution-entry-policy.mjs'
import {paired} from '../scripts/mistvale-evolution-entry-data.mjs'
import {shifted} from '../scripts/mistvale-evolution-entry-suffix.mjs'
import {sample} from '../scripts/mistvale-evolution-entry-repeats.mjs'
import {example,split} from '../scripts/mistvale-evolution-entry-fit.mjs'
import {targets,act,outcomes,assess} from '../scripts/mistvale-evolution-entry-cycle.mjs'

const input=Array(64).fill(0)
const model=(...v)=>({mean:v,trees:[v]})
const win={win:true,timeout:false},loss={win:false,timeout:false},timeout={win:false,timeout:true}
const row={input,key:'A',games:[[loss,win,timeout],[win,loss,win]]}

test('A live choice can delay, decline both options or pay for measured risk',()=>{
  const gate={models:[model(.58,.3,.2),model(.6,.4,.35)],margin:0,caution:0}
  assert.equal(entryChoice(input,gate),2)
  assert.equal(entryChoice(input,{...gate,caution:.4}),1)
  assert.equal(entryChoice(input,{...gate,caution:1}),0)
  assert.equal(entryChoice(input,{...gate,margin:.25}),0)
  assert.equal(entryChoice(input,{...gate,models:[model(.5,1,0),model(.48,0,.2)]}),0)
})

test('Future combat shifts leave the shared prefix, memories and original state intact',()=>{
  const point={state:{s:{rng:0xffffffff,round:6,wind:8},outAt:[null,null]},memory:{skill:[3]},history:[{round:5}]}
  const old=structuredClone(point)
  assert.deepEqual(shifted(point,0),point)
  const next=shifted(point,1)
  assert.equal(next.state.s.rng,0x9e3779b8)
  assert.deepEqual(point,old)
  old.state.s.rng=next.state.s.rng
  assert.deepEqual(next,old)
  assert.throws(()=>shifted(point,-1))
})

test('Sampling chooses one eligible seat per selected map independently of wins and row order',()=>{
  const rows=Array.from({length:18},(_,j)=>({players:3,i:Math.floor(j/3),seat:j%3,j,
    stages:j%3?['guard']:[],win:j%2===0}))
  const picks=sample(rows)
  assert.equal(picks.length,4)
  assert.equal(new Set(picks.map(t=>rows[t.j].i)).size,4)
  assert.ok(picks.every(t=>rows[t.j].stages.length))
  assert.deepEqual(sample(rows.map(t=>({...t,win:!t.win})).reverse()),picks)
  assert.deepEqual(sample(rows.map(t=>({...t,stages:[]}))),[])
})

test('A delayed match must share the original turn, offer and prefix before intervening',()=>{
  const action={kind:'move',id:4,x:2,y:3}
  const first={round:5,offset:1,proposal:{mode:'line'},action}
  const later={round:6,offset:2,choice:2,decided:{round:5,mode:'line',action}}
  const root={hash:'root',trace:[[1,4,action],[0,5,action]],events:[]}
  const a={events:[first],hash:'now'}, b={events:[later],hash:'defer',trace:root.trace}
  assert.equal(paired(a,b,root),first)
  assert.equal(paired(a,root,root),first)
  assert.equal(paired(root,root,root),null)
  assert.throws(()=>paired(root,b,root))
  assert.throws(()=>paired({...root,hash:'other'},root,root))
  assert.throws(()=>paired(a,{...root,hash:'other'},root))
  for(const change of [{round:5},{offset:1},{choice:1},{decided:{...later.decided,mode:'other'}}]){
    assert.throws(()=>paired(a,{...b,events:[{...later,...change}]},root))
  }
  assert.throws(()=>paired(a,{...b,trace:root.trace.slice(1)},root))
})

test('Repeated futures balance upside and harm within a task and penalize timeouts',()=>{
  assert.deepEqual(example(row,1,false).y,[.985,1,0])
  assert.deepEqual(example(row,1).y,[.5,.5,.5])
  assert.deepEqual(example(row,2,false).y,[.485,0,0])
  assert.deepEqual(targets(row,1).search,[.5,.5,.5])
  const one={...row,games:row.games.slice(0,1)}
  assert.deepEqual(targets(one,1).policy,[.985,1,0])
  assert.deepEqual(targets(one,1).search,[1,0,.985])
  assert.throws(()=>example({...row,input:input.slice(1)},1))
  assert.throws(()=>example(row,0))
  assert.throws(()=>split([{panel:1,key:'same'},{panel:2,key:'same'}],1))
  assert.doesNotThrow(()=>split([{panel:1,key:'A'},{panel:2,key:'B'}],1))
})

test('The search model may explore an option that live play rejects',()=>{
  const proposal={arms:[{search:model(.1),policy:model(.8,.3,0)},
    {search:model(.2),policy:model(.52,.2,.25)}],caution:.5,margin:0}
  assert.deepEqual(act(proposal,input),{search:2,live:0})
  assert.deepEqual(act(null,input),{search:1,live:0})
  assert.deepEqual(act(proposal,null),{search:0,live:0})
  const rows=[row,{...row,key:'B',games:[[win,loss,loss]]}]
  const previous=outcomes(rows,null),current=outcomes(rows,proposal)
  assert.equal(previous.covered,2)
  assert.equal(current.covered,1)
  assert.equal(current.live,1)
  assert.deepEqual(current.shifted,{tried:1,live:1,covered:1})
  assert.equal(assess(previous,current).reason,'fewer-solutions')
  const update=change=>assess(current,{...previous,...change})
  assert.equal(update({}).accept,true)
  assert.equal(update({live:0}).accept,false)
  assert.equal(update({timeouts:1}).accept,false)
  assert.equal(update({covered:1}).accept,false)
  assert.equal(assess(previous,previous).accept,false)
})
