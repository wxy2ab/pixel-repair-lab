import assert from 'node:assert/strict'
import {join,relative} from 'node:path'
import {existsSync} from 'node:fs'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version,root,packed,compress} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {dir as base} from './mistvale-evolution-duty-games.mjs'
import {history} from './mistvale-evolution-entry-sector-archive.mjs'
import {verifyWin} from './mistvale-evolution-entry-archive.mjs'
import {combine} from './mistvale-evolution-march-recover.mjs'
import {record} from './mistvale-evolution-march-archive.mjs'
import {load} from './mistvale-evolution-bastion-garrison.mjs'
import {home,previous} from './mistvale-evolution-bastion-hard-source.mjs'
import {survey} from './mistvale-evolution-detach-hard-survey.mjs'
import {inspect} from './mistvale-evolution-sentry-hard-games.mjs'
import {hard} from './mistvale-evolution-duty-hard.mjs'
const revision=version([import.meta.url,...['bastion-hard-source','pivot-hard-raid','bastion-hard-split',
  'bastion-hard-stock','bastion-hard-build','bastion-hard-transfer','sentry-hard-games','march-recover','march-archive',
  'entry-sector-archive','entry-archive'].map(t=>'mistvale-evolution-'+t+'.mjs')])
const name=f=>relative(root,f).replaceAll('\\','/')
export const groups={
  "split": "665e02594b45d656b28db0dd3337d661932b9266cafad50558ef3a246ee24055",
  "stock": "e5760daf75bf47e9dbfb90bcadfabc409960cded559154e2793f340acc0edc93",
  "build": "bfb6f6e6219fc18fb326b9245013b790f11fcf653b34673b9854b85d0e8623b9",
  "transfer": "0f4a8c9eceab5574c2408febbb870c603dfd28c6b234bb3f2d947c5a8f621918"
}
export function sealed(){
  const prior=load(previous),{pool}=survey({verify:true}),db=hard()
  assert.deepEqual(prior.ids,db.rows.map(t=>t.id))
  const jobs=new Map(db.rows.map(t=>[t.id,t]))
  const receipts={},games=[]
  for(const [kind,key] of Object.entries(groups)){
    const dir=join(home,key)
    const plan=read(join(dir,'plan.json')),rows=read(join(dir,'rows.json')),summary=read(join(dir,'summary.json'))
    assert.equal(key,digest(plan));assert.equal(summary.key,key)
    assert.equal(digest(rows),summary.hash)
    assert.equal(plan.driver.previous,previous)
    assert.equal(rows.length,plan.targets.length)
    assert.equal(summary.n,rows.length)
    receipts[kind]={...summary,path:name(dir)}
    for(const [i,task] of plan.targets.entries()){
      const {arm,id,parent}=task,job=jobs.get(id)
      assert.ok(prior.remaining.includes(id))
      const src=pool.find(p=>p.link===parent&&p.job.id===id)
      assert.deepEqual(task.controller,src.controller)
      assert.deepEqual(job.proof,src.job.proof)
      assert.equal(src.job.id,id)
      const file=join(dir,arm,id+'.json.gz'),sample=packed(file),t={job,file,task,key:digest([key,task])}
      const row=inspect({roots:{[id]:src}},t)
      assert.deepEqual(rows[i],row)
      assert.equal(digest(sample.data.trace.slice(0,task.prefix.n)),task.prefix.hash)
      if(row.split)assert.deepEqual(sample.data.trace.slice(0,row.split.offset),src.data.trace.slice(0,row.split.offset))
      const proof=join(dir,'proof-'+arm+'-'+id+'.json')
      if(row.actual.result.win)assert.deepEqual(read(proof),{key:row.key,link:row.link})
      games.push({kind,row,sample,src,proof,job,file})
    }
  }
  const get=label=>games.find(t=>t.row.arm===label&&t.row.id==='1-74').sample
  assert.deepEqual(get('single').data.trace,get('path').data.trace)
  assert.deepEqual(get('single').data.result,get('path').data.result)
  assert.equal(get('path').log.length,1)
  assert.equal(get('single').log.length,1)
  return {games,jobs,receipts,prior}
}
export function archive(verify=false){
  const {games,jobs,receipts,prior}=sealed(),past=history(prior,load)
  const check=w=>verifyWin(jobs.get(w.id),w,packed(join(root,w.file)))
  prior.best.forEach(check)
  const attempts=[],extra=[],seen=new Map()
  for(const {kind,row,sample,proof,job,file} of games){
    const {id,arm,key,link,actual,start,parent,split}=row,{data,log}=sample
    const mode='bastion-hard-'+kind+'-'+arm,{seat,config}=job.proof.row,result=actual.result
    const a={id,j:prior.ids.indexOf(id),seat,players:config.races.length,terrain:job.base.terrain,
      combat:job.base.combat,base:job.base.hash,mode,link,key,file:name(file),first:split?.offset??null,
      round:split?.after?.[1]??null,orders:data.events.length,controlled:log.length,parent,start,result}
    attempts.push(a)
    if(!result.win)continue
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
  const union=combine(prior,extra)
  const full=combine(past.baseline,[...past.extra,...extra])
  assert.deepEqual(full.best,union.best)
  assert.ok(union.added.includes('1-74'))
  assert.deepEqual(union.improved,[])
  const winners=union.best.filter(t=>union.added.includes(t.id))
  const cumulative={previous:prior.cumulative.previous,added:full.added,improved:full.improved,training:full.training}
  const body={revision,previous,ids:prior.ids,receipts,attempts,extra,...union,cumulative}
  const key=digest(body),folder=join(base,'recovery',key)
  write(folder,'summary',{key,...body},verify)
  const saved=load(key)
  history(saved,load)
  saved.best.forEach(check)
  const receipt={key,index:name(join(folder,'summary.json')),previous,training:saved.training,remaining:saved.remaining,
    added:union.added,winners,attempts,solutions:extra}
  write(join(home,'recovery',key),'receipt',receipt,verify)
  console.log(JSON.stringify({key,remaining:receipt.remaining,training:receipt.training,winners:winners.map(t=>t.file)}))
  return {key,dir:folder,body}
}
if(import.meta.main)archive(process.argv.includes('--verify'))
