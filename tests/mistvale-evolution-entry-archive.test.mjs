import test from 'node:test'
import assert from 'node:assert/strict'
import {digest} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {traceHash} from '../scripts/mistvale-evolution-rescue.mjs'
import {check} from '../scripts/mistvale-evolution-rendezvous-play.mjs'
import {record} from '../scripts/mistvale-evolution-march-archive.mjs'
import {checkedBook,indexAttempt,merge,verifyWin} from '../scripts/mistvale-evolution-entry-archive.mjs'

function fixture(){
  const mode='entry'
  function play(action,winner){
    const trace=[[0,1,action]]
    return {trace,hash:traceHash(trace),events:[{offset:0,round:1,action,stage:'first',opening:true}],
      combat:17,terrain:'land',result:{winner,commands:[1,0],rounds:1,losses:[0,0],reason:'expedition'}}
  }
  const base=play({kind:'end'},1),data=play({kind:'move',id:1,x:2,y:3},0)
  const job={id:'a',j:0,key:'job',file:'game',base,
    proof:{row:{config:{races:[0,1]},terrain:'land',seat:0,rival:'champion'}}}
  const control=check(job,base),trial=check(job,data)
  const row={id:'a',j:0,seat:0,players:2,terrain:'land',link:digest([job.key,data]),results:{control,trial}}
  const origin={mode,source:row.link},link=digest([origin,data])
  const win={...record(job,mode,'saved',data,link,trial),origin}
  return {job,win,row,mode,control,data,copy:{origin,data,link}}
}
test('validate the complete trajectory, matching seat, result, orders and provenance',()=>{
  const {job,copy,win,row,mode,data,control}=fixture()
  const attempt=indexAttempt(mode,job,control,row,{row,data})
  assert.equal(attempt.link,row.link)
  assert.deepEqual(attempt.result,win.result)
  verifyWin(job,win,copy)
  for(const change of [
    t=>t.copy.data.trace[0][2].x++,
    t=>t.job.proof.row.seat++,
    t=>t.copy.data.result.winner++,
    t=>t.win.result.losses++,
    t=>t.win.fork.offset++,
    t=>t.win.origin.source='other'
  ]){
    const f=fixture()
    change(f)
    assert.throws(()=>verifyWin(f.job,f.win,f.copy),assert.AssertionError)
  }
})
test('altered assignment or control is rejected even if the trial still wins',()=>{
  const {job,row,mode,data,control}=fixture()
  assert.throws(()=>indexAttempt(mode,job,{...control,hash:'different'},row,{row,data}),assert.AssertionError)
  assert.throws(()=>indexAttempt(mode,{...job,j:1},control,row,{row,data}),assert.AssertionError)
  data.trace[0][2].y++
  assert.throws(()=>indexAttempt(mode,job,control,row,{row,data}),assert.AssertionError)
})
function ranking(){
  const {win}=fixture()
  const prior={ids:['a','b','c'],remaining:['b','c'],training:{total:3,after:1},best:[win]}
  const modes=['x','y'],extra=[],attempts=[]
  for(const mode of modes)for(const [j,id] of prior.ids.entries()){
    const hit={...win,id,mode,orders:[{}],result:{...win.result,win:id!=='c',rounds:id==='b'?3:1}}
    if(hit.result.win)extra.push(hit)
    attempts.push({...hit,j,link:hit.origin.source,orders:hit.orders.length})
  }
  return {prior,extra,attempts,modes}
}
test('keep superseded and failed attempts without double-counting victories',()=>{
  const {prior,extra,attempts,modes}=ranking()
  const t=merge(prior,attempts,extra,modes)
  assert.equal(t.best[0],prior.best[0])
  assert.equal(t.best[1].mode,'x')
  assert.deepEqual(t.training,{total:3,before:1,after:2})
  assert.deepEqual(t.added,['b'])
  assert.deepEqual(t.remaining,['c'])
  assert.deepEqual(t.improved,[])
  assert.throws(()=>merge(prior,attempts.slice(0,-1),extra,modes),assert.AssertionError)
  assert.throws(()=>merge(prior,attempts,extra.slice(1),modes),assert.AssertionError)
  assert.throws(()=>merge(prior,attempts.toReversed(),extra,modes),assert.AssertionError)
})
test('rounds, losses and then intervention count determine the improved proof',()=>{
  const {prior,extra,attempts,modes}=ranking()
  prior.best[0].result.rounds=2
  extra[0].result.losses=2
  assert.equal(merge(prior,attempts,extra,modes).best[0].mode,'y')
  extra[0].result.losses=0
  extra[2].orders.push({})
  attempts[3].orders++
  const merged=merge(prior,attempts,extra,modes)
  assert.equal(merged.best[0].mode,'x')
  assert.deepEqual(merged.improved,['a'])
  const key=digest({ids:prior.ids,...merged})
  checkedBook(key,{key,ids:prior.ids,...merged})
  assert.throws(()=>checkedBook(key,{key,ids:prior.ids,...merged,remaining:[]}),assert.AssertionError)
})
