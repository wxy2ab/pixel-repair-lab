import assert from 'node:assert/strict'
import test from 'node:test'
import {first} from '../scripts/mistvale-evolution-tempo-duel-source.mjs'
import {signal,features,vote,learn,menu,spend} from '../scripts/mistvale-evolution-tempo-duel.mjs'
import {profile,tactical} from '../scripts/mistvale-evolution-tempo-duel-report.mjs'

const outcome=(win,hash,cost=100)=>({win,hash,cost})
function record(k=5){
  const base=outcome(false,'b'),patch=outcome(false,'patch'),program=outcome(true,'p')
  const edit={parent:-1,kind:'strategy',at:0,offset:42,round:5,from:'levy',to:'battery',source:'b',...outcome(false,'e',50)}
  return {k,i:k,seat:0,terrain:'t'+k,rival:'champion',
    ctx:{mode:'city',victory:'eliminate',size:3,fog:'all',cap:2,race:1,program:{hires:3},family:'field'},
    root:{attacks:15,rounds:16},base,program,patch,edits:[edit]}
}
test('same-turn prefix checks reject differences caused by rival actions',()=>{
  const start=[1,4,{kind:'end'}],a=[0,5,{kind:'economy',op:'build',type:'hall'}],b=[0,5,{kind:'recruit',type:'archer'}]
  assert.equal(first([start,a],[start,a],0),null)
  const p=first([start,a],[start,b],0)
  assert.deepEqual([p.j,p.round,p.from,p.to],[1,5,'economy/build/hall','recruit/archer'])
  assert.throws(()=>first([start,a],[start,b],1))
})
test('no replay results, rival, or second offers leak into voting',()=>{
  const t=record(),rows=[record(6),record(7),record(8)]
  const model={live:learn(rows,false).model,retry:learn(rows,true).model}
  const expected=vote(model,t),before=features(t)
  t.rival='anything'
  t.program.win=false
  t.patch.win=true
  t.edits[0].win=true
  t.edits[0].cost=9999
  t.edits.push({...t.edits[0],to:'finish'})
  assert.deepEqual(features(t),before)
  assert.deepEqual(vote(model,t),expected)
  assert.equal(expected.live[0],'program')
  assert.deepEqual(signal(t.ctx),before.live)
  assert.equal(Object.hasOwn(before.live,'decision'),false)
})
test('unique recovery counts each board once and excludes previously won games',()=>{
  const first=record(),other=record(6),won=record(7)
  other.edits[0].win=true
  won.base.win=true
  const result=menu([first,other,won],['first','patch','program'])
  assert.equal(result.any,3)
  assert.equal(result.arms.program.unique,1)
  assert.equal(result.arms.first.unique,0)
})
test('an unfinished replay may exhaust the entire budget but never yields its label',()=>{
  const rows=[record(),record(6)]
  assert.deepEqual(spend(rows,()=>'program',199),{n:1,wins:1,used:199,truncated:1})
  assert.equal(spend(rows,()=>'program',200).wins,2)
})
test('children and shifted offsets are excluded from exact-parent comparisons',()=>{
  const t=record()
  t.edits.push({...t.edits[0],to:'guard',win:true},{...t.edits[0],parent:0,win:true})
  const result=profile([t])
  assert.equal(result.summary.all.n,1)
  assert.equal(result.summary.matched.onlySibling,1)
  t.edits[1].offset++
  assert.throws(()=>profile([t]))
})
test('full map rotation requires both duel seats',()=>{
  const t=record()
  for(const k of ['safer','muster','march','group'])t[k]=t.base
  assert.throws(()=>tactical([t]))
  assert.equal(tactical([t,{...t,seat:1}]).maps,1)
})
