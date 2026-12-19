// Continue only the unresolved cases from a validated training stage.
// The first chain link is the verified validation record, including every
// prior unsuccessful opening. Neither the model nor the source batch is edited.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {lock} from './train-mistvale-v13-auto.mjs'
import {digest,read,save,stagePath} from './mistvale-v13-auto-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {root,packed,compress,version} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {validation} from './mistvale-evolution-validation.mjs'
import {explore,nextBranch} from './mistvale-evolution-explore.mjs'
import {inspect} from './mistvale-evolution-expeditions.mjs'
import {withOrders} from './mistvale-evolution-openings.mjs'
import {confirm} from './mistvale-evolution-confirm.mjs'

const base=join(root,'training/mistvale/evolution'),tag='deepen-training/'
const source=()=>version([import.meta.url,'mistvale-evolution-validation.mjs'])
const paths=(stage,budget)=>{
  const name='river-'+stage+'-'+budget
  return {input:join(base,'validation',name),dir:join(base,'deepening',name)}
}
const archived=(input,i)=>packed(join(input,'games',i+'.json.gz'))
if(workerData?.startsWith?.(tag)){
  const {stage,budget,until,key,verify}=JSON.parse(workerData.slice(tag.length))
  const {input,dir}=paths(stage,budget)
  const cfg=read(join(dir,'config.json'))
  assert.equal(cfg.source,source())
  assert.equal(digest(cfg),key)
  installRankCache(runtime())
  await batch(new URL(import.meta.url),workerData,null,job=>{
    const {i,origin}=job
    const {row}=packed(join(stagePath(join(base,'river'),stage),'search',i+'.json.gz'))
    assert.equal(digest(row),origin)
    assert.ok(Number.isSafeInteger(row.config.seed)&&row.config.seed>0&&row.config.seed<0x80000000)
    assert.ok(row.split===undefined||row.split==='search')
    const {result}=archived(input,i)
    assert.equal(digest(result),job.hash)
    const archive=result.extra,{records}=archive
    assert.ok(!archive.win&&records.length>0)
    const before=records.length,initial=inspect(row,archive)
    let link=digest([key,job])
    const file=n=>join(dir,'games',String(i),n+'.json.gz')
    while(records.length<=until&&!archive.win&&existsSync(file(records.length))){
      const {prev,hash,record,restored,win}=packed(file(records.length))
      assert.equal(link,prev)
      assert.equal(hash,digest([prev,record,restored,win]))
      assert.ok(Number.isSafeInteger(restored)&&restored>=archive.restored)
      records.push(record)
      if(win)archive.win=win
      archive.restored=restored
      link=hash
    }
    if(!verify&&!archive.win&&records.length<=until){
      inspect(row,archive)
      explore(row,cfg.pool,until,archive,({records,restored,win=null})=>{
        const dest=file(records.length-1),prev=link,record=records.at(-1)
        assert.ok(!existsSync(dest))
        link=digest([prev,record,restored,win])
        compress(dest,{prev,hash:link,record,restored,win})
      })
    }
    assert.ok(archive.win||records.length===until+1||!nextBranch(records))
    const spent=inspect(row,archive)-initial
    const {win,restored}=archive
    if(verify&&win){
      const p=withOrders(()=>confirm(row,cfg.pool,win.edits,records.at(-1).outcome))
      assert.equal(digest(p.points),digest(win.points))
      assert.equal(p.trace.length,win.actions)
    }
    return {i,link,added:records.length-before,attempts:records.length-1,spent,restored,
      win:!!win,actions:win?.actions??0,solution:win?.points.map(t=>[t.round,t.kind,t.a.name])??[]}
  })
}
export async function deepen({stage=5,budget=4,until=8,threads=8,verify=false}={}){
  assert.ok(Number.isSafeInteger(until)&&until>budget)
  const book=await validation({stage,budget,threads,verify:true}),{input,dir}=paths(stage,budget)
  const old=read(join(input,'config.json'))
  assert.equal(digest(old),book.key)
  const jobs=[],hashes=[]
  for(const t of old.jobs){
    const {result}=archived(input,t.i),hash=digest(result)
    hashes.push(hash)
    if(result.extra&&!result.extra.win)jobs.push({...t,hash})
  }
  assert.equal(digest(hashes),book.games)
  assert.equal(jobs.length,book.trainingMaps-book.combined)
  const cfg={source:source(),stage,budget,input:digest(book),pool:old.pool,jobs}
  const key=digest(cfg),unlock=verify?()=>{}:lock(dir)
  function record(name,data){
    const f=join(dir,name+'.json')
    if(verify||existsSync(f))assert.equal(digest(read(f)),digest(data))
    else save(f,data)
  }
  try{
    record('config',cfg)
    const stamp=tag+JSON.stringify({stage,budget,until,key,verify})
    const games=await batch(new URL(import.meta.url),stamp,jobs,null,threads)
    const won=games.filter(t=>t.win),sum=k=>games.reduce((s,t)=>s+t[k],0)
    const report={stage,budget,until,key,maps:jobs.length,won:won.map(t=>t.i),
      combined:book.combined+won.length,trials:sum('added'),spent:sum('spent'),
      restored:sum('restored'),replayed:sum('actions')}
    record('until-'+until,{...report,games})
    return report
  }finally{unlock()}
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{stage:{type:'string'},budget:{type:'string'},
    until:{type:'string'},threads:{type:'string'},verify:{type:'boolean'}}})
  for(const k in v)if(k!=='verify')v[k]=Number(v[k])
  console.log(await deepen(v))
}
