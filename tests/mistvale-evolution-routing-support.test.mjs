import assert from 'node:assert/strict'
import test from 'node:test'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {digest} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {compress} from '../scripts/mistvale-evolution-jobs.mjs'
import {traceHash} from '../scripts/mistvale-evolution-rescue.mjs'
import {inspect,review,summarize,prepare} from '../scripts/mistvale-evolution-routing-support.mjs'

function fixture({casts=1,quiet=false}={}){
  const row={i:2,seat:1,terrain:'terrain',rival:'champion',config:{mode:'war',races:['a','b']}}
  const end={kind:'end'}
  const events=Array.from({length:casts},(_,j)=>({
    offset:j+3,round:1,quiet,action:{kind:'skill',skill:'guard',id:4+j,target:7}
  }))
  function game(list){
    const win=list.length>0
    const trace=[[0,1,{kind:'move',id:1}],[0,1,end],[1,1,{kind:'recruit'}],
      ...list.map(e=>[1,e.round,e.action]),[1,1,end],[0,2,end]]
    const result={winner:win?1:0,reason:'expedition',rounds:2,commands:[3,2+list.length],losses:[1,1]}
    return {combat:1095,terrain:row.terrain,trace,hash:traceHash(trace),win,result}
  }
  const base={...game([]),menus:[{choice:0}]}
  const other=structuredClone({...game(events),events})
  return {row,base,other}
}
test('Only the designated seat may insert support immediately before an end',()=>{
  const {row,base,other}=fixture({casts:2})
  const result=inspect(row,base,other,false)
  assert.equal(result.casts,2)
  assert.equal(result.first.offset,3)
  assert.equal(result.results.support.actions,result.results.base.actions+2)
  assert.equal(result.results.base.win,false)
  assert.equal(result.results.support.win,true)
  const q=fixture({quiet:true})
  assert.equal(inspect(q.row,q.base,q.other).quietCasts,1)
  assert.throws(()=>inspect(q.row,q.base,q.other,false))
  for(const options of [{casts:2,quiet:true},{casts:3}]){
    const t=fixture(options)
    assert.throws(()=>inspect(t.row,t.base,t.other))
  }
})
test('An untriggered game must reproduce the entire control and the same terminal state',()=>{
  const {row,base,other}=fixture({casts:0})
  assert.equal(inspect(row,base,other).first,null)
  other.result.losses[1]++
  assert.throws(()=>inspect(row,base,other),/Outcome changed/)
  other.result.losses[1]--
  other.trace.at(-1)[2]={kind:'attack'}
  other.hash=traceHash(other.trace)
  assert.throws(()=>inspect(row,base,other),/Commands changed/)
})
test('A recomputed command hash cannot conceal prefix, stream, seat or callback corruption',()=>{
  for(const change of [
    g=>g.combat++,g=>g.terrain='other',g=>g.win=false,g=>g.result.commands[1]++,
    g=>g.events[0].offset++,g=>g.events[0].round++,g=>g.events.splice(0,1),
    g=>g.trace[0][2].id++,g=>g.trace[3][0]=0,g=>g.trace[5][2]={kind:'move'},
    g=>g.events[1].action.id=g.events[0].action.id,
    g=>g.events[1].action={...g.events[1].action,target:6}
  ]){
    const {row,base,other}=fixture({casts:2})
    change(other)
    other.hash=traceHash(other.trace)
    assert.throws(()=>inspect(row,base,other))
  }
  const {row,base,other}=fixture()
  base.trace[3][2]={kind:'move'}
  base.hash=traceHash(base.trace)
  assert.throws(()=>inspect(row,base,other),/first divergence/)
})
test('Compressed games bind both the exact treatment configuration and the control link',t=>{
  const dir=mkdtempSync(join(tmpdir(),'routing-support-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const {row,base,other:game}=fixture()
  const task={stage:7,i:row.i,origin:'frozen'}
  const env={config:{quiet:true},key:'experiment',file:()=>join(dir,'game.json.gz'),
    original:()=>({proof:{row},base,reference:'control'})}
  function put(reference,key=env.key){
    const data={game,reference}
    compress(env.file(),{data,link:digest([key,task,data])})
  }
  put('control')
  assert.equal(review(env,task).casts,1)
  assert.throws(()=>review(env,{...task,origin:'other'}))
  put('unrelated')
  assert.throws(()=>review(env,task))
  put('control','other experiment')
  assert.throws(()=>review(env,task))
})
test('Complete rotations cluster by physical map and preserve the denominator for unchanged games',()=>{
  const {row,base,other}=fixture()
  const changed=inspect(row,base,other)
  const {base:a,support:b}=changed.results
  const rows=[0,1].flatMap(i=>[0,1].map(seat=>({
    ...changed,i,terrain:'board-'+i,seat,results:seat?{base:a,support:b}:{base:b,support:a}
  })))
  const report=summarize(rows,true)
  assert.deepEqual(report,summarize([...rows].reverse(),true))
  assert.equal(report.all.maps,2)
  assert.equal(report.all.games,4)
  assert.equal(report.all.gained,2)
  assert.equal(report.all.lost,2)
  assert.equal(report.all.changed,4)
  assert.deepEqual(report.all.ci95PP,[0,0])
  assert.throws(()=>summarize(rows.slice(1),true),/Incomplete/)
  assert.throws(()=>summarize([rows[0],rows[0]],true),/Repeated seat/)
  assert.throws(()=>summarize(rows,false),/Incomplete/)
  const t=fixture({casts:0})
  const river=summarize([rows[1],inspect(t.row,t.base,t.other)],false)
  assert.equal(river.all.games,2)
  assert.equal(river.all.changed,1)
  assert.equal(river.byPlayers[2].deltaPP,50)
  assert.equal(river.all.arms.support.winRate,.5)
  assert.throws(()=>prepare('final',0))
  assert.throws(()=>prepare('river',6))
})
