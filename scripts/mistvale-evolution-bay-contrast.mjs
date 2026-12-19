// Contrast the actual improved incumbents after three paid attempts.
// A map is the bootstrap unit. The four paths are paired on each seat.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {version} from './mistvale-evolution-jobs.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {get} from './mistvale-evolution-pivot-source.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {table} from './mistvale-evolution-toll-archive.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {setup} from './mistvale-evolution-bay-forward.mjs'
import {modes,begin,next,add,reveal,evaluate,totals} from './mistvale-evolution-bay-schedule.mjs'
import {families} from './mistvale-evolution-harbor-family.mjs'
import {design} from './mistvale-evolution-harbor-river-games.mjs'
const revision=version([import.meta.url,'mistvale-evolution-bay-forward.mjs',
  'mistvale-evolution-bay-schedule.mjs','mistvale-evolution-campaign-stats.mjs'])
const family=Object.fromEntries(Object.entries(families).flatMap(([g,a])=>a.map(k=>[k,g])))
function decision(t,mode,history){
  let s=begin(t)
  const path=t.paths[mode]
  assert.equal(path.length,3)
  for(const step of path){
    assert.deepEqual(next(history,s,mode),step.option)
    s=add(s,reveal(t,step.option.arm))
    assert.deepEqual(evaluate(s),step.summary)
  }
  assert.deepEqual(s,t.states[mode])
  const arms=path.map(t=>t.option.arm)
  const groups=arms.map(a=>family[a])
  const {best,repeated}=evaluate(s)
  return {arms,groups,best,repeated}
}
export function run(verify=false){
  const {dir,history,key,plan}=setup()
  const src=get(dir,'summary')
  assert.deepEqual(get(dir,'plan'),plan)
  const rows=[],inputs=[],batches=[]
  for(let index=88;index<=93;index++){
    const sub=join(dir,'batch-'+index),s=get(sub,'summary'),games=get(sub,'rows'),stage=get(sub,'stage')
    const source=design(index)
    assert.deepEqual([stage.key,stage.index,stage.source],[key,index,source.key])
    assert.deepEqual([s.hash,s.request,s.n,s.totals],[digest(games),digest(stage),18,totals(games,[1,3])])
    assert.equal(s.paid,games.reduce((a,t)=>a+Object.keys(t.results).length-1,0))
    inputs.push(digest(s))
    batches.push(s)
    rows.push(...games)
  }
  assert.deepEqual([src.key,src.n,src.inputs,src.hash,src.totals],[key,108,inputs,digest(rows),totals(rows,[1,2,3])])
  const data=[],csv=[['batch','map','seat','players','original','method','first','second','third','kept','improvements','won','rounds','losses','hash']]
  for(const t of rows){
    const {index,i,seat,players}=t
    const results={base:t.results.base},choices={}
    for(const mode of modes){
      const pick=decision(t,mode,history)
      const r=results[mode]=t.results[pick.best]
      choices[mode]=pick
      csv.push([index,i,seat,players,+results.base.win,mode,...pick.arms,pick.best,
        t.paths[mode].at(-1).summary.steps.length,+r.win,r.rounds,r.losses,r.hash])
    }
    assert.equal(new Set(modes.map(k=>choices[k].arms[0])).size,1)
    data.push({index,i,seat,players,results,choices})
  }
  const paired=report(data,['base','static','depth','spread','adaptive'])
  const switches=data.filter(t=>new Set(t.choices.adaptive.groups).size===2)
  const stats={returning:switches.length,stayed:switches.filter(t=>t.choices.adaptive.groups[2]===t.choices.adaptive.groups[1]).length,
    firstAgain:switches.filter(t=>t.choices.adaptive.groups[2]===t.choices.adaptive.groups[0]).length,
    thirdChoiceRetained:switches.filter(t=>t.choices.adaptive.best===t.choices.adaptive.arms[2]).length,
    paid:batches.reduce((s,t)=>s+t.paid,0),repairs:batches.reduce((s,t)=>s+t.repairs,0)}
  const output=join(dir,'report',revision)
  write(output,'rows',data,verify)
  const hash=table(output,'paths',csv,verify)
  const summary={key,revision,source:digest(src),rows:digest(data),hash,stats,paired}
  write(output,'summary',summary,verify)
  console.log(JSON.stringify({revision,stats,arms:paired.all.arms,primary:paired.all.pairs.adaptiveVsSpread}))
}
if(import.meta.main)run(process.argv.includes('--verify'))
