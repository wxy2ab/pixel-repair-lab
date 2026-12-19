// Paired archive diagnosis. Forecast annotations describe choices only.
// They do not label all turns, including those with no intervention.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {dir as home} from './mistvale-evolution-duty-games.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {readTrial,unpack} from './mistvale-evolution-vigil-cycle-games.mjs'
import {replay} from './mistvale-evolution-vigil-rays-audit.mjs'

const count=(xs,f)=>xs.filter(f).length
const hist=(xs,f)=>Object.fromEntries(Object.entries(Object.groupBy(xs,f)).map(([k,v])=>[k,v.length]))
const time=(r,name)=>r.m[name]?.clock??null
export function windows(data,replayed){
  const orders=data.events.filter(t=>t.stage.startsWith('cycle'))
  const hits=replayed.hits.filter(t=>t.lord)
  const grouped=Object.groupBy(orders,t=>t.round)
  const attacks=Object.groupBy(hits,t=>t.clock)
  const clocks=new Set([...Object.keys(grouped),...Object.keys(attacks)])
  return [...clocks].map(Number).sort((a,b)=>a-b).map(clock=>{
    const commands=grouped[clock]??[],contact=attacks[clock]??[]
    const after=commands.findLast(t=>t.predicted)?.predicted??null
    const first=commands[0]?.x??null
    const lost=contact.reduce((n,h)=>n+Math.max(0,h.hp-h.hpAfter),0)
    return {clock,first,after,orders:commands.map(t=>[t.stage,t.action]),attacks:contact.length,
      parties:new Set(contact.map(t=>t.actor)).size,magic:count(contact,t=>t.channel==='magic'),
      firstHP:contact[0]?.hp??null,lastHP:contact.at(-1)?.hpAfter??null,lost,
      fatal:contact.some(t=>t.hpAfter<=0)}
  })
}

export function aggregate(rows){
  const rounds=rows.flatMap(t=>t.trial.windows)
  const active=rounds.filter(t=>t.first),hit=rounds.filter(t=>t.attacks)
  const multiple=hit.filter(t=>t.attacks>=2)
  const moved=active.filter(t=>t.after)
  const shift=key=>hist(rows,t=>{
    const a=time(t.trial,key),b=time(t.sector,key)
    return a==null||b==null?'missing':a===b?'same':a>b?'later':'earlier'
  })
  return {count:rows.length,stages:hist(active.flatMap(t=>t.orders),t=>t[0]),
    contact:shift('contact'),heavy:shift('heavy'),fall:shift('fall'),
    intervention:{windows:active.length,blind:count(active,t=>t.first.blind),
      visibleMultiSide:count(active,t=>t.first.sides>=2),withRefills:count(active,t=>t.first.refills>0),
      repeated:count(active,t=>t.first.extra>0),magic:count(active,t=>t.first.magic>0),shift:moved.length,
      lowerRiskAfterShift:count(moved,t=>t.after.risk<t.first.risk),
      attackedAfterShift:count(moved,t=>t.attacks),fatalAfterShift:count(moved,t=>t.fatal)},
    directLordHits:{windows:hit.length,commands:hit.reduce((n,t)=>n+t.attacks,0),
      multiple:multiple.length,bySeveralRivals:count(hit,t=>t.parties>=2),magic:count(hit,t=>t.magic),
      fatal:count(hit,t=>t.fatal),fatalAfterSeveral:count(multiple,t=>t.fatal),
      fatalDespiteOrders:count(hit,t=>t.fatal&&t.first),fatalWithoutOrders:count(hit,t=>t.fatal&&!t.first)}}
}
export function audit(verify=false){
  const db=readTrial(),prior=join(home,'vigil-losses',db.plan.source)
  const old=read(join(prior,'rows.json')),summary=read(join(prior,'summary.json'))
  assert.equal(summary.hash,digest(old))
  assert.equal(summary.key,db.plan.source)
  const plan={source:db.key,prior:summary.hash,games:db.summary.hash,
    revision:version([import.meta.url,'mistvale-evolution-vigil-rays-audit.mjs',
      'mistvale-v138-ffa.mjs','mistvale-free-for-all.mjs'])}
  const key=digest(plan),folder=join(home,'vigil-cycle-audit',key)
  const M=runtime(),restore=installKnownForts(M)
  try{
    const rows=db.jobs.map((job,j)=>{
      const {row,data}=unpack(job),control=old[j]
      assert.deepEqual(row,db.rows[j])
      assert.equal(control.id,job.id)
      assert.equal(control.sector.result.hash,row.results.control.hash)
      // All commands are unchanged. Translate metadata only so the same
      // replay helper can identify the newly named escort assignment.
      const events=data.events.map(t=>t.stage==='cyclePost'?{...t,x:t.post,stage:'earlyPost'}:t)
      const trial=replay(M,job,{...data,events})
      trial.windows=windows(data,trial)
      return {id:job.id,seat:row.seat,prior:control.base.m,sector:{m:control.sector.m},
        change:row.change,results:row.results,trial}
    })
    const firstDeath=rows.filter(t=>t.prior.fall.clock===t.prior.contact.clock)
    const results={key,hash:digest(rows),stats:aggregate(rows),priority:firstDeath.map(t=>({
      id:t.id,contact:time(t.trial,'contact'),fall:time(t.trial,'fall'),
      before:t.results.control.at,after:t.results.trial.at,
      windows:t.trial.windows.map(({clock,first,after,orders,attacks,lost,fatal})=>({
        clock,normal:first?.normal??null,high:first?.peak??null,blind:first?.blind??null,
        shifted:after?.risk??null,orders:orders.map(t=>t[0]),attacks,lost,fatal}))})),
      definitions:{
        cohort:'Same 46 previously unsolved hard-training assignments. No new test cohort.',
        timing:'A window starts on our turn and covers rival replies before our next turn. Earlier or later is relative to ordinary sector.',
        estimates:'First is the forecast when issuing the first tagged order. After is the prediction at the shift destination, if any. State or orders may also change in between.',
        supply:'Projected budget, not inventory. Totals are bounded attack scenarios, not calibrated expected damage.',
        observed:'Direct commands targeting our lord, including misses, counted once per command regardless of the number of strikes. Indirect damage, counters and side effects are excluded.',
        attribution:'A match with an order and a later failure does not establish which command affected the result.'
      }}
    write(folder,'plan',plan,verify)
    write(folder,'rows',rows,verify)
    write(folder,'summary',results,verify)
    console.log(folder)
    console.log(JSON.stringify(results.stats))
    return {rows,results}
  }finally{restore()}
}
if(import.meta.main)audit(parseArgs({options:{verify:{type:'boolean'}}}).values.verify)
