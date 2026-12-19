import {test} from 'node:test'
import assert from 'node:assert/strict'
import {get,digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {read,root,verifyFork,feature,training,difference} from '../scripts/mistvale-evolution-inlet-tide-pairs.mjs'
import {analyze,contrast} from '../scripts/mistvale-evolution-inlet-tide-pairs-report.mjs'

test('same prefix, same R5 actor and same preview are all required',()=>{
  const trace=[[1,4,{kind:'end'}],[0,5,{kind:'recruit',type:'archer'}]]
  const e={prefix:digest(trace.slice(0,1)),offset:1}
  verifyFork(0,e,trace,trace[1][2])
  assert.throws(()=>verifyFork(0,e,[[0,4,{kind:'end'}],trace[1]],null))
  assert.throws(()=>verifyFork(1,e,trace,null))
  assert.throws(()=>verifyFork(0,e,trace,{kind:'move'}))
  assert.equal(difference(trace,trace,1,0),null)
  const alt=[trace[0],[0,5,{kind:'economy',op:'build'}]]
  assert.deepEqual(difference(trace,alt,1,0),{offset:1,round:5,from:'recruit',to:'build'})
  assert.throws(()=>difference(trace,alt,1,1))
})
test('duplicate decisions retain action names with only one terminal label',()=>{
  const y={win:true,timeout:false,actions:200,rounds:10,losses:7}
  const labels={continue:{label:'base'},guild:{label:'guild',alias:'continue'}}
  const [row]=training([{players:2,fold:0,contexts:[{input:[1],labels}],byArm:{base:{y}}}])
  assert.equal(row.weight,.5)
  assert.deepEqual(row.aliases,{guild:'continue'})
  assert.deepEqual(Object.keys(row.labels),['continue'])
})
test('loss to win, reversals, polish and tradeoffs stay distinct',()=>{
  const win={win:true,rounds:22,losses:40,hash:'w'},miss={win:false,timeout:true,hash:'m'}
  const q=contrast([[miss,win],[win,miss],[win,{...win,rounds:20,hash:'x'}],
    [win,{...win,rounds:19,losses:41,hash:'t'}],[miss,miss]])
  assert.deepEqual(q,{n:5,initial:3,final:3,rescued:1,lost:1,shared:2,missed:1,polished:1,worse:0,
    timeoutIn:1,timeoutOut:1,repeated:1})
})
test('sealed SEARCH blocks keep pre-decision inputs, paired maps and all seats together',()=>{
  const {plan,rows,samples,ticket}=read()
  assert.deepEqual([plan.split,rows.length,samples.length,plan.totals.unique],['search',144,192,810])
  assert.equal(digest(ticket),'5096fadbfda11f5cd684a5f87532762e9310c52405a7e54f7056acd38da781a0')
  for(const group of Map.groupBy(rows,t=>t.from).values()){
    assert.equal(new Set(group.map(t=>t.fold)).size,1)
    assert.equal(new Set(group.map(t=>t.terrain)).size,2)
    assert.deepEqual(new Set(group.map(t=>t.side)),new Set(['sparse','dense']))
  }
  for(const group of Map.groupBy(rows,t=>t.terrain).values()){
    const weight=training(group).reduce((n,t)=>n+t.weight,0)
    assert.ok(Math.abs(weight-1)<1e-9)
    assert.equal(group.filter(t=>t.contexts.length===2).length,1)
  }
  for(const t of rows)for(const c of t.contexts){
    assert.equal(c.input.length,136)
    assert.ok(c.input.every(Number.isFinite))
    // The JSON archive canonicalizes signed zero in the original interaction terms.
    assert.equal(digest(c.input),digest(feature(t.rule,t.race,t.invest,c.observed,c.opening)))
  }
  for(const block of Map.groupBy(samples,t=>t.fold).values())assert.equal(block.length,48)
  const report=analyze(rows)
  assert.deepEqual({ticket:digest(ticket),...report},get(root,'report'))
  assert.deepEqual([report.changedAtLeastOne.length,report.preferenceReversed.length,report.newSolved.length,
    report.expandsFrontier.length,report.beatsOldFrontier.length],[25,4,0,13,7])
  assert.deepEqual(report.byRule.leaders.guild.sameOpening.lost,5)
  assert.deepEqual(report.byRule.eliminate.guild.sameOpening.rescued,5)
})
