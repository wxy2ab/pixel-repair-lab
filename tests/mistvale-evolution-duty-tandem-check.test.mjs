import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import test from 'node:test'
import {traceHash} from '../scripts/mistvale-evolution-rescue.mjs'
import {offsetCombat} from '../scripts/mistvale-evolution-duty-flank-check.mjs'
import {branch,contrast,dir,initial,run,validate} from '../scripts/mistvale-evolution-duty-tandem-check.mjs'

test('The skill seed and board remain part of the initial position when the combat stream changes',()=>{
  const state={seed:997,rng:42,ffaId:-1,units:[{id:6,hp:14}]}
  const settled=initial(state)
  assert.deepEqual(initial({...state,ffaId:-5}),settled)
  assert.equal(initial({...state,rng:99}).board,settled.board)
  assert.notEqual(initial({...state,seed:998}).board,settled.board)
  assert.notEqual(initial({...state,units:[]}).board,settled.board)
})

function setup(stream=0){
  const proof={row:{seat:0,terrain:'forest'}},reference={combat:324,skill:11}
  const make=(win,extra)=>{
    const trace=[1,2,extra?3:5,extra?4:6].map(id=>[0,5,{kind:'move',id,x:2,y:id}])
    const events=['rear','guard',...extra?['tandemRear','tandemGuard']:[]]
      .map((stage,offset)=>({stage,offset,round:5,action:trace[offset][2],opening:!offset}))
    return {trace,events,hash:traceHash(trace),combat:offsetCombat(reference.combat,stream),
      terrain:'forest',result:{winner:win?0:1,commands:[4,0],rounds:5,reason:'expedition',losses:[2,1]}}
  }
  return {proof,reference,pair:[make(false,false),make(true,true)]}
}
test('Both full traces use one assigned combat sequence and can only differ from the secondary line onwards',()=>{
  const {proof,reference,pair}=setup(3)
  const row=validate(proof,reference,pair,3)
  assert.equal(row.change.offset,2)
  assert.deepEqual(row.change.first,pair[0].trace[2][2])
  assert.deepEqual(row.change.tandem,pair[1].trace[2][2])
  assert.equal(row.shield.offset,3)
  assert.throws(()=>validate(proof,reference,pair,2),/stream/)
  for(const edit of [
    p=>p[1].combat++,p=>p[0].terrain='other',p=>p[1].events[2].stage='rear',
    p=>p[0].trace[1][2].x++,p=>p[1].events[3].offset=2
  ]){
    const other=structuredClone(pair)
    edit(other)
    assert.throws(()=>validate(proof,reference,other,3))
  }
  pair[0].trace[1][2].x++
  pair[0].hash=traceHash(pair[0].trace)
  assert.throws(()=>validate(proof,reference,pair,3),/before the secondary/)
  assert.equal(branch([pair[0],pair[0]],0),null)
})
test('Selected wins stay out of the sensitivity counts and equal local orders need not share a prefix',()=>{
  const rows=[0,1,2,3].map(stream=>{
    const {proof,reference,pair}=setup(stream)
    return validate(proof,reference,pair,stream)
  })
  rows[1].change.prefix='different'
  rows[1].first.win=true
  rows[2].tandem.win=false
  rows[3].first.win=true
  rows[3].tandem.win=false
  rows[3].shield.action.y++
  assert.deepEqual(contrast(rows),{pairs:3,first:2,tandem:1,gained:0,lost:1,both:1,neither:1,
    changed:3,shield:3,sameRound:3,sameActions:3,sameBranch:2,sameFollow:1})
  rows[3].combat=rows[2].combat
  assert.throws(()=>contrast(rows))
})
test('Sealed 6-36 pairs retain the selected fingerprint separately from the eight fresh sequences',async t=>{
  if(!existsSync(join(dir,'summary.json')))return t.skip('Optional hard training archive')
  const {rows,summary}=await run({verify:true})
  assert.deepEqual(rows.map(t=>t.stream),[0,1,2,3,4,5,6,7,8])
  assert.equal(summary.shifted.pairs,8)
  assert.equal(summary.selected.change.offset,222)
  assert.equal(summary.selected.change.round,15)
  assert.equal(summary.selected.shield.offset,223)
  assert.equal(summary.selected.first.win,false)
  assert.equal(summary.selected.tandem.win,true)
})
