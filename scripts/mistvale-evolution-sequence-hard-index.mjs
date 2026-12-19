// Extend only the fixed 1016 / 1024 training book. Explicit sealed source
// keys make the result independent of concurrent and incomplete searches.
// Re-run with the identical --key arguments and --verify to check read-only.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join,relative} from 'node:path'
import {parseArgs} from 'node:util'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version,root,packed,compress} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {dir as base} from './mistvale-evolution-duty-games.mjs'
import {hard} from './mistvale-evolution-duty-hard.mjs'
import {history} from './mistvale-evolution-entry-sector-archive.mjs'
import {verifyWin} from './mistvale-evolution-entry-archive.mjs'
import {combine} from './mistvale-evolution-march-recover.mjs'
import {record} from './mistvale-evolution-march-archive.mjs'
import {load} from './mistvale-evolution-bastion-garrison.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {inspect} from './mistvale-evolution-sentry-hard-games.mjs'
import {home,previous,sources,key as baseline} from './mistvale-evolution-sequence-hard-games.mjs'
import {keys as archiveKeys} from './mistvale-evolution-sequence-hard-review.mjs'
const revision=version([import.meta.url,...['sequence-hard-games','sequence-hard-review','crossfire-hard-games',
 'sentry-hard-games','entry-sector-archive','entry-archive','march-archive','march-recover',
 'rescue','rendezvous-play'].map(s=>'mistvale-evolution-'+s+'.mjs')])
const fileName=f=>relative(root,f).replaceAll('\\','/')
const fixed='1a54d4084df66ab54a535a252c22a79fd29d01f5f0835928ce6501969a693a14'
const boost='7202865ad71811f2922c5685c175e1f3b5f0c69a8c9492e66caa7a46f5bec001'
const validKey=k=>assert.match(k,/^[a-f0-9]{64}$/)
function select(keys){
  assert.ok(Array.isArray(keys)&&keys.length,'Pass one or more explicit --key hashes')
  keys.forEach(validKey)
  assert.equal(keys.length,new Set(keys).size,'Duplicate source')
  return keys.toSorted()
}
function receipt(rows,key){
  return {key,hash:digest(rows),n:rows.length,changed:rows.filter(t=>t.split).length,
    unique:new Set(rows.map(t=>t.actual.result.hash)).size,
    wins:rows.filter(t=>t.actual.result.win).map(t=>[t.id,t.arm,t.link])}
}
export function sealed(keys){
  const selected=select(keys)
  assert.equal(previous,fixed)
  const prior=load(previous),db=hard(),{roots}=sources()
  assert.deepEqual([prior.training.total,prior.training.after],[1024,1016])
  assert.deepEqual(prior.ids,db.rows.map(t=>t.id))
  assert.deepEqual(Object.keys(roots).sort(),prior.remaining.toSorted())
  const jobs=new Map(db.rows.map(t=>[t.id,t]))
  const anchor=read(join(home,archiveKeys.press,'plan.json'))
  assert.equal(digest(anchor),archiveKeys.press)
  const games=[],receipts={},files=new Set()
  for(const key of selected){
    const dir=join(home,key),plan=read(join(dir,'plan.json'))
    assert.equal(digest(plan),key)
    assert.equal(plan.driver.previous,previous)
    assert.equal(plan.driver.key,baseline)
    assert.equal(plan.driver.revision,anchor.driver.revision)
    assert.equal(plan.revision,anchor.revision)
    assert.equal(plan.fit,anchor.fit)
    validKey(plan.driver.source)
    const rows=read(join(dir,'rows.json')),meta=read(join(dir,'summary.json'))
    assert.ok(rows.length)
    assert.equal(rows.length,plan.targets.length)
    assert.deepEqual(meta,receipt(rows,key))
    receipts[key]={...meta,path:fileName(dir),source:plan.driver.source}
    for(const [i,task]of plan.targets.entries()){
      const {arm,id,prefix,start}=task
      assert.ok(prior.remaining.includes(id))
      assert.match(arm,/^[a-zA-Z0-9_-]+$/)
      const src=roots[id],job=jobs.get(id),seat=job.proof.row.seat
      assert.deepEqual(job.proof,src.job.proof)
      assert.equal(task.parent,src.link)
      assert.deepEqual(task.controller,src.controller)
      assert.equal(prefix.n,src.data.trace.findIndex(([k,r])=>k===seat&&r===start))
      assert.ok(prefix.n>0)
      const file=join(dir,arm,id+'.json.gz'),sample=packed(file)
      assert.ok(!files.has(file))
      files.add(file)
      const row=inspect({roots},{job,task,file,key:digest([key,task])})
      assert.deepEqual(rows[i],row)
      assert.equal(traceHash(sample.data.trace),row.actual.result.hash)
      assert.deepEqual(sample.data.trace.slice(0,prefix.n),src.data.trace.slice(0,prefix.n))
      if(row.split)assert.deepEqual(sample.data.trace.slice(0,row.split.offset),src.data.trace.slice(0,row.split.offset))
      const proof=join(dir,'proof-'+arm+'-'+id+'.json')
      if(row.actual.result.win){
        assert.ok(row.split)
        assert.equal(sample.data.result.winner,seat)
        assert.deepEqual(read(proof),{key:row.key,link:row.link})
      }
      games.push({source:key,row,job,file,proof,sample})
    }
  }
  return {prior,jobs,games,receipts}
}
export function archive({keys,verify=false}={}){
  const {prior,jobs,games,receipts}=sealed(keys)
  const past=history(prior,load)
  const check=w=>verifyWin(jobs.get(w.id),w,packed(join(root,w.file)))
  prior.best.forEach(check)
  const attempts=[],extra=[],seen=new Map()
  for(const {source,row,job,sample,file,proof}of games){
    const {id,arm,key,link,actual,start,parent,split}=row,{data,log}=sample
    const mode='sequence-'+source.slice(0,12)+'-'+arm
    const {seat,config}=job.proof.row,result=actual.result
    const a={id,j:prior.ids.indexOf(id),seat,players:config.races.length,terrain:job.base.terrain,
      combat:job.base.combat,base:job.base.hash,mode,source,arm,link,key,file:fileName(file),
      first:split?.offset??null,round:split?.after?.[1]??null,orders:data.events.length,
      controlled:log.length,parent,start,result}
    attempts.push(a)
    if(!result.win)continue
    a.proof=fileName(proof)
    const signature=id+'-'+result.hash
    if(seen.has(signature)){a.sameAs=seen.get(signature);continue}
    seen.set(signature,mode)
    const origin={mode,key,source:link},tag=digest([origin,data])
    const dest=join(home,'wins',tag+'.json.gz')
    const copy={link:tag,origin,data}
    const w={...record(job,mode,fileName(dest),data,tag,result),origin}
    verifyWin(job,w,copy)
    if(!verify&&!existsSync(dest))compress(dest,copy)
    check(w)
    extra.push(w)
  }
  if(!extra.length)return {key:null,previous,attempts,receipts,training:prior.training,remaining:prior.remaining}
  const union=combine(prior,extra),full=combine(past.baseline,[...past.extra,...extra])
  assert.deepEqual(full.best,union.best)
  assert.deepEqual(union.added.toSorted(),[...new Set(extra.map(t=>t.id))].sort())
  assert.deepEqual(union.improved,[])
  const cumulative={previous:prior.cumulative.previous,added:full.added,improved:full.improved,training:full.training}
  const body={revision,previous,ids:prior.ids,receipts,attempts,extra,...union,cumulative}
  const key=digest(body),folder=join(base,'recovery',key)
  write(folder,'summary',{key,...body},verify)
  const saved=load(key)
  history(saved,load)
  saved.best.forEach(check)
  const winners=saved.best.filter(t=>union.added.includes(t.id))
  const result={key,index:fileName(join(folder,'summary.json')),previous,training:saved.training,
    remaining:saved.remaining,added:union.added,winners,attempts,solutions:extra,receipts}
  write(join(home,'recovery',key),'receipt',result,verify)
  return result
}
export function selfTest(){
  assert.throws(()=>select(['..']))
  assert.throws(()=>select([boost,boost]))
  assert.deepEqual(select([archiveKeys.press,boost]),[boost,archiveKeys.press])
  const t=archive({keys:[boost,archiveKeys.press],verify:true})
  assert.equal(t.key,null)
  assert.equal(t.attempts.length,13)
  assert.equal(t.remaining.length,8)
  assert.equal(t.training.after,1016)
  return t
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{key:{type:'string',multiple:true},verify:{type:'boolean'},'self-test':{type:'boolean'}}})
  const t=v['self-test']?selfTest():archive({keys:v.key,verify:v.verify})
  console.log(JSON.stringify({key:t.key,previous:t.previous,index:t.index,attempts:t.attempts.length,
    training:t.training,added:t.added??[],remaining:t.remaining}))
}
