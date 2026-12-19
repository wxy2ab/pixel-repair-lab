import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {effective,verifyOutcome,report,root} from '../scripts/mistvale-evolution-inlet-supply-effective.mjs'
import {run as replay} from '../scripts/mistvale-evolution-inlet-supply-recovery.mjs'
import {safeguard,uniqueCuts,firstChoice,nextChoice,evaluate,summarize} from '../scripts/mistvale-evolution-inlet-supply-retry.mjs'

const loss={win:false,timeout:true,actions:52,rounds:47,losses:5,hash:'lost'}
const win={win:true,timeout:false,actions:40,rounds:26,losses:7,hash:'won'}
const better={...win,hash:'better',losses:6,rounds:25}
const cuts={single:6,cover:8,reserve:9},order=Object.keys(cuts)
const row={i:1,cuts,order,player:'cover',arm:'line',players:2,won:false,long:loss,
  results:{long:loss,single:loss,cover:win,reserve:loss}}
test('whole-map safeguards reject correlated seats, regressions and extra timeouts',()=>{
  const history=[row,row,{...row,i:2},{...row,i:3}]
  assert.ok(!safeguard([row,row,row]).use)
  assert.ok(safeguard(history).use)
  assert.ok(!safeguard(history.map(r=>({...r,results:{long:win,cover:loss}}))).use)
  const timeout={...row,i:4,results:{long:{...loss,timeout:false},cover:loss}}
  const clean={...row,results:{long:{...loss,timeout:false},cover:win}}
  assert.ok(!safeguard([clean,{...clean,i:2},timeout]).use)
})
test('a complete long game can rule out repeated handoffs without any new terminal labels',()=>{
  assert.deepEqual(uniqueCuts(order,{single:6,cover:null,reserve:6}),['single'])
  assert.deepEqual(uniqueCuts(order,{single:6,cover:10,reserve:10}),['single','cover'])
  assert.throws(()=>uniqueCuts(order,{single:6,cover:5,reserve:11}))
  const p={...row,i:2,results:undefined}
  assert.equal(firstChoice(p,[row]).evidence[0].k,'cover')
  assert.deepEqual(firstChoice(p,[row]),firstChoice(p,[row,row]))
  assert.throws(()=>firstChoice(row,[row]))
})
test('second attempt reranks only on the observed first game, stopping on success',()=>{
  const t={...row,i:2,results:undefined}
  const {evidence}=firstChoice(t,[])
  assert.deepEqual(nextChoice(t,evidence,{k:'cover',y:win},[row]),[])
  const next=nextChoice(t,evidence,{k:'single',y:loss},[row])
  assert.deepEqual(next.map(r=>r.k),['cover','reserve'])
  const y=evaluate(loss,row.results,order)
  assert.deepEqual(y,{tried:['single','cover'],commands:92,repeats:1,one:false,two:true})
  assert.deepEqual(summarize([{...row,guarded:'long',unique:order,prior:y,pruned:y,learned:y}]).rescue.prior,
    {one:0,two:1,attempts:2,commands:92,repeats:1})
  assert.ok(!evaluate(win,{single:{...better,rounds:27}},['single']).two)
  assert.ok(evaluate(win,{single:better},['single']).one)
})
test('different handoffs between the same pair of actions require no new try',()=>{
  const path=[6,7,8,9].map(round=>({round,orders:round===8?[{kind:'move'}]:[]}))
  const {actual,ranking}=effective(path,cuts,order)
  assert.deepEqual(actual,{single:8,cover:8,reserve:null})
  assert.deepEqual(ranking,['single'])
  verifyOutcome(actual,{single:win,cover:win,reserve:loss,long:loss})
  assert.throws(()=>verifyOutcome(actual,{single:win,cover:better,reserve:loss,long:loss}))
  assert.throws(()=>effective(path,{single:5},['single']))
})
test('rebuild time-ordered inputs including full observations and verify archived savings',
  {skip:!existsSync(join(root))},async()=>{
  await replay(38,true)
  const {summary}=report(38,true)
  for(const k of ['rescue','polish']){
    const {prior,effective}=summary[k]
    assert.ok(prior.two<=effective.two)
    assert.ok(prior.commands>effective.commands)
    assert.equal(effective.repeats,0)
  }
})
