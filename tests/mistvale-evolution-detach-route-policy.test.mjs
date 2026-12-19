import test from 'node:test'
import assert from 'node:assert/strict'
import {down,reinforce} from '../scripts/mistvale-evolution-detach-route-policy.mjs'
import {select} from '../scripts/mistvale-evolution-detach-route-games.mjs'
import {range,best,describe} from '../scripts/mistvale-evolution-detach-route-archive.mjs'
import {prefix} from '../scripts/mistvale-evolution-detach-route-follow.mjs'

test('fog cannot confirm a leader defeat at an unobserved position',()=>{
  const M={explored:(s,p)=>p.x===3}
  const t={id:7,x:3,y:2},s={units:[],fog:true}
  assert.equal(down(M,s,null),false)
  assert.equal(down(M,s,{...t,x:2}),false)
  assert.equal(down(M,s,t),true)
  s.units.push({...t,hp:10,side:1})
  assert.equal(down(M,s,t),false)
  s.units[0].hp=0
  assert.equal(down(M,s,t),true)
})
test('replacement recruit fills missing roles, respects the treasury and ignores unaffordable hero plans',()=>{
  const entry=(type,gaps,reserve,kind='recruit')=>({action:{type,kind},reserve,
    features:{hp:30,power:24,mp:5,reach:2,magic:0,gaps,heal:0,fast:0,copies:1,price:10}})
  const offers=[entry('mix',2,2),entry('copies',0,9),entry('unaffordable',10,1),entry('hero',10,3,'hireHero')]
  assert.equal(reinforce(offers).action.type,'mix')
  assert.equal(reinforce(offers.slice(2)),undefined)
  const t=entry('bad',NaN,10)
  assert.throws(()=>reinforce([t]))
})
const seat=(i,actions)=>({i,players:2,seat:0,terrain:'map'+i,score:{win:false,actions}})
const pair=(i,rule='eliminate')=>[1,2].map(pass=>({id:i+'/0',pass,score:{win:false},group:'2/'+rule}))
test('only previous unsolved elimination seats after both failed passes can enter',()=>{
  const rows=[seat(1,200),seat(2,100),seat(3,80),{...seat(4,60),score:{win:true}}]
  const tries=[...pair(1),...pair(2),...pair(3,'leaders')]
  assert.deepEqual(select(rows,tries).map(t=>t.i),[2,1])
  assert.throws(()=>select(rows,tries.slice(1)))
  tries[1].score.win=true
  assert.throws(()=>select(rows,tries))
})
test('no duplicate rescue credit for two wins on a single seat, no worse replacement',()=>{
  const base=[seat(1,80)]
  const won=(k,n,l)=>({tag:'1/0',witness:{arm:k,score:{win:true,winner:0,timeout:false,rounds:n,losses:l},witnessed:{link:k}}})
  const {rows,added}=best(base,[won('a',32,5),won('b',20,15),won('c',20,6),won('d',21,0)])
  assert.equal(rows[0].arm,'c')
  assert.equal(added.length,1)
  assert.equal(base[0].score.win,false)
  const t=won('a',2,0)
  t.witness.score.winner=1
  assert.throws(()=>best(base,[t]))
  const report=describe([won('a',32,5),won('b',20,15)].map(t=>({id:t.tag,terrain:'map',release:3,
    score:{...t.witness.score,actions:10},recruits:1,wind:1})))
  assert.deepEqual([report.actions,report.rescued,report.wins],[20,1,2])
})
test('only recognized typed bounded training batch names',()=>{
  assert.deepEqual(range('sever-0-24',90),{k:'sever',from:0,to:24})
  for(const k of ['../sever-0-1','sever-24-24','sever-2-99','other-0-1'])assert.throws(()=>range(k,90))
})
test('the release control keeps every command through the decisive attack, including any intervening turns',()=>{
  const action={kind:'attack',id:1,target:4,attack:0}
  const trace=[[1,5,action],[0,6,{kind:'move',id:2}],[0,6,{kind:'end'}],[1,6,{kind:'move',id:3}]]
  const a={log:[{defeated:4,round:6}],data:{terrain:'same',combat:4,trace,
    events:[{stage:'chief',action,offset:0,round:5}]}}
  const b=structuredClone(a)
  b.data.trace[3][2]={kind:'end'}
  assert.equal(prefix(a,b,1).through,3)
  b.data.trace[2][2]={kind:'move'}
  assert.throws(()=>prefix(a,b,1))
  assert.throws(()=>prefix(a,{data:{...a.data,combat:8}},1))
})
