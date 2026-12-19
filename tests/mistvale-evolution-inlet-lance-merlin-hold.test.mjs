import test from 'node:test'
import assert from 'node:assert/strict'
import {reserve,protect,hold} from '../scripts/mistvale-evolution-inlet-lance-merlin-hold.mjs'
import {first,summarize} from '../scripts/mistvale-evolution-inlet-lance-merlin-hold-run.mjs'

const guard={id:22,side:0,hp:30,mp:2,acted:false}
const v={round:12,side:0,config:{sides:3},units:[guard,{id:21,mp:5,side:0}]}
const move={kind:'move',id:22,x:1,y:3,z:0}
test('movement budget is a private overlay and attacks remain available',()=>{
  const q=reserve(v,22)
  assert.equal(q.config,v.config)
  assert.equal(q.units[1],v.units[1])
  assert.deepEqual(q.units[0],{...guard,mp:0})
  assert.equal(v.units[0].mp,2)
  assert.equal(protect({usable:()=>false},v,{id:22,kind:'use',item:'tailwind'}),false)
  assert.equal(protect({recipients:()=>[]},v,{id:22,kind:'order',order:'march'}),false)
})
test('the first unprotected command stays intact, intercede only at a second guard move',()=>{
  const start=()=>()=>({next:()=>({kind:'end'})})
  const notes=[],other={...move,id:21},attack={kind:'attack',id:22,target:23}
  const base=s=>{
    const actions=s.units[0].mp?[other,{...move,x:2}]:[attack,{kind:'end'}]
    return {next:()=>actions.shift()}
  }
  const t=hold(start,{},()=>({action:move,kind:'shield',target:21}))({},
    {notify:e=>notes.push(e)},base)(v)
  assert.deepEqual([t.next(),t.next(),t.next(),t.next()],[move,other,attack,{kind:'end'}])
  assert.deepEqual(notes.map(e=>e.stage),['merlin-company','merlin-hold'])
  assert.equal(notes[1].proposed.x,2)
  assert.equal(notes[1].unlocked,false)
})
test('only a second order for the same guard in the same turn requires a paid replay',()=>{
  const notes=[{stage:'command/merlin-company',kind:'shield',offset:0}]
  const trace=[[0,3,move],[0,3,{...move,id:21}],[0,4,move]]
  const one={orders:[notes],data:{trace}}
  assert.equal(first(one,0),null)
  trace[2][1]=3
  assert.equal(first(one,0),2)
})
test('screening is counted separately from winning',()=>{
  const t={maps:0,base:0,held:0,changed:0,gain:0,lost:0,better:0,worse:0}
  const b={win:false,hash:'same'}
  summarize(t,b,b,[{retained:null,shieldMoved:true,screened:0}],
    [{retained:true,shieldMoved:false,screened:2}])
  assert.deepEqual([t.gain,t.old.known,t.now.kept,t.now.screened],[0,0,1,2])
})
