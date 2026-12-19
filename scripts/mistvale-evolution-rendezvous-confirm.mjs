// Verify every sealed game before pooling. The original panel (11) is
// excluded from the two follow-up batches' replication estimate.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import * as direct from './mistvale-evolution-rendezvous-direct.mjs'

export const dir=join(direct.dir,'pooled')
const arms=['base','shared','gate','squad']
function pool(rows){
  const changed=(a,b)=>rows.filter(t=>t.results[a].win&&!t.results[b].win).map(t=>[t.i,t.seat])
  return {interventions:rows.filter(r=>r.round!=null).length,
    commands:rows.reduce((n,r)=>n+r.commands,0),
    gained:changed('squad','gate'),lost:changed('gate','squad'),...report(rows,arms)}
}
export async function run({verify=false}={}){
  let policy
  const sources=[],all=[],terrains=new Set(),maps=new Set()
  for(const index of [11,12,13]){
    const summary=await direct.run({index,verify:true})
    const folder=join(direct.dir,'dev-'+index)
    const plan=read(join(folder,'plan.json')),rows=read(join(folder,'rows.json'))
    assert.equal(plan.index,index)
    assert.equal(digest(plan),summary.plan)
    assert.equal(digest(rows),summary.hash)
    assert.deepEqual(rows.map(({i,players,seat})=>({i,players,seat})),plan.tasks)
    const {revision,mode,squad,forecast,arm}=plan
    policy??={revision,mode,squad,forecast,arm}
    assert.deepEqual({revision,mode,squad,forecast,arm},policy)
    assert.equal(arm,'signal')
    assert.equal(rows.length,108)
    const groups=Map.groupBy(rows,r=>r.i)
    assert.equal(groups.size,36)
    for(const [i,seats] of groups){
      const {terrain,players}=seats[0]
      assert.ok(!maps.has(i)&&!terrains.has(terrain),'Repeated board '+i)
      assert.ok(seats.every(r=>r.terrain===terrain&&r.players===players))
      assert.deepEqual(seats.map(t=>t.seat).sort(),Array.from({length:players},(_,j)=>j))
      maps.add(i)
      terrains.add(terrain)
    }
    for(const row of rows)if(row.round==null){
      assert.equal(row.commands,0)
      assert.equal(row.results.squad.hash,row.results.gate.hash)
    }
    sources.push({index,plan:summary.plan,rows:summary.hash,summary:digest(summary)})
    all.push(...rows)
  }
  const result={policy,sources,terrains:terrains.size,hash:digest(all),
    replication:pool(all.slice(108)),combined:pool(all)}
  const checked=verify||existsSync(join(dir,'summary.json'))
  const release=checked?()=>{}:lock(dir)
  try{
    write(dir,'summary',result,checked)
    assert.deepEqual(read(join(dir,'summary.json')),result)
    return result
  }finally{release()}
}
if(import.meta.main){
  const {values}=parseArgs({options:{verify:{type:'boolean'}}})
  const summary=await run(values)
  for(const name of ['replication','combined']){
    const {interventions,commands,all}=summary[name]
    console.log(JSON.stringify({name,interventions,commands,arms:all.arms,
      paired:all.pairs.squadVsGate,baseline:all.pairs.squadVsBase}))
  }
}
