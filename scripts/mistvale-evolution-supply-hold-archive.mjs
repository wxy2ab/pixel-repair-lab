// Rebuy-cohort proof index, retaining the unrestricted wins on this subset.
import assert from 'node:assert/strict'
import {join,relative} from 'node:path'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {root,version,packed} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {dir as home} from './mistvale-evolution-duty-games.mjs'
import {hard} from './mistvale-evolution-duty-hard.mjs'
import {sameAssignment,history} from './mistvale-evolution-entry-sector-archive.mjs'
import {checkedBook,verifyWin} from './mistvale-evolution-entry-archive.mjs'
import {combine} from './mistvale-evolution-march-recover.mjs'
import {witness} from './mistvale-evolution-joint-recover.mjs'
import {previous,run,file} from './mistvale-evolution-supply-hold.mjs'

export {previous}
const revision=version([import.meta.url,...['entry-archive','entry-sector-archive','march-recover',
  'joint-recover','supply-hold','supply-audit','supply-games'].map(t=>'mistvale-evolution-'+t+'.mjs')])
const path=key=>join(home,'recovery',key)
const name=file=>relative(root,file).replaceAll('\\','/')
const load=key=>checkedBook(key,read(join(path(key),'summary.json')))

export function extend(prior,tasks,attempts,extra){
  assert.equal(attempts.length,tasks.length)
  for(const field of ['id','file','link'])assert.equal(new Set(attempts.map(t=>t[field])).size,tasks.length)
  for(const [i,t] of attempts.entries()){
    const p=tasks[i],ref=prior.attempts.find(a=>a.link===p.source)
    assert.ok(ref&&t.file&&t.link)
    assert.deepEqual([ref.id,ref.arm,ref.local,ref.mode,ref.first,ref.result],
      [p.id,p.arm,p.j,'supply-'+p.mode,p.offset,p.control])
    assert.deepEqual([prior.ids[t.j],t.arm,t.local,t.mode,t.first,t.control,t.refusal,t.orders],
      [p.id,p.arm,p.j,'supply-hold-'+p.mode,p.offset,p.source,p.refusal,2])
    sameAssignment(ref,t)
    assert.notEqual(t.result.hash,ref.result.hash)
  }
  const wins=attempts.filter(t=>t.result.win)
  assert.equal(extra.length,wins.length)
  for(const [i,w] of extra.entries()){
    const a=wins[i]
    for(const key of ['id','mode','terrain','combat','players','seat','base','result'])
      assert.deepEqual(w[key],a[key])
    assert.equal(w.result.winner,w.seat)
    assert.deepEqual(w.orders.map(t=>t.offset),[a.first,a.refusal])
    assert.equal(w.origin.source,a.link)
    assert.equal(w.origin.control,a.control)
  }
  return combine(prior,extra)
}

export async function archive({verify=false}={}){
  const prior=load(previous),past=history(prior,load)
  const db=await run({verify:true})
  assert.equal(db.plan.previous,previous)
  const all=hard()
  assert.deepEqual(all.rows.map(t=>t.id),prior.ids)
  const jobs=new Map(all.rows.map(t=>[t.id,t]))
  const audit=w=>verifyWin(jobs.get(w.id),w,packed(join(root,w.file)))
  for(const w of prior.best)audit(w)
  const attempts=db.rows.map(t=>{
    const {id,seat,j,arm,source,offset,refusal,mode,result,link,base}=t
    const job=jobs.get(id)
    assert.equal(t.proof,digest(job.proof))
    assert.equal(base,job.base.hash)
    return {id,j:prior.ids.indexOf(id),local:j,arm,seat,players:job.proof.row.config.sides,
      terrain:job.base.terrain,combat:job.base.combat,base,mode:'supply-hold-'+mode,
      file:name(file(db.dir,j)),link,control:source,first:offset,refusal,orders:2,result}
  })
  const extra=db.wins.map(w=>witness(w.job,w.mode,w.data,w.result,w.origin,verify))
  for(const w of extra)audit(w)
  const union=extend(prior,db.plan.tasks,attempts,extra)
  const full=combine(past.baseline,[...past.extra,...extra])
  assert.deepEqual(full.best,union.best)
  assert.deepEqual(full.remaining,union.remaining)
  assert.equal(full.training.after,union.training.after)
  const cumulative={previous:prior.cumulative.previous,added:full.added,
    improved:full.improved,training:full.training}
  const receipts={'supply-hold':db.summary}
  const body={revision,previous,ids:prior.ids,receipts,attempts,extra,...union,cumulative}
  const key=digest(body),folder=path(key)
  write(folder,'summary',{key,...body},verify)
  const checked=checkedBook(key,read(join(folder,'summary.json')))
  history(checked,load)
  console.log(JSON.stringify({key,attempts:attempts.length,added:union.added,
    improved:union.improved,training:union.training,remaining:union.remaining.length}))
  return {key,folder,body}
}
if(import.meta.main)await archive(parseArgs({options:{verify:{type:'boolean'}}}).values)
