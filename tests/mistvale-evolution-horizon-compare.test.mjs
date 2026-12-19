import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {read} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {home} from '../scripts/mistvale-evolution-horizon-games.mjs'
import {compare,coverage,oldTrials} from '../scripts/mistvale-evolution-horizon-compare.mjs'

test('count each loss once and separate an empty slate from a failed one',()=>{
  const lost={win:false},won={win:true},single={win:true,changes:[{}]}
  const multi={win:true,changes:[{},{}]}
  const rows=[
    {original:lost,old:[],horizon:[single]},
    {original:lost,old:[lost,lost],horizon:[multi,multi]},
    {original:lost,old:[won,won],horizon:[multi]},
    {original:lost,old:[won],horizon:[]},
    {original:lost,old:[lost],horizon:[lost]},
    {original:lost,old:[lost],horizon:[single,multi]},
    {original:won,old:[won],horizon:[multi]}
  ]
  assert.deepEqual(coverage(rows),{
    seats:7,failed:6,oldOffered:5,horizonOffered:5,old:2,horizon:4,both:1,
    oldOnly:1,horizonOnly:3,afterOldMiss:2,withoutOldOption:1,twoOrMoreEdits:3,
    multiExclusive:1,neither:1
  })
})

test('refuse fractional, empty or out of range rotations before reading an archive',()=>{
  for(const n of [0,0.5,25,NaN])assert.throws(()=>compare(n),/finished blocks/)
})

const file=join(home,'block-0.json')
const skip=!existsSync(file)&&'Training archive is optional'
test('frozen forecast ignores the horizon outcomes and binds old results to the correct seat',{skip},()=>{
  const {rows}=read(file),r=rows[0]
  const hidden={...r,get results(){throw Error('Outcome accessed')}}
  const order=oldTrials(hidden,0)
  assert.deepEqual(order.map(t=>[t.arm,t.win]),[
    ['duo',false],['hero',true],['trio',true],['formation',true]
  ])
  for(const t of order){
    assert.ok(t.actions>t.offset&&t.issued<=t.planned&&Number.isFinite(t.estimated))
    assert.equal(t.win,t.winner===r.seat)
    for(const value of [t.hash,t.link,t.input])assert.match(value,/^[a-f0-9]{64}$/)
  }
  assert.deepEqual(oldTrials(rows.find(t=>t.original.win),0),[])
  assert.throws(()=>oldTrials(r,1),/outside requested/)
  assert.throws(()=>oldTrials({...r,seat:1},0))
  assert.throws(()=>oldTrials({...r,terrain:'changed'},0))
  assert.throws(()=>oldTrials({...r,original:{...r.original,hash:'changed'}},0))
})

test('real block counts only executed arms and charges repeated logs in full',{skip},()=>{
  const {coverage:c,old,horizon}=compare(1)
  assert.deepEqual([c.failed,c.old,c.horizon,c.afterOldMiss,c.withoutOldOption],[6,2,3,1,0])
  assert.equal(c.seats,c.failed+3)
  assert.equal(old.games,29)
  assert.equal(horizon.games,58)
  assert.equal(old.repeatedTrace,0)
  assert.equal(horizon.repeatedTrace,1)
  assert.equal(horizon.repeatedCommands,1883)
  assert.equal(horizon.overlapWithOld.sameTrace,1)
  for(const v of [old,horizon]){
    const types=Object.values(v.byArm)
    assert.equal(v.games,types.reduce((n,t)=>n+t.games,0))
    assert.equal(v.games,v.edits[1]+v.edits[2]+v.edits[3])
    assert.equal(types.reduce((n,t)=>n+t.edits,0),v.edits[1]+2*v.edits[2]+3*v.edits[3])
  }
})
