import test from 'node:test'
import assert from 'node:assert/strict'
import {flags,checkClimb,compareGates} from '../scripts/mistvale-evolution-inlet-ladder-report.mjs'

test('threshold comparisons use the model at the time and paired first actions only',()=>{
  const b={win:true,rounds:30,losses:80},y={...b,rounds:27}
  const r={events:[{}],previous:b,live:null,trials:[
    {ordinal:0,k:'handoff',y:{...b,win:false}},{ordinal:0,k:'focus',y},
    {ordinal:1,k:'handoff',y}]}
  const data=[{model:{threshold:.04,score:.02},rows:[r,{events:[]}]}]
  const choose=(_,e,m)=>m.score>=m.threshold?'focus':null
  const d=compareGates(data,choose)
  assert.deepEqual([d.eligible,d.live.played,d.zero.improved,d.forced.improved,d.handoff.lost],[1,0,1,1,1])
  data[0].model.score=-.5
  assert.equal(compareGates(data,choose).zero.played,0)
  r.trials.shift()
  assert.throws(()=>compareGates(data,choose))
})

test('detect dormant live coordination independently of archive progress and ranking cost',()=>{
  const team={total:{strict:1,played:0},dry:3,bad:2},climb={stats:{edits:1,ranked:0},dry:3}
  assert.deepEqual(flags(team,climb),['widen-team-search','raise-team-threshold',
    'team-improvement-not-yet-used-live','try-another-phase','improvements-missed-by-budgeted-first-choice'])
  assert.deepEqual(flags({total:{strict:1,played:1},dry:0,bad:1},{stats:{edits:2,ranked:2},dry:2}),[])
})
test('a repeated win must beat the immediate parent and keep the exact accepted sequence',()=>{
  const b={rounds:22,losses:9,win:true}
  const start={y:{...b,rounds:20},link:'start',edit:{offset:3}}
  const first={arm:'first',y:{...b,rounds:17},link:'first',edit:{offset:20}}
  const bad={arm:'bad',y:{...b,rounds:18},link:'bad',edit:{offset:44}}
  const r={b,start,steps:[{...start,trials:[first],accepted:'first'},{...first,trials:[bad],accepted:null}],
    end:{link:first.link,y:first.y,plan:[start.edit,first.edit]}}
  checkClimb(r)
  for(const corrupt of [q=>q.steps[1].accepted='bad',q=>q.steps[1].link='wrong',q=>q.end.plan.shift(),
    q=>q.end.y={...b,rounds:14},q=>q.steps[0].trials[0].edit.offset=2]){
    const q=structuredClone(r)
    corrupt(q)
    assert.throws(()=>checkClimb(q))
  }
})
