// Merge sealed hard-training results without rerunning a game. Retain
// every attempt and every winning proof, including superseded solutions.
import assert from 'node:assert/strict'
import {join,relative} from 'node:path'
import {parseArgs} from 'node:util'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {root,version,packed} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {dir as home} from './mistvale-evolution-duty-games.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {check} from './mistvale-evolution-rendezvous-play.mjs'
import {record} from './mistvale-evolution-march-archive.mjs'
import {combine} from './mistvale-evolution-march-recover.mjs'
import {witness} from './mistvale-evolution-joint-recover.mjs'
import {trials as incumbent} from './mistvale-evolution-joint-reach-games.mjs'
import {trials as muster} from './mistvale-evolution-muster-games.mjs'
import {trials as vigil} from './mistvale-evolution-vigil-games.mjs'
import {trials as hold} from './mistvale-evolution-vigil-hold-games.mjs'

export const previous='4fc3a7b2eb2d5b19666322c9fa82cd348942af6a741d9d6cd773c8020ae02f6f'
const arms=[['muster',muster],['vigil',vigil],['vigil-hold',hold]]
const revision=version([import.meta.url,...['duty-trial','duty-rescue','march-recover',
  'march-archive','joint-recover','joint-reach-games','rendezvous-play','rescue',
  ...arms.map(([name])=>name+'-games')].map(t=>'mistvale-evolution-'+t+'.mjs')])
const name=file=>relative(root,file).replaceAll('\\','/')
const path=key=>join(home,'recovery',key)

export function checkedBook(key,book){
  const {key:saved,...body}=book
  assert.equal(key,saved)
  assert.equal(digest(body),key)
  const seen=new Set(body.best.map(t=>t.id))
  assert.equal(seen.size,body.best.length)
  assert.equal(body.ids.length,new Set(body.ids).size)
  assert.deepEqual(body.recovered,body.best.map(t=>t.id))
  assert.deepEqual(body.recovered,body.ids.filter(id=>seen.has(id)))
  assert.deepEqual(body.remaining,body.ids.filter(id=>!seen.has(id)))
  assert.equal(body.training.after+body.remaining.length,body.training.total)
  assert.equal(body.training.after-body.training.before,body.added.length)
  return body
}
const load=key=>checkedBook(key,read(join(path(key),'summary.json')))

export function verifyWin(job,w,copy){
  const {contact,origin,...entry}=w
  assert.equal(copy.link,w.link)
  if(origin){
    assert.deepEqual(copy.origin,origin)
    assert.equal(digest([origin,copy.data]),w.link)
  }
  const {data}=copy
  assert.equal(traceHash(data.trace),w.result.hash)
  const result=check(job,data)
  assert.equal(result.win,true)
  assert.deepEqual(record(job,w.mode,w.file,data,copy.link,result),entry)
}

export function indexAttempt(mode,job,original,stored,unpacked){
  const {row,data}=unpacked
  assert.deepEqual(stored,row)
  assert.equal(row.j,job.j)
  assert.equal(row.id,job.id)
  assert.equal(row.seat,job.proof.row.seat)
  assert.equal(row.players,job.proof.row.config.races.length)
  assert.equal(row.terrain,job.proof.row.terrain)
  assert.equal(digest([job.key,data]),row.link)
  const {control,trial}=row.results
  assert.deepEqual(control,original)
  assert.equal(control.win,false)
  assert.equal(traceHash(job.base.trace),control.hash)
  assert.equal(traceHash(data.trace),trial.hash)
  assert.deepEqual(check(job,data),trial)
  return {id:job.id,j:job.j,mode,file:name(job.file),link:row.link,seat:row.seat,
    players:row.players,terrain:row.terrain,combat:data.combat,base:control.hash,
    first:data.events[0]?.offset??null,orders:data.events.length,result:trial}
}

export function merge(prior,attempts,extra,modes){
  assert.equal(attempts.length,prior.ids.length*modes.length)
  const pending=attempts.filter(t=>t.result.win)
  assert.equal(extra.length,pending.length)
  assert.equal(modes.length,new Set(modes).size)
  assert.deepEqual(attempts.map(t=>[t.mode,t.id,t.j]),modes.flatMap(mode=>
    prior.ids.map((id,j)=>[mode,id,j])))
  for(const [i,w] of extra.entries()){
    const a=pending[i]
    for(const field of ['id','mode','seat','players','terrain','combat','base','result'])
      assert.deepEqual(a[field],w[field])
    assert.equal(w.origin.source,a.link)
    assert.equal(a.orders,w.orders.length)
    assert.equal(w.seat,w.result.winner)
  }
  const union=combine(prior,extra)
  // Independently confirm the duration, casualties, then order count
  // ranking and the earlier proof's precedence when all three are tied.
  for(const best of union.best){
    const candidates=[...prior.best,...extra].filter(t=>t.id===best.id)
    assert.ok(candidates.every(t=>t.result.win&&t.result.winner===t.seat))
    const [winner]=candidates.sort((a,b)=>a.result.rounds-b.result.rounds||
      a.result.losses-b.result.losses||a.orders.length-b.orders.length)
    assert.equal(winner,best)
  }
  return union
}

export function archive({verify=false}={}){
  const prior=load(previous),older=load(prior.previous),baseline=load(prior.cumulative.previous)
  assert.equal(older.previous,prior.cumulative.previous)
  assert.deepEqual(older.ids,prior.ids)
  assert.deepEqual(baseline.ids,prior.ids)
  const history=[...older.extra,...prior.extra]
  assert.deepEqual(combine(baseline,history).best,prior.best)
  const ref=incumbent.readTrial('hard','reach')
  assert.deepEqual(ref.summary,prior.receipts.reach)
  assert.deepEqual(ref.jobs.map(t=>t.id),prior.ids)
  const jobs=new Map(ref.jobs.map(job=>[job.id,job]))
  const audit=w=>verifyWin(jobs.get(w.id),w,packed(join(root,w.file)))
  for(const w of prior.best)audit(w)

  // Require every book to be sealed and tied to the same assignments,
  // controllers, and original training source before saving new witnesses.
  const books=arms.map(([mode,trials])=>{
    const db=trials.readTrial('hard',mode)
    assert.equal(db.plan.mode,mode)
    for(const k of ['group','source','tasks','model','policy','base'])assert.deepEqual(db.plan[k],ref.plan[k])
    return {mode,trials,db}
  })
  const attempts=[],wins=[],receipts={}
  for(const {mode,trials,db} of books){
    receipts[mode]=db.summary
    for(const [j,job] of db.jobs.entries()){
      const unpacked=trials.unpack(job)
      const t=indexAttempt(mode,job,ref.rows[j].results.control,db.rows[j],unpacked)
      attempts.push(t)
      if(t.result.win)wins.push({job,data:unpacked.data,t})
    }
  }
  const extra=wins.map(({job,data,t})=>witness(job,t.mode,data,t.result,
    {mode:t.mode,source:t.link},verify))
  for(const w of extra)audit(w)
  const union=merge(prior,attempts,extra,arms.map(([mode])=>mode))
  const net=combine(baseline,[...history,...extra])
  assert.deepEqual(net.best,union.best)
  assert.deepEqual(net.remaining,union.remaining)
  assert.equal(net.training.after,union.training.after)
  const cumulative={previous:prior.cumulative.previous,added:net.added,
    improved:net.improved,training:net.training}
  const body={revision,previous,ids:prior.ids,receipts,attempts,extra,...union,cumulative}
  const key=digest(body),folder=path(key)
  write(folder,'summary',{key,...body},verify)
  checkedBook(key,read(join(folder,'summary.json')))
  console.log(JSON.stringify({key,attempts:attempts.length,wins:extra.length,added:union.added,
    improved:union.improved,training:union.training,remaining:union.remaining.length}))
  return {key,folder,body}
}
if(import.meta.main){
  const {values}=parseArgs({options:{verify:{type:'boolean'}}})
  archive(values)
}
