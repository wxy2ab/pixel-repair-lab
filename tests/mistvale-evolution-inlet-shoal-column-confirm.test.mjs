import test from 'node:test'
import assert from 'node:assert/strict'
import {setPriority,constants} from 'node:os'
setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
const {get,digest}=await import('../scripts/mistvale-evolution-inlet-purse-data.mjs')
const {schedule:original}=await import('../scripts/mistvale-evolution-inlet-shoal-column.mjs')
const {root,schedule,run}=await import('../scripts/mistvale-evolution-inlet-shoal-column-confirm.mjs')
const {pairs}=await import('../scripts/mistvale-evolution-inlet-shoal-column-confirm-audit.mjs')
const eq=assert.deepEqual
test('paired sign check uses whole maps and preserves seat swaps as ties',()=>{
  const row=(i,seat,b,w)=>({i,seat,base:{win:b},column:{y:{win:w}}})
  const draw=[row(1,0,true,false),row(1,1,false,true)]
  const wins=[2,3,4].flatMap(i=>[row(i,0,true,true),row(i,1,false,true)])
  eq(pairs(draw,'column'),{gains:[],losses:[],swapped:[1],same:[],nonTies:0,twoSidedSign:1})
  eq(pairs([...draw,...wins],'column').twoSidedSign,.25)
  assert.throws(()=>pairs([wins[0]],'column'))
})
test('confirmation freezes the same two arms, different maps, full batches and no model fitting',()=>{
  const {jobs,plan}=schedule(),first=original()
  eq(digest(plan),'1a31347b821144505ace5cadbb86fa1c4c0d82652345b94bfb586cb362449aa2')
  eq(plan,get(root,'plan'))
  eq([plan.calibration,plan.engine,plan.arms],[digest(first.plan),first.plan.engine,first.plan.arms])
  eq(plan.maps.map(t=>t.index),[205,206,207,208,209,210].flatMap(i=>[i,i,i,i]))
  eq(new Set([...first.jobs,...jobs].map(t=>t.map.terrain)).size,36)
  eq(new Set([...first.jobs,...jobs].map(t=>t.map.config.seed)).size,36)
})
test('every seat has two real receipts and the post-game audit accounts for all outcomes',()=>{
  const {rows,result}=run('--read'),audit=get(root,'audit')
  eq(audit.source,digest(result))
  eq(audit.rows.map(t=>[t.i,t.seat]),rows.map(t=>[t.i,t.seat]))
  eq(rows.length,48)
  for(const arm of ['column','screen']){
    eq(audit.pairs[arm],pairs(rows,arm))
    const assigned=audit.rows.filter(t=>t.trigger[arm])
    eq(assigned.length,result.totals[arm].issued)
    eq(audit.totals[arm].seats,48)
    for(const [k,t] of rows.entries()){
      const state=audit.rows[k].trigger[arm]
      if(!state)eq(t[arm].y,t.base)
      else eq([state.decision.admit,state.x.round],[true,t[arm].first])
      if(t[arm].diff&&t[arm].y.win)assert.ok(t[arm].confirmed)
    }
  }
})
