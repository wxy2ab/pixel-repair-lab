import test from 'node:test'
import assert from 'node:assert/strict'
import {digest} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {merge,checkpoint,pending,schedule} from '../scripts/mistvale-evolution-relief-ledger.mjs'

const score=(seat,win,rounds=20,losses=5)=>({winner:win?seat:1-seat,win,rounds,losses,timeout:false,
  actions:rounds*10,hash:digest([seat,win,rounds,losses])})
const seat=(seat,win=false)=>({seat,players:2,terrain:'same',i:5,index:10,previous:score(seat,false),
  score:score(seat,win),arm:'staged',witnessed:win?{link:'old'}:null})
const win=(t,r=20,l=5)=>({job:{...t,split:'search',rival:'v1312'},pass:2,n:401,
  witness:{score:score(t.seat,true,r,l),arm:'press',witnessed:{link:'new'}}})
test('archive both seats independently, preserve prior benchmark, prefer faster wins',()=>{
  const a=seat(0),b=seat(1,true),before=structuredClone([a,b])
  const result=merge([a,b],[win(a),win(b,19,10)])
  assert.deepEqual([a,b],before)
  assert.deepEqual(result.added.map(t=>t.newWin),[true,false])
  assert.deepEqual([result.fresh,result.refinements,result.kept.length],[1,1,0])
  assert.deepEqual(result.rows.map(t=>t.previous),before.map(t=>t.previous))
  assert.equal(result.rows[1].score.rounds,19)
})
test('break ties on lower casualties, keep old equivalent or slower traces',()=>{
  const t=seat(0,true)
  const r=merge([t],[win(t,20,4)])
  assert.equal(r.rows[0].witnessed.link,'new')
  assert.equal(r.fresh,0)
  for(const [rounds,losses] of [[20,5],[20,6],[21,0]]){
    const k=merge([t],[win(t,rounds,losses)])
    assert.deepEqual(k.rows,[t])
    assert.equal(k.kept.length,1)
  }
})
test('reject duplicate seats, foreign tasks, timeouts and missing witnesses',()=>{
  const a=seat(0),w=win(a)
  assert.throws(()=>merge([a,a],[]))
  assert.throws(()=>merge([a],[w,w]))
  for(const patch of [{split:'other'},{rival:'shared'},{terrain:'another'},{index:11},{i:6},{players:4}]){
    assert.throws(()=>merge([a],[{...w,job:{...w.job,...patch}}]))
  }
  for(const patch of [{timeout:true},{winner:1},{win:false}]){
    assert.throws(()=>merge([a],[{...w,witness:{...w.witness,score:{...w.witness.score,...patch}}}]))
  }
  assert.throws(()=>merge([a],[{...w,witness:{...w.witness,witnessed:null}}]))
})
test('second pass covers exactly the first unresolved seats in original order',()=>{
  const jobs=[seat(0),seat(1)]
  const attempts=jobs.map(({seat:s})=>({id:'5/'+s,pass:1,score:score(s,s===1)}))
  const first={attempts,wins:[{id:'5/1'}]}
  assert.deepEqual(schedule(jobs,first).map(t=>[t.job.seat,t.pass]),[[0,1],[1,1],[0,2]])
  assert.throws(()=>schedule(jobs,{...first,wins:[]}))
  assert.throws(()=>schedule(jobs.toReversed(),first))
  const hash=checkpoint(attempts,'key',1,{},first.wins).hash
  attempts[0].score.losses++
  assert.notEqual(checkpoint(attempts,'key',1,{},first.wins).hash,hash)
})
test('follow only sealed, scoped receipts, ordering final pass after any checkpoints',()=>{
  const files=['pass-1.json','checkpoint-300.json','checkpoint-420.json','checkpoint-416.json.12.tmp',
    'checkpoint-404.json','checkpoint-400.json','checkpoint-500.json','pass-2.json']
  assert.deepEqual(pending(files,0,488),[400,404,420,'pass-2'])
  assert.deepEqual(pending(files,420,488),['pass-2'])
  assert.deepEqual(pending(['checkpoint-460.json.999.tmp','pass-2.json.tmp'],420,488),[])
})
