// Attach both continuations to their actual failed recruitment program.
// The old programs retain a complete ledger even if neither is improved.
import assert from 'node:assert/strict'
import {join,relative} from 'node:path'
import {parseArgs} from 'node:util'
import {version,root,packed} from './mistvale-evolution-jobs.mjs'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {dir as home} from './mistvale-evolution-duty-games.mjs'
import {hard} from './mistvale-evolution-duty-hard.mjs'
import {history,sameAssignment} from './mistvale-evolution-entry-sector-archive.mjs'
import {checkedBook,verifyWin} from './mistvale-evolution-entry-archive.mjs'
import {witness} from './mistvale-evolution-joint-recover.mjs'
import {combine} from './mistvale-evolution-march-recover.mjs'
import {file} from './mistvale-evolution-lineup-games.mjs'
import {run as contact,compare} from './mistvale-evolution-escort-contact.mjs'
import {previous,run} from './mistvale-evolution-escort-games.mjs'

const revision=version([import.meta.url,...['escort-contact','escort-games','entry-sector-archive','entry-archive',
  'joint-recover','march-recover'].map(t=>'mistvale-evolution-'+t+'.mjs')])
const folder=key=>join(home,'recovery',key)
const load=key=>checkedBook(key,read(join(folder(key),'summary.json')))
export async function archive(verify=false){
  const batch=await run({verify:true})
  const delayed=await contact({verify:true})
  assert.equal(delayed.plan.source,batch.key)
  const timing=compare(batch.rows.filter(t=>t.mode==='portfolio'),delayed.rows)
  const {prior,summary}=batch,past=history(prior,load)
  const old=hard(),byId=new Map(old.rows.map(t=>[t.id,t]))
  assert.deepEqual(old.rows.map(t=>t.id),prior.ids)
  const audit=w=>verifyWin(byId.get(w.id),w,packed(join(root,w.file)))
  for(const w of prior.best)audit(w)
  const attempts=[],extra=[]
  for(const [prefix,group] of [['escort-',batch],['contact-',delayed]]){
    const {records,plan,rows}=group
    for(const [i,t] of plan.tasks.entries()){
      const r=rows[i],{job,control}=records[i],path=file(group.dir,t)
      const {link,data}=packed(path)
      assert.equal(link,r.link)
      assert.equal(link,digest([digest([group.key,t]),data]))
      const parent=prior.attempts.find(p=>p.link===t.link)
      assert.equal(parent.mode,'lineup-'+t.mode)
      assert.equal(parent.result.hash,control.hash)
      assert.deepEqual(parent.result,r.prior.result)
      const {terrain,combat}=data,first=data.events[0]
      const proof=job.proof.row
      const record={id:job.id,mode:prefix+t.mode,j:prior.ids.indexOf(job.id),local:t.local,
        seat:proof.seat,players:proof.config.races.length,terrain,combat,base:job.base.hash,
        parent:t.link,key:group.key,link,file:relative(root,path).replaceAll('\\','/'),
        first:first?.offset??null,orders:data.events.length,result:r.actual.result}
      sameAssignment(parent,record)
      attempts.push(record)
      if(!record.result.win)continue
      assert.ok(r.orders&&r.start>5)
      const origin={key:group.key,parent:t.link,source:link,local:t.local}
      const w=witness(job,record.mode,data,record.result,origin,verify)
      audit(w)
      extra.push(w)
    }
  }
  const union=combine(prior,extra),all=combine(past.baseline,[...past.extra,...extra])
  assert.deepEqual(union.best,all.best)
  assert.deepEqual(union.remaining,all.remaining)
  assert.equal(union.added.length,new Set(extra.map(t=>t.id)).size)
  const {added,improved,training}=all
  const cumulative={previous:prior.cumulative.previous,added,improved,training}
  const body={revision,previous,ids:prior.ids,receipts:{escort:summary,contact:delayed.summary,timing},attempts,extra,...union,cumulative}
  const key=digest(body)
  const dir=extra.length?folder(key):join(root,'training/mistvale/evolution/escort-review',key)
  write(dir,'summary',{key,...body},verify)
  history(checkedBook(key,read(join(dir,'summary.json'))),load)
  console.log(JSON.stringify({key,dir,added:union.added,training:union.training,remaining:union.remaining.length}))
  return {key,dir,body}
}
if(import.meta.main)await archive(parseArgs({options:{verify:{type:'boolean'}}}).values.verify)
