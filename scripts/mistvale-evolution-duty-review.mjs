// A seat is identified by (map, seat), never by the map ID alone.
// A gate chooses at the first feasible plan; an offline best-of-two is
// reported separately, and can never count as the win rate of a live AI.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {readPanel} from './mistvale-evolution-routing-games.mjs'
import {readGames as duties} from './mistvale-evolution-duty-games.mjs'
import {readGames as reserves} from './mistvale-evolution-reserve-games.mjs'
import {trials} from './mistvale-evolution-duty-first-games.mjs'
import {early} from './mistvale-evolution-duty-gate.mjs'

export function group(index){
  const db=trials.readTrial('dev-'+index,'first')
  const {book}=readPanel('dev',index)
  assert.equal(db.plan.source,book.hash)
  const rows=db.jobs.map(job=>{
    const {row:r}=trials.unpack(job)
    assert.deepEqual(r,db.rows[job.j])
    const {i,seat,terrain,players,results:{control:shared,trial:first}}=r
    assert.equal(job.proof.row.rival,'v1312')
    const control=book.rows[job.j]
    assert.equal(control.i,i)
    assert.equal(control.seat,seat)
    assert.equal(control.terrain,terrain)
    assert.equal(control.shared.hash,shared.hash)
    assert.equal(control.shared.win,shared.win)
    const gate=r.x&&early(r.x)?first:shared
    return {index,i,seat,terrain,players,link:r.link,step:r.x?.step??null,round:r.round,
      results:{base:control.base,shared,first,gate}}
  })
  return {rows,source:digest(db.summary),model:db.plan.model,policy:db.plan.policy}
}
export function benchmark(rows){
  assert.equal(new Set(rows.map(r=>r.terrain)).size,rows.length/3)
  const stats=report(rows,['base','shared','first','gate'])
  const count=f=>rows.filter(f).length
  const summarize=xs=>({games:xs.length,changed:xs.filter(t=>t.results.first.hash!==t.results.shared.hash).length,
    gained:xs.filter(t=>t.results.first.win&&!t.results.shared.win).length,
    lost:xs.filter(t=>!t.results.first.win&&t.results.shared.win).length})
  const byStep=Object.fromEntries(Object.entries(Object.groupBy(rows,t=>t.step??'none'))
    .map(([k,v])=>[k,summarize(v)]))
  return {stats,byStep,offline:{games:rows.length,attempts:rows.length*2,
    wins:count(t=>t.results.shared.win||t.results.first.win)}}
}
export function comparison(rows){
  const ref=rows.filter(t=>t.index===14)
  if(!ref.length)return null
  const a=duties('dev',14),b=reserves('dev',14)
  const merged=ref.map(({i,seat,terrain,players,results},j)=>{
    const x=a.rows[j],y=b.rows[j]
    for(const t of [x,y]){
      assert.deepEqual([t.i,t.seat,t.terrain,t.results.shared.hash],[i,seat,terrain,results.shared.hash])
    }
    assert.equal(x.control,y.control)
    return {i,seat,players,results:{shared:results.shared,reserve:y.results.reserve,
      duty:x.results.duty,first:results.first}}
  })
  return {sources:[a.summary.hash,b.summary.hash],stats:report(merged,['shared','reserve','duty','first'])}
}
export function review({groups='14,15,16',verify=false}={}){
  const ids=groups.split(',').map(Number)
  assert.ok(ids.length&&ids.every(i=>[14,15,16].includes(i)))
  assert.equal(ids.length,new Set(ids).size)
  const data=ids.map(group)
  assert.equal(new Set(data.map(t=>digest([t.model,t.policy]))).size,1)
  const rows=data.flatMap(t=>t.rows)
  const plan={ids,sources:data.map(t=>t.source),revision:version([import.meta.url,
    'mistvale-evolution-duty-gate.mjs','mistvale-evolution-campaign-stats.mjs'])}
  const folder=join(trials.dir,'review',digest(plan))
  const selected=rows.filter(t=>t.index!==14)
  const summary={plan:digest(plan),hash:digest(rows),pooled:benchmark(rows),
    fresh:selected.length?benchmark(selected):null,reference:comparison(rows),
    groups:Object.fromEntries(ids.map((i,j)=>[i,benchmark(data[j].rows)]))}
  write(folder,'plan',plan,verify)
  write(folder,'rows',rows,verify)
  write(folder,'summary',summary,verify)
  console.log(folder)
  for(const [k,v] of Object.entries({...summary.groups,pooled:summary.pooled,fresh:summary.fresh})){
    if(!v)continue
    const {arms,pairs}=v.stats.all
    console.log(k,Object.values(arms).map(a=>a.wins),pairs.firstVsShared, v.offline)
  }
  return {folder,summary,rows}
}
if(import.meta.main)review(parseArgs({options:{groups:{type:'string'},verify:{type:'boolean'}}}).values)
