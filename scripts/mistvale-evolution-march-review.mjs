// The alerts describe V13.12 trajectories. The live comparison has its own
// common shared control. Never select the games to score using alert labels.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,packed} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {pairs} from './mistvale-evolution-duty-budget.mjs'
import {trials as first} from './mistvale-evolution-duty-first-games.mjs'
import {trials as march} from './mistvale-evolution-march-games.mjs'
import {readPanel,load} from './mistvale-evolution-routing-games.mjs'
import {frames} from './mistvale-evolution-rendezvous-observe.mjs'
import {outcomes} from './mistvale-evolution-rendezvous-outcomes.mjs'
import {mainCluster} from './mistvale-evolution-rendezvous-clusters.mjs'
import {nextClash} from './mistvale-evolution-rendezvous-labels.mjs'
import {errors,frozen} from './mistvale-evolution-rendezvous-learn.mjs'
import {trained,folder as home} from './mistvale-evolution-march-fit.mjs'
import {readAlerts,totals,home as alerts} from './mistvale-evolution-march-alerts.mjs'

const prior=[11,12,13],fresh=[17,18]
const revision=version([import.meta.url,...['march-fit','march-games','march-alerts','duty-first-games',
  'duty-trial','duty-budget','campaign-stats','routing-games','rendezvous-observe','rendezvous-outcomes',
  'rendezvous-labels','rendezvous-learn','rendezvous-clusters'].map(t=>'mistvale-evolution-'+t+'.mjs')])

export function checkMaps(index,rows,used){
  assert.equal(rows.length,108)
  const maps=Map.groupBy(rows,r=>r.i)
  assert.equal(maps.size,36)
  const counts=[0,0,0]
  for(const [i,seats] of maps){
    const {terrain,players}=seats[0]
    assert.ok(Number.isSafeInteger(i)&&Math.floor(i/36)===index)
    assert.ok([2,3,4].includes(players))
    assert.match(terrain,/^[0-9a-f]{64}$/)
    assert.ok(!used.has(terrain),'Repeated terrain '+i)
    used.add(terrain)
    counts[players-2]++
    assert.ok(seats.every(t=>t.terrain===terrain&&t.players===players))
    assert.deepEqual(seats.map(t=>t.seat).sort(),Array.from({length:players},(_,k)=>k))
  }
  assert.deepEqual(counts,[12,12,12])
}

export function mergeSeat(control,j,a,b){
  const {group,id,i,seat,terrain,players}=control
  assert.equal(id,group+'-'+i)
  for(const t of [a,b]){
    assert.deepEqual([t.j,t.id,t.i,t.seat,t.terrain,t.players],[j,id,i,seat,terrain,players])
    const {winner,...anchor}=t.results.control
    assert.equal(winner===seat,anchor.win)
    assert.deepEqual(anchor,control.shared)
  }
  assert.deepEqual(a.results.control,b.results.control)
  const results={shared:a.results.control,first:a.results.trial,march:b.results.trial}
  const seen=new Map()
  for(const t of Object.values(results)){
    assert.equal(t.win,t.winner===seat)
    for(const k of ['rounds','actions','losses'])assert.ok(Number.isSafeInteger(t[k])&&t[k]>=0)
    if(seen.has(t.hash))assert.deepEqual(seen.get(t.hash),t)
    seen.set(t.hash,t)
  }
  return {group,i,seat,terrain,players,links:{control:control.link,first:a.link,march:b.link},results}
}

function games(group,book,model){
  function verify(trials,mode){
    const {plan,summary,rows,jobs}=trials.readTrial(group,mode)
    assert.equal(plan.source,book.hash)
    assert.deepEqual(plan.model,model)
    assert.equal(summary.plan,digest(plan))
    assert.equal(summary.hash,digest(rows))
    assert.equal(summary.count,book.rows.length)
    assert.deepEqual(plan.tasks,jobs.map(({id,proof,base})=>[id,base.hash,digest(proof)]))
    for(const [j,job] of jobs.entries()){
      assert.equal(job.j,j)
      assert.equal(job.proof.row.rival,'v1312')
      assert.equal(job.proof.row.split,'dev')
      assert.deepEqual(trials.unpack(job).row,rows[j])
    }
    return {plan,rows,source:digest(summary)}
  }
  const a=verify(first,'first'),b=verify(march,'march')
  // Only the experiment version and the live policy name may differ.
  assert.deepEqual({...a.plan,revision:b.plan.revision,mode:'march'},b.plan)
  const rows=book.rows.map((t,j)=>mergeSeat(t,j,a.rows[j],b.rows[j]))
  return {rows,source:{first:a.source,march:b.source,policy:a.plan.policy}}
}

// Rebuild hit ranks from the sealed predictions and the independently
// archived events. No simulator or live policy is run by this review.
export function grade(info,call,event){
  if(!call)return {...info,called:false}
  const {seat,players}=info,{round,offset,base,march}=call
  const step=base.zones[0].step
  assert.ok(base.chance>=.5&&base.chance<=1&&[3,4,5].includes(step))
  assert.equal(march.chance,base.chance)
  const actual=event?nextClash([event],seat,offset,round,5):null
  function rank({zones}){
    assert.ok(zones.length>=1&&zones.length<=3&&zones.every(z=>z.step===step))
    return actual?zones.findIndex(z=>errors(z,actual,seat,players).hit)+1:0
  }
  return {...info,called:true,offset,round,step,actual,base:rank(base),march:rank(march)}
}
function forecast(index,book){
  const group='dev-'+index,{rows,summary}=readAlerts(index)
  const data=frames(group),truth=outcomes(data)
  assert.deepEqual(data.plan.keys,[book.hash])
  assert.equal(summary.before.source,digest(data.seal))
  assert.deepEqual(summary.truth,truth.seal)
  const raw=packed(join(alerts,group,'forecast.json.gz')),events=packed(join(truth.dir,'events.json.gz'))
  assert.equal(digest(raw),summary.before.data)
  assert.equal(digest(events),truth.seal.events)
  assert.equal(rows.length,book.rows.length)
  assert.equal(data.rows.length,rows.length)
  let cursor=0
  for(const [j,{i,seat,players,terrain,base}] of book.rows.entries()){
    const r=data.rows[j],info={id:i+'/'+seat,i,seat,terrain,players}
    assert.deepEqual([r.id,r.i,r.seat,r.terrain,r.hash],[info.id,i,seat,terrain,base.hash])
    let call=null
    for(const {offset,observation} of r.frames){
      const {base:before,march:after,...frame}=raw[cursor++]
      assert.deepEqual(frame,{...info,offset,round:observation.round})
      assert.equal(observation.players,players)
      if(before||after){
        assert.ok(!call&&before&&after,'Invalid or duplicate forecast')
        call=raw[cursor-1]
      }
    }
    const valid=call&&truth.set[j].decisions.some(t=>t.offset===call.offset)
    assert.deepEqual(grade(info,valid?call:null,mainCluster(events[j],seat)),rows[j])
  }
  assert.equal(cursor,raw.length)
  assert.deepEqual(totals(rows),summary.stats)
  return {rows,source:digest(summary)}
}

export function compare(rows){
  return {live:report(rows,['shared','first','march']),offline:pairs(rows,['first','march'])}
}
export function review({verify=false}={}){
  const spec=trained(),used=new Set(spec.plan.terrains)
  assert.equal(used.size,108)
  assert.deepEqual(new Set(frozen().plan.terrains),used)
  const sources={},rows=[],previous=[],current=[],groups={}
  for(const index of [...prior,...fresh]){
    const group='dev-'+index,{env,book}=readPanel('dev',index)
    checkMaps(index,book.rows,used)
    for(const [j,t] of env.input.tasks.entries()){
      assert.deepEqual(load(env,t).row,book.rows[j])
      assert.equal(book.rows[j].group,group)
    }
    const f=forecast(index,book)
    const source=sources[group]={book:book.hash,alerts:f.source}
    groups[group]={alerts:totals(f.rows)}
    if(prior.includes(index)){
      previous.push(...f.rows)
      continue
    }
    const g=games(group,book,spec.plan.source)
    source.games=g.source
    Object.assign(groups[group],compare(g.rows))
    rows.push(...g.rows)
    current.push(...f.rows)
  }
  assert.equal(new Set(fresh.map(i=>sources['dev-'+i].games.policy)).size,1)
  const plan={revision,model:spec.seal,fresh,prior,sources}
  const key=digest(plan),folder=join(home,'evaluation',key)
  const summary={plan:key,hash:digest(rows),...compare(rows),alerts:{fresh:totals(current),prior:totals(previous)},groups}
  write(folder,'plan',plan,verify)
  write(folder,'rows',rows,verify)
  write(folder,'summary',summary,verify)
  return {folder,rows,summary}
}
if(import.meta.main){
  const {folder,summary:s}=review(parseArgs({options:{verify:{type:'boolean'}}}).values)
  console.log(folder)
  console.log(JSON.stringify({live:s.live.all,offline:s.offline.stats.all,costs:s.offline.costs,alerts:s.alerts}))
}
