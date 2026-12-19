// Add one assignment to the immutable 1024-seat training index. All
// five attempts are linked. Save one compatible witness per command stream.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join,relative} from 'node:path'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version,root,packed,compress} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {dir} from './mistvale-evolution-duty-games.mjs'
import {hard} from './mistvale-evolution-duty-hard.mjs'
import {history} from './mistvale-evolution-entry-sector-archive.mjs'
import {verifyWin} from './mistvale-evolution-entry-archive.mjs'
import {combine} from './mistvale-evolution-march-recover.mjs'
import {record} from './mistvale-evolution-march-archive.mjs'
import {load} from './mistvale-evolution-bastion-garrison.mjs'
import {run as salvo,home,id} from './mistvale-evolution-detach-hard-salvo.mjs'
import {run as matching} from './mistvale-evolution-detach-hard-matching.mjs'
export const previous='7e1053d4468feb3c66e114fefa37c24fa27c3ba227cc6135a241275c21a514b9'
const revision=version([import.meta.url,...['detach-hard-salvo','detach-hard-matching','detach-hard-verify',
  'march-recover','march-archive','entry-sector-archive','entry-archive'].map(t=>'mistvale-evolution-'+t+'.mjs')])
const name=f=>relative(root,f).replaceAll('\\','/')
export function archive(verify=false){
  const prior=load(previous),past=history(prior,load),db=hard()
  assert.deepEqual(prior.ids,db.rows.map(t=>t.id))
  assert.ok(prior.remaining.includes(id))
  const jobs=new Map(db.rows.map(t=>[t.id,t]))
  const check=w=>verifyWin(jobs.get(w.id),w,packed(join(root,w.file)))
  prior.best.forEach(check)
  const attempts=[],extra=[],receipts={},seen=new Map()
  const audit=join(home,'audit','d3aa95d0ff7337dbc99537891a6624748395c30e092751924aa3e602522dace7')
  const reviews=read(join(audit,'rows.json'))
  assert.equal(digest(reviews),read(join(audit,'summary.json')).hash)
  for(const [kind,run] of Object.entries({matching,salvo})){
    const batch=run({verify:true})
    receipts[kind]={...batch.summary,path:name(batch.db.dir)}
    for(const [index,t] of batch.all.entries()){
      const {job,file,key}=t,{seat,config}=job.proof.row
      const {arm,actual,split,link}=batch.rows[index],mode='detach-'+kind+'-'+arm
      assert.equal(job.id,id)
      assert.deepEqual(job.proof,jobs.get(id).proof)
      const {data,log}=packed(file)
      const auditRow=reviews.find(a=>a.arm===arm)
      assert.equal(auditRow.link,link)
      assert.equal(auditRow.commands,data.hash)
      assert.equal(link,digest([key,data,log]))
      const result=actual.result
      const a={id,j:prior.ids.indexOf(id),seat,players:config.races.length,terrain:job.base.terrain,
        combat:job.base.combat,base:job.base.hash,mode,link,key,file:name(file),first:split.offset,
        round:split.after[1],orders:data.events.length,controlled:log.length,parent:t.task.parent,
        start:t.task.start,review:name(join(audit,arm+'.json')),result}
      attempts.push(a)
      if(!result.win)continue
      const proof=join(batch.db.dir,'proof-'+arm+'-'+id+'.json')
      assert.deepEqual(read(proof),{key,link})
      a.proof=name(proof)
      if(seen.has(result.hash)){
        a.sameAs=seen.get(result.hash)
        continue
      }
      seen.set(result.hash,mode)
      const origin={mode,key,source:link},tag=digest([origin,data])
      const dest=join(home,'wins',tag+'.json.gz')
      if(!verify&&!existsSync(dest))compress(dest,{link:tag,origin,data})
      const w={...record(job,mode,name(dest),data,tag,result),origin}
      check(w)
      extra.push(w)
    }
  }
  const union=combine(prior,extra)
  const full=combine(past.baseline,[...past.extra,...extra])
  assert.deepEqual(full.best,union.best)
  assert.deepEqual(union.added,[id])
  assert.deepEqual(union.improved,[])
  const winner=union.best.find(t=>t.id===id)
  assert.equal(winner.mode,'detach-matching-output')
  assert.equal(extra.length,3)
  const cumulative={previous:prior.cumulative.previous,added:full.added,improved:full.improved,training:full.training}
  const body={revision,previous,ids:prior.ids,receipts,attempts,extra,...union,cumulative}
  const key=digest(body),folder=join(dir,'recovery',key)
  write(folder,'summary',{key,...body},verify)
  const saved=load(key)
  history(saved,load)
  saved.best.forEach(check)
  const receipt={key,index:name(join(folder,'summary.json')),previous,training:saved.training,remaining:saved.remaining,
    added:union.added,winner,attempts,solutions:extra,review:name(join(audit,'rows.json'))}
  write(join(home,'recovery',key),'receipt',receipt,verify)
  console.log(JSON.stringify({key,remaining:receipt.remaining,training:receipt.training,winner:winner.file}))
  return {key,dir:folder,body}
}
if(import.meta.main)archive(process.argv.includes('--verify'))
