// Append both successful and unsuccessful paired continuations. Rebuild
// the preferred winning proof from the cumulative root before sealing.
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
import {previous,run,inspect} from './mistvale-evolution-mandate-chain.mjs'

const revision=version([import.meta.url,...['entry-archive','entry-sector-archive','march-recover',
  'joint-recover','mandate-chain','supply-games'].map(t=>'mistvale-evolution-'+t+'.mjs')])
const folder=key=>join(home,'recovery',key)
const load=key=>checkedBook(key,read(join(folder(key),'summary.json')))
export function verifyChain(previous,source,attempts){
  assert.deepEqual([...new Set(attempts.map(a=>a.id))],previous.remaining)
  for(const field of ['file','link','control'])assert.equal(new Set(attempts.map(a=>a[field])).size,attempts.length)
  for(const a of attempts){
    const ref=source.attempts.find(t=>t.link===a.control)
    assert.ok(ref)
    sameAssignment(ref,a)
    assert.deepEqual([a.arm,a.local,a.first,a.mode],[ref.arm,ref.local,ref.first,'chain-'+ref.mode])
    assert.ok(!ref.result.win)
    if(a.formation){
      assert.ok(a.orders>1&&a.formation.offset>a.first)
    }else{
      assert.equal(a.orders,1)
      assert.deepEqual(a.result,ref.result)
    }
  }
}
export async function archive({verify=false}={}){
  const prior=load(previous),past=history(prior,load),source=load(prior.previous)
  const db=await run({verify:true})
  assert.equal(db.plan.source,source.receipts.supply.key)
  const all=hard()
  assert.deepEqual(all.rows.map(t=>t.id),prior.ids)
  const jobs=new Map(all.rows.map(t=>[t.id,t]))
  const audit=w=>verifyWin(jobs.get(w.id),w,packed(join(root,w.file)))
  for(const w of prior.best)audit(w)
  const attempts=db.rows.map((r,i)=>{
    const job=jobs.get(r.id)
    assert.equal(r.proof,digest(job.proof))
    assert.equal(r.index,i)
    return {id:r.id,j:prior.ids.indexOf(r.id),local:r.j,arm:r.arm,seat:r.seat,
      players:job.proof.row.config.races.length,terrain:job.base.terrain,combat:job.base.combat,
      base:job.base.hash,mode:'chain-supply-'+r.mode,file:relative(root,db.jobs[i].file).replaceAll('\\','/'),
      link:r.link,control:r.source,first:r.offset,orders:r.orders,formation:r.first,result:r.result}
  })
  verifyChain(prior,source,attempts)
  const extra=[]
  for(const [j,a] of attempts.entries()){
    if(!a.result.win)continue
    const {data}=inspect(db.jobs[j])
    const origin={key:db.key,j,source:a.link,control:a.control,formation:a.formation}
    const w=witness(jobs.get(a.id),a.mode,data,a.result,origin,verify)
    audit(w)
    extra.push(w)
  }
  const union=combine(prior,extra),full=combine(past.baseline,[...past.extra,...extra])
  assert.deepEqual(union.best,full.best)
  assert.deepEqual(union.remaining,full.remaining)
  const cumulative={previous:prior.cumulative.previous,added:full.added,
    improved:full.improved,training:full.training}
  const receipts={'mandate-chain':db.summary}
  const body={revision,previous,ids:prior.ids,receipts,attempts,extra,...union,cumulative}
  const key=digest(body)
  write(folder(key),'summary',{key,...body},verify)
  history(load(key),load)
  console.log(JSON.stringify({key,attempts:attempts.length,added:union.added,
    improved:union.improved,training:union.training,remaining:union.remaining.length}))
  return {key,body}
}
if(import.meta.main)await archive(parseArgs({options:{verify:{type:'boolean'}}}).values)
