// Post-hoc upper bound over already archived arms only. This analysis
// reads unused continuations and must never be imported by a policy.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {version,packed} from './mistvale-evolution-jobs.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as raw} from './mistvale-evolution-inlet-shoal-series.mjs'
import {root as runs} from './mistvale-evolution-inlet-harbor-pair-deadline-run.mjs'
import {improves} from './mistvale-evolution-inlet-shoal-policy.mjs'
const revision=version(['mistvale-evolution-inlet-harbor-pair-gap.mjs','mistvale-evolution-inlet-shoal-policy.mjs'])
const eq=assert.deepEqual
const count=ts=>Object.fromEntries(Array.from(Map.groupBy(ts,t=>t.reason),([k,v])=>[k,v.length]))
export function explain(t,call){
  const b=t.results.base,cap=b.actions*2
  const good=Object.keys(t.results).filter(k=>improves(b,t.results[k]))
  const fits=good.filter(k=>t.results[k].actions<=cap)
  const tried=call.log.filter(v=>fits.includes(v.k)).map(v=>v.reason)
  if(call.hit)assert.ok(fits.includes(call.hit))
  assert.ok(tried.every(k=>['hit','cap','switch'].includes(k)))
  const reason=call.hit?'hit':!good.length?'empty':!fits.length?'long':
    tried.includes('switch')?'switched':tried.includes('cap')?'capped':'untried'
  return {i:t.i,seat:t.seat,terrain:t.terrain,players:t.c.n,won:b.win,cap,good,fits,reason}
}
export function run(verify){
  const seed=get(runs,'seed'),plan=get(runs,'plan')
  eq([seed.plan,plan.split],[digest(plan),'search'])
  let chain=digest(seed)
  const rows=[]
  for(let b=1;b<=6;b++){
    const seal=get(runs,'closed-'+b),x=get(join(runs,'block-'+b),'rows')
    const t=packed(join(raw,'block-'+b,'tapes.json.gz'))
    eq([seal.b,seal.chain,seal.phase,seal.hash,seal.source,t.rows.length],[b,chain,'historical',digest(x),digest(t),108])
    chain=digest(seal)
    for(const [j,r] of t.rows.entries()){
      const u=x[j]
      eq([u.i,u.seat,u.terrain],[r.i,r.seat,r.terrain])
      rows.push(explain(r,u.calls.old))
    }
  }
  const totals=rs=>({n:rs.length,rescue:count(rs.filter(t=>!t.won)),polish:count(rs.filter(t=>t.won))})
  eq(new Set(rows.map(t=>t.terrain)).size,216)
  const report={revision,split:'historical SEARCH only',chain,rows:digest(rows),all:totals(rows),
    byPlayers:[2,3,4].map(n=>totals(rows.filter(t=>t.players===n)))}
  const d=join(home,'harbor-pair-gap',digest(report))
  save(d,'rows',rows,verify)
  save(d,'summary',report,verify)
  console.log(d,report.all)
}
if(import.meta.main)run(process.argv.includes('--verify'))
