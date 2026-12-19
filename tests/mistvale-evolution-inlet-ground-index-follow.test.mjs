import test from 'node:test'
import assert from 'node:assert/strict'
import {advanced,complete,follow,validateCut,continuity,snapshot,initial,journal} from '../scripts/mistvale-evolution-inlet-ground-index-follow.mjs'
import {get,digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'

const first={maps:14,closed:7,rescue:6,playFinal:false,rescueFinal:false}
const rescue={...first,rescue:7}
const all={maps:24,closed:12,rescue:12,playFinal:true,rescueFinal:true}
const state=cut=>({data:{summary:{cut}}})
const unexpected=()=>assert.fail('unexpected writer, poll or replay')

test('a seal or a producer summary can advance without another closed map',()=>{
  assert.equal(advanced(first,{...first}),false)
  assert.equal(advanced(first,rescue),true)
  assert.equal(advanced(first,{...first,maps:15}),true)
  assert.equal(advanced({...first,maps:16},{...first,maps:16,closed:8}),true)
  assert.equal(advanced({...all,rescueFinal:false},all),true)
  for(const k of ['playFinal','rescueFinal'])assert.equal(complete({...all,[k]:false}),false)
  assert.equal(complete(all),true)
  assert.throws(()=>advanced(rescue,first))
  assert.throws(()=>advanced(all,{...all,playFinal:false}))
  for(const patch of [{maps:25},{maps:16.5},{rescue:8},{closed:6,rescue:5},{maps:17},
    {playFinal:true},{rescueFinal:true},{playFinal:'false'},{extra:1}])assert.throws(()=>validateCut({...first,...patch}))
})

test('idle polls never replay, and sealing closes the loop once, after both summaries',async()=>{
  const queue=[first,first,rescue,rescue,{...all,rescueFinal:false},all]
  const appended=[],sealed=[]
  let sleeps=0
  const result=await follow(state(first),{
    capture:()=>queue.shift(),stop:()=>false,wait:()=>sleeps++,
    append:(_,cut)=>{appended.push(cut);return state(cut)},
    seal:t=>sealed.push(t.data.summary.cut)
  })
  assert.equal(result,'complete')
  assert.deepEqual(appended,[rescue,{...all,rescueFinal:false},all])
  assert.deepEqual(sealed,[all])
  assert.equal(sleeps,5)
})

test('an interruption resumes before the footer, or returns immediately after it',async()=>{
  const io={stop:unexpected,capture:unexpected,wait:unexpected,append:unexpected,seal:unexpected}
  let calls=0
  assert.equal(await follow(state(all),{...io,seal:()=>calls++}),'complete')
  assert.equal(calls,1)
  assert.equal(await follow({...state(all),done:true},io),'complete')
  assert.equal(await follow(state(first),{...io,stop:()=>true}),'paused')
  assert.equal(await follow(state(first),{...io,once:true,stop:()=>false,capture:()=>first}),'checked')
  await assert.rejects(follow(state(first),{...io,stop:()=>false,capture:()=>rescue,
    append(){throw Error('invalid link')}}),/invalid link/)
})

test('the designated-seat anchor includes both intercept wins, rollback and substitutions fail',()=>{
  const saved=snapshot(initial)
  assert.deepEqual(saved.summary.cut,first)
  assert.equal(saved.records[2].traces.filter(t=>t.win).length,2)
  assert.throws(()=>snapshot('../other'))
  assert.throws(()=>continuity(saved,saved))
  const next=structuredClone(saved)
  next.plan.cut={...first,maps:15}
  next.records[2].attempts[0].link='broken'
  assert.throws(()=>continuity(saved,next))
  next.records[2]=saved.records[2]
  next.signals[0].x.cash++
  assert.throws(()=>continuity(saved,next))
})

test('the first live checkpoint retained all earlier evidence and advanced both queues',()=>{
  const entry=get(journal,'step-1')
  assert.equal(entry.parent,initial)
  assert.equal(digest(entry),'415ed87d43158fdca1df3a28cbe6a4929ab14710e5fe4bad2b033e06d55c65d0')
  const a=snapshot(initial),b=snapshot(entry.key)
  continuity(a,b)
  assert.deepEqual(entry.cut,b.plan.cut)
  assert.deepEqual(entry.totals,b.summary.totals)
  assert.deepEqual(entry.cut,{...first,maps:16,closed:8,rescue:7})
})
