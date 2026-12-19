import test from 'node:test'
import assert from 'node:assert/strict'
import {coverSight} from '../scripts/mistvale-evolution-inlet-sight.mjs'
import {unreachable,redirectPlan,totals,append} from '../scripts/mistvale-evolution-inlet-resume.mjs'

test('Public rays are scoped to one decision, including exceptions and re-exploration',()=>{
  const events=[]
  const M={
    mapOf:s=>({tiles:[s.row],w:3,h:1}),explored:(s,p)=>s.known||p.x!==1,
    distance:(a,b)=>Math.abs(a.x-b.x),sight:(_s,_a,_b,tiles)=>tiles[0][1]!== 'm',
    preview:()=>({hit:true}),inReach:()=>true,targets:()=>[2,3]
  }
  const saved={...M},s={seat:0,round:1,fog:true,row:'...',units:[{id:1,x:0},{id:2,x:2},{id:3,x:1}]}
  let closed=0
  const observer=coverSight(M,{wrap:f=>f,close:()=>closed++},e=>events.push(e))
  const read=v=>[M.preview(v,1,2),M.inReach(v,...v.units),M.targets(v,1)]
  const hidden=[null,false,[3]],clear=[{hit:true},true,[2,3]]
  const turn=observer.wrap(v=>{
    assert.deepEqual(read(v),hidden)
    return {next:read}
  })(s)
  assert.deepEqual(turn.next({...s,row:'.m.'}),hidden)
  assert.deepEqual(turn.next({...s,known:true}),clear)
  assert.deepEqual(turn.next({...s,fog:false}),clear)
  assert.equal(events.length,6)
  assert.throws(()=>observer.wrap(()=>{throw Error('abort')})(s),/abort/)
  assert.deepEqual(read(s),clear)
  observer.close()
  assert.deepEqual(M,saved)
  assert.equal(closed,1)
})
test('A negative gate only releases conditional branches on an identical multiplayer prefix',()=>{
  const t={players:3,trials:['stores','wheel','selector'],active:'prior',results:{prior:{win:false}}}
  const rank={3:{false:['stores','reserve','early']}}
  assert.deepEqual(redirectPlan(t,false,rank),['stores','reserve','early'])
  for(const [active,n,gate] of [['prior',2,false],['prior',4,true],['prior',3,null],['wheel',3,false]]){
    assert.equal(unreachable(active,n,gate,'wheel'),false)
    assert.deepEqual(redirectPlan({...t,active,players:n},gate,{}),t.trials)
  }
  assert.ok(unreachable('prior',4,false,'chase'))
  for(const arm of ['prior','early','stores'])assert.equal(unreachable('prior',3,false,arm),false)
})
test('Reused trials and paid replacements never retroactively improve the player',()=>{
  const result=(hash,win=false)=>({hash,win,losses:2,rounds:7,timeout:false})
  const rows=[0,1,2].map(seat=>{
    const base=result('base',seat===0),prior=result('prior',seat===0)
    return {i:1,players:3,seat,ref:'prior',calendar:'wheel',active:'prior',trials:['wheel','chase'],
      aliases:['wheel','chase'],links:{base:'b',prior:'p',wheel:'p',chase:'p'},routes:['early','stores'],
      results:{base,prior,wheel:prior,chase:prior},extraLinks:{early:'e',stores:'s'},
      extra:{early:result('e',seat===1),stores:{...result('s',seat===0),losses:1}}}
  })
  const r=totals(rows)
  assert.deepEqual([r.games,r.reused,r.replacements,r.newTraces],[10,6,6,6])
  assert.deepEqual([r.control.all.arms.player.wins,r.control.allTries,r.rescued,r.improvedWin,r.added,r.unsolved],[1,0,1,1,2,1])
  const run={history:[],extra:[]}
  append(run,rows)
  assert.equal(run.extra.length,3)
  assert.equal(run.history[1].results.prior.win,false)
  assert.equal(run.extra[1].extra.early.win,true)
})
