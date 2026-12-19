import test from 'node:test'
import assert from 'node:assert/strict'
import {advance,validate,paired,snapshot} from '../scripts/mistvale-evolution-harbor-river-cycle.mjs'
import {bind,select,step,initial} from '../scripts/mistvale-evolution-harbor-river-policy.mjs'
import {settle,supervise} from '../scripts/mistvale-evolution-harbor-river-guard.mjs'
import {driver,pairs} from '../scripts/mistvale-evolution-harbor-river-games.mjs'
import {consensus,compatible,player} from '../scripts/mistvale-evolution-harbor-river-stream.mjs'
import {divergence} from '../scripts/mistvale-evolution-harbor-river-signals.mjs'

const hex=i=>i.toString(16).padStart(64,'0')
function data(index,net=1){
  const rows=[]
  for(const players of [2,3,4]){
    for(let j=0;j<12;j++){
      const i=100*index+players*12+j
      for(let seat=0;seat<players;seat++){
        const value=id=>({win:seat===0&&Math.sign(net)===id,timeout:false,hash:hex(id+1)})
        rows.push({i,terrain:hex(i),players,seat,base:value(-1),shared:value(1)})
      }
    }
  }
  return {rows,key:hex(index)}
}
const turn=(state,index,net=1,domain='old')=>advance(state,domain,'shared',index,()=>data(index,net))
test('two disjoint windows; activation and rollback only affect future batches',()=>{
  let memory
  const steps=[]
  for(let j=0;j<4;j++){
    const t=turn(memory,j)
    assert.equal(t.audit.route.net,0)
    assert.equal(t.audit.events[4].mode,'base')
    memory=t.next
    steps.push(t.audit)
  }
  assert.equal(memory.cells[4].phase,'active')
  const good=turn(memory,4,1),bad=turn(memory,4,-1)
  assert.deepEqual(good.audit.policy,bad.audit.policy)
  assert.equal(bad.audit.route.net,-36)
  assert.equal(bad.next.cells[3].phase,'cooldown')
  const rest=turn(bad.next,5)
  assert.equal(rest.next.cells[3].phase,'shadow')
  assert.equal(rest.audit.route.net,0)
  const guarded=supervise([...steps,bad.audit,rest.audit])
  assert.equal(guarded.all.net,-36)
  assert.equal(guarded.all.base,36)
  assert.equal(guarded.policy.routes[3],'base')
  const moved=turn(memory,43,1,'new')
  assert.equal(moved.audit.shift,true)
  assert.equal(moved.audit.route.net,0)
  assert.equal(moved.next.cells[3].block.length,1)
  assert.equal(snapshot(memory,'old','staged').shift,true)
  assert.throws(()=>turn(memory,5),/Batch gap/)
})
test('one vote per terrain; incomplete or contradictory labels cannot enter the stream',()=>{
  const {rows}=data(0)
  const seen=new Set()
  const score=paired(rows)
  assert.deepEqual([score.maps,score.seats,score.net,score.positive,score.negative],[36,108,36,36,0])
  assert.throws(()=>validate(rows.slice(1),seen,['base','shared']),/rotation/)
  advance(null,'old','shared',0,()=>data(0),seen)
  assert.throws(()=>validate(rows,seen,['base','shared']),/Reused/)
  rows[0].shared.hash=rows[0].base.hash
  assert.throws(()=>validate(rows,new Set(),['base','shared']))
})
test('two smaller timeout regressions trigger cumulative veto, cooldown, and disjoint requalification',()=>{
  const decision=(extraTimeouts)=>({mode:'shared',score:{changed:6,maps:12,positive:3,negative:0,net:3,extraTimeouts}})
  let b=settle({veto:false,timeoutDebt:0},decision(2))
  assert.equal(b.veto,false)
  b=settle(b,decision(2))
  assert.equal(b.veto,true)
  for(let i=0;i<4;i++){
    b=settle(b,decision(-1))
    assert.equal(b.veto,true)
  }
  assert.equal(settle(b,decision(0)).veto,false)
  const insufficient={...decision(0).score,changed:0}
  assert.equal(step(step(initial(),insufficient).state,insufficient).reason,'reject')
})
test('route is bound once, fails closed on opponent mismatch, shares no memory between games',()=>{
  const policy={domain:'D',routes:{2:'shared',3:'staged'}}
  const drivers={base:()=>0,shared:()=>1,staged:()=>2}
  const a=bind(policy,'D',drivers)
  assert.equal(a({gold:[0,1]}),1)
  assert.equal(a({gold:[0,1,2]}),1)
  assert.equal(bind(policy,'D',drivers)({gold:[0,1,2]}),2)
  assert.equal(bind(policy,'other',drivers)({gold:[0,1]}),0)
  assert.equal(select(policy,'D',4),'base')
  const M={v1313Turn:(_v,m)=>m.memory.n=(m.memory.n||0)+1}
  const v={gold:[0,0]},first=driver('base','D')(M,{})
  assert.deepEqual([first(v),first(v),driver('base','D')(M,{ })(v)],[1,2,1])
  assert.equal(driver('shared','D')(M,{fallback:()=>9})(v),9)
})
test('the identical all-staged game contributes each physical seat once, with exact combat stream',()=>{
  const db={plan:{maps:[{i:0,terrain:hex(17),config:{races:[1,2]}}]},
    jobs:[{i:0,seat:null,arm:'staged'},...[0,1].flatMap(seat=>['base','shared'].map(arm=>({i:0,seat,arm})))]}
  const scores=db.jobs.map((job,i)=>({...job,combat:17,winner:1,timeout:false,hash:hex(i)}))
  const rows=pairs(db,scores)
  assert.deepEqual(rows.map(t=>t.staged.win),[false,true])
  assert.equal(rows[0].staged.hash,rows[1].staged.hash)
  scores[0].combat=42
  assert.throws(()=>pairs(db,scores))
  assert.throws(()=>pairs(db,scores.slice(1)))
})
test('when both separately qualify there is no arbitrary winner; incompatibility preserves raw model',()=>{
  const a={domain:'D',routes:{2:'shared',3:'base',4:'shared'}}
  const b={domain:'D',routes:{2:'base',3:'staged',4:'staged'}}
  const pack=consensus(a,b)
  assert.deepEqual(pack,{domain:'D',routes:{2:'shared',3:'staged',4:'base'},conflicts:[4]})
  assert.throws(()=>consensus(a,{...b,domain:'changed'}))
  const champion={heads:{custom:true}}
  assert.equal(compatible(pack,{domain:'D',champion}),false)
  const fn=player({v1313Turn:(v,m)=>m.weights},pack,{champion,domain:'unknown'})
  assert.equal(fn({}),champion)
})
test('a pair must match through the first change by the tested physical seat',()=>{
  const a={hash:'x',terrain:'t',combat:0,result:{winner:0},trace:[[0,1,{kind:'end'}],[1,1,{kind:'move'}]]}
  const b={...a,hash:'y',trace:[a.trace[0],[1,1,{kind:'hireHero'}]]}
  assert.deepEqual(divergence(a,b,1),{offset:1,round:1,from:{kind:'move'},to:{kind:'hireHero'}})
  assert.equal(divergence(a,a,0),null)
  assert.throws(()=>divergence(a,b,0))
  assert.throws(()=>divergence(a,{...a,result:{winner:1}},0))
  assert.throws(()=>divergence(a,{...b,combat:3},1))
})
