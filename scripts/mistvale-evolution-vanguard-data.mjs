// Build paired labels against the deployed timing policy, not against the
// shared controller beneath it. Downstream timing is recomputed after a buy.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {root,version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {entryChoice} from './mistvale-evolution-entry-policy.mjs'
import {frozen} from './mistvale-evolution-entry-fit.mjs'
import {panel} from './mistvale-evolution-mandate-data.mjs'
import {trials} from './mistvale-evolution-vanguard-games.mjs'

const revision=version([import.meta.url,...['entry-policy','entry-fit','vanguard-games','vanguard',
  'mandate-data','joint-orders','joint-policy','duty-trial'].map(t=>'mistvale-evolution-'+t+'.mjs')])
export const dir=join(root,'training/mistvale/evolution/vanguard',revision)
export function combine(r,{row,data},base,gate){
  assert.deepEqual([row.i,row.seat,row.j,row.terrain],[r.i,r.seat,r.j,r.key])
  assert.deepEqual(row.results.control,r.games[0])
  const timing=r.events.find(t=>t.arms[0]===1)
  const before=timing?entryChoice(timing.x,gate):0
  const control=r.games[before],candidate=row.results.trial
  const e=data.events.find(t=>t.stage==='vanguard')
  let offer=null
  if(e){
    assert.equal(data.events[0],e)
    assert.equal(e.x.length,73)
    assert.ok(e.x.every(Number.isFinite))
    assert.deepEqual(base.trace[e.offset],[r.seat,e.round,e.original])
    assert.deepEqual(data.trace[e.offset],[r.seat,e.round,e.action])
    assert.deepEqual({...e.original,type:e.after.type},e.action)
    assert.notEqual(e.original.type,e.action.type)
    assert.equal(e.before.type,e.original.type)
    assert.equal(e.x[6]-e.after.cost,e.after.left)
    assert.ok(e.after.left>=0)
    assert.notEqual(control.hash,candidate.hash)
    offer={offset:e.offset,round:e.round,x:e.x,before:e.before,after:e.after}
  }else assert.deepEqual(control,candidate)
  return {key:r.key,i:r.i,j:r.j,seat:r.seat,players:r.players,index:r.index,
    before,offer,control,candidate,link:row.link}
}
export function assemble(index,verify=false){
  const parent=panel(index),entry=frozen(),group='search-'+index
  const source=trials.readTrial(group,'draft')
  const plan={revision,index,entry:entry.key,panel:parent.summary.hash,trial:source.summary.hash}
  assert.equal(source.plan.source,parent.plan.panel)
  assert.equal(source.jobs.length,parent.rows.length)
  const rows=source.jobs.map((job,j)=>{
    const t=trials.unpack(job)
    assert.deepEqual(t.row,source.rows[j])
    return combine(parent.rows[j],t,job.base,entry.gate)
  })
  const count=f=>rows.filter(f).length
  const summary={plan:digest(plan),hash:digest(rows),n:rows.length,offers:count(t=>t.offer),
    control:count(t=>t.control.win),trial:count(t=>t.candidate.win),
    gained:count(t=>!t.control.win&&t.candidate.win),lost:count(t=>t.control.win&&!t.candidate.win),
    timeouts:[count(t=>t.control.timeout),count(t=>t.candidate.timeout)]}
  const folder=join(dir,group),sealed=verify||existsSync(join(folder,'summary.json'))
  write(folder,'plan',plan,sealed)
  write(folder,'rows',rows,sealed)
  write(folder,'summary',summary,sealed)
  console.log(JSON.stringify({folder,summary}))
  return {rows,summary,plan}
}
export function samples(index){
  assert.ok(Number.isSafeInteger(index)&&index>=0&&index<16384)
  const file=k=>read(join(dir,'search-'+index,k+'.json'))
  const plan=file('plan'),rows=file('rows'),summary=file('summary')
  assert.equal(plan.revision,revision)
  assert.equal(plan.index,index)
  assert.equal(plan.entry,frozen().key)
  assert.equal(plan.panel,panel(index).summary.hash)
  assert.equal(summary.plan,digest(plan))
  assert.equal(summary.hash,digest(rows))
  assert.ok(rows.length===108&&rows.every(t=>t.index===index))
  assert.equal(new Set(rows.map(t=>t.key)).size,36)
  return {rows,plan,summary}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{index:{type:'string'},verify:{type:'boolean'}}})
  for(const index of (v.index??'0').split(',').map(Number))assemble(index,v.verify)
}
