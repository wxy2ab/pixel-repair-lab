// A paired search benchmark with a budget of one replay after the shared
// game. Recreate the decisions from the original replay BEFORE opening the
// outcomes of the two alternative finishes. No attempt can spend both.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {preferred} from './mistvale-evolution-joint-compare.mjs'
import {trials as now} from './mistvale-evolution-joint-student-games.mjs'
import {trials as defer} from './mistvale-evolution-entry-games.mjs'
import {fresh,trials as live} from './mistvale-evolution-entry-live.mjs'
import {entryChoice} from './mistvale-evolution-entry-policy.mjs'
import {frozen} from './mistvale-evolution-entry-fit.mjs'
import {paired} from './mistvale-evolution-entry-data.mjs'
import {reviewed} from './mistvale-evolution-entry-review.mjs'
import {train,choices,dir} from './mistvale-evolution-entry-retry.mjs'

const revision=version([import.meta.url,...['entry-retry','entry-live','entry-games','entry-fit',
  'campaign-stats','joint-compare'].map(t=>'mistvale-evolution-'+t+'.mjs')])
const indices=[20,21]
export function select(verify=false){
  const model=train(true),{gate,key}=frozen()
  const sets=indices.map(i=>reviewed('dev-'+i))
  const maps=new Set(sets.flatMap(t=>t.rows.map(r=>r.key)))
  assert.equal(maps.size,72)
  assert.ok(model.plan.maps.every(k=>!maps.has(k)))
  const picks=sets.map(t=>t.rows.map(r=>({
    entry:r.first?entryChoice(r.first.input,gate):0,...choices(r,model)
  })))
  const plan={revision,key,training:digest(model.plan),source:sets.map(t=>t.totals.hash),picks:digest(picks)}
  const id=digest(plan),folder=join(dir,'dev',id)
  write(folder,'plan',plan,verify)
  write(folder,'picks',picks,verify)
  return {sets,picks,folder,id}
}
export function check(verify=false){
  const {sets,picks,folder,id}=select(verify)
  const rows=[],sources=[]
  for(const [n,index] of indices.entries()){
    const group='dev-'+index
    fresh(group)
    const a=now.readTrial(group,'student'),b=defer.readTrial(group,'defer'),c=live.readTrial(group,'entry')
    for(const other of [b,c])assert.deepEqual(a.plan.tasks,other.plan.tasks)
    sources.push([a,b,c].map(t=>t.summary.hash))
    for(const [j,prior] of sets[n].rows.entries()){
      const pick=picks[n][j]
      const [x,y,z]=[[now,a],[defer,b],[live,c]].map(([trial,t])=>{
        const game=trial.unpack(t.jobs[j])
        assert.deepEqual(game.row,t.rows[j])
        assert.deepEqual(game.row.results.control,prior.outcome)
        return game
      })
      const {players,seat,i,terrain}=x.row
      assert.deepEqual([prior.i,prior.seat,prior.key],[i,seat,terrain])
      const first=paired(x.data,y.data,a.jobs[j].base)
      for(const [e,w] of [[first,prior.first],[y.data.events[0],prior.second]]){
        assert.equal(Boolean(e),Boolean(w))
        if(e)assert.deepEqual([e.round,e.proposal.mode,e.action],[w.round,w.mode,w.action])
      }
      const arms=[prior.outcome,x.row.results.trial,y.row.results.trial]
      assert.deepEqual(z.row.results.trial,arms[pick.entry])
      const [shared,immediate,later]=arms
      const book=k=>preferred(shared,arms[k])
      rows.push({index,i,terrain,seat,players,pick,available:!!prior.second,
        results:{shared,immediate,later,entry:arms[pick.entry],cycle:arms[pick.live],
          nowBook:book(1),laterBook:book(2),entryBook:book(pick.entry),search:book(pick.search),
          legal:book(pick.legal),retry:book(pick.retry)}})
    }
  }
  const stats=report(rows,Object.keys(rows[0].results))
  const losses=rows.filter(t=>!t.results.shared.win)
  const count=predicate=>losses.filter(predicate).length
  const opportunities={failed:losses.length,both:count(t=>t.results.immediate.win&&t.results.later.win),
    immediateOnly:count(t=>t.results.immediate.win&&!t.results.later.win),
    laterOnly:count(t=>!t.results.immediate.win&&t.results.later.win),
    neither:count(t=>!t.results.immediate.win&&!t.results.later.win),
    skipped:count(t=>t.pick.search===2&&!t.available),
    rescued:count(t=>t.pick.search===2&&!t.available&&t.results.immediate.win)}
  const byPanel=Object.fromEntries(indices.map(index=>[index,
    Object.fromEntries(Object.keys(stats.all.arms).map(k=>[k,rows.filter(t=>t.index===index&&t.results[k].win).length]))]))
  const summary={id,sources,hash:digest(rows),opportunities,stats,byPanel}
  write(folder,'rows',rows,verify)
  write(folder,'summary',summary,verify)
  console.log(JSON.stringify({id,byPanel,opportunities,totals:Object.fromEntries(Object.entries(stats.all.arms)
    .map(([k,v])=>[k,v.wins])),delta:stats.all.pairs.retryVsNowBook}))
}
if(import.meta.main){
  const verify=process.argv.includes('--verify')
  if(process.argv.includes('--select'))console.log(select(verify).id)
  else check(verify)
}
