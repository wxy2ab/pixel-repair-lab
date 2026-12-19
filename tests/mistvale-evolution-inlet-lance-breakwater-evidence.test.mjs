import test from 'node:test'
import assert from 'node:assert/strict'
import {setPriority,constants} from 'node:os'
import {audit,count,divergence,target} from '../scripts/mistvale-evolution-inlet-lance-breakwater-evidence.mjs'

setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
const eq=assert.deepEqual

test('only eligible seats with all five actual failures enter the search',()=>{
  const y={win:false,winner:0,timeout:false}
  const outcomes={base:y,line:y,guild:y,caravan:y,foundry:{win:false,winner:null,timeout:true}}
  const t={seat:1,choices:{both:'guild'},outcomes}
  eq(target(t),true)
  eq(target({...t,choices:{}}),false)
  eq(target({...t,outcomes:{...outcomes,foundry:{win:true,winner:1,timeout:false}}}),false)
  assert.throws(()=>target({...t,outcomes:{...outcomes,base:{...y,win:true}}}))
  const {guild,...missing}=outcomes
  assert.throws(()=>target({...t,outcomes:missing}))
})

test('actual divergence must be a command of the substituted physical seat',()=>{
  const a={combat:0,terrain:'a',repairs:[],trace:[[0,5,{kind:'end'}],[1,6,{kind:'end'}]]}
  const b={...a,trace:[a.trace[0],[1,6,{kind:'move'}]]}
  eq(divergence(a,b,1),{offset:1,round:6,prior:{kind:'end'},action:{kind:'move'}})
  assert.throws(()=>divergence(a,b,0))
  for(const change of [{combat:1},{terrain:'b'},{repairs:[{}]},{trace:[a.trace[0]]},
    {trace:a.trace},{trace:[a.trace[0],[1,7,{kind:'move'}]]}])
    assert.throws(()=>divergence(a,{...b,...change},1))
})

test('aliases collapse per seat and only the actual keep prefix determines the R5 cutoff',()=>{
  const a={i:10,seat:0,changed:true,win:true,hash:'a',diff:{round:16},fromKeep:{round:5}}
  const b={...a,seat:1,hash:'b',fromKeep:{round:6}}
  const c={...a,i:11,changed:false,win:false}
  eq(count([a,a,b,{...b,hash:'c'},c]),{matched:3,changed:2,won:2,winningTraces:3,fromKeepAfterR5:1})
})

test('closed SEARCH records reproduce all counterexamples without launching a game',()=>{
  const {summary:s,wins}=audit()
  eq([s.seats,s.maps,s.grid,s.series],[258,182,99,159])
  eq(s.total,{matched:92,changed:88,won:31,winningTraces:57,fromKeepAfterR5:24})
  eq([s.rallyControl.matched,s.rallyControl.changed,s.rallyControl.won,s.includingControl.matched],[99,2,0,101])
  eq([s.sources.contact.won,s.sources.tide.won,s.sources.ferry.won,s.sources.unwon.won],[17,2,9,2])
  eq([s.scope.grid.won,s.scope.series.won,s.strictlyAfterR5.won],[29,2,29])
  const q=wins.find(t=>t.name==='tide'&&t.i===7388&&t.seat===3)
  eq([q.diff.round,q.diff.offset,q.diff.action.order],[13,859,'charge'])
  assert.ok(wins.every(t=>t.link.length===64&&t.file.endsWith('.json.gz')&&t.hash.length===64))
  console.log('Including Rally',s.includingControl)
})
