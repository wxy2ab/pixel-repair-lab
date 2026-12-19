// Retain the short search, and test another child of each archived game.
// Pass 1 widens the original move. Later passes fork the incumbent line
// (or a promising loss) and keep the earlier interventions in the replay.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {workerData,isMainThread} from 'node:worker_threads'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version,compress,packed} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {batch} from './mistvale-parallel.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {evaluate} from './mistvale-evolution-duel-games.mjs'
import {roots,readPursuit} from './mistvale-evolution-duel-pursuit.mjs'
import {atPoints} from './mistvale-evolution-observe-data.mjs'
import {bestIndex,pathKey} from './mistvale-evolution-fork-order.mjs'
import {opponentEngine} from './mistvale-evolution-contact-correction.mjs'
import {proposal,readTrials,home} from './mistvale-evolution-contact-trials.mjs'
import {auditWide} from './mistvale-evolution-contact-wide.mjs'

const revision=version([import.meta.url,...['contact-search','contact-field','contact-wide',
  'contact-correction','fork-order','fork-chain','duel-games','observe-data'].map(k=>'mistvale-evolution-'+k+'.mjs')])
export const dir=join(home,'expand',revision)
const tag='expand/'+revision
const json=(d,name)=>read(join(d,name+'.json'))
const folder=n=>join(dir,'pass-'+n)
const output=(n,j)=>join(folder(n),'games',j+'.json.gz')

function parentRecord(record,entry){
  if(!entry.file)return record
  const {data,link,input}=packed(entry.file)
  assert.equal(entry.link,link)
  assert.equal(link,digest([input,data]))
  assert.equal(data.hash,entry.result.hash)
  return {...record,base:{...data,win:entry.result.win}}
}
export function order(history,n){
  const top=bestIndex(history)
  const tail=history.map((_,i)=>i).reverse()
  return [...new Set(n%3===0&&!history[top].result.win?[0,...tail]:[top,...tail])]
}
function next(M,{record,history,n,initial}){
  const known=new Set(history.map(t=>pathKey(t.chain)))
  if(n===1&&initial){
    const [audit]=atPoints(M,record,[initial.point],v=>auditWide(M,v,initial))
    if(!audit.next)return {audit}
    const point={...initial.point,options:{wide:[audit.next.action]}}
    return {audit,parent:0,chain:[{point,arm:'wide'}]}
  }
  for(const parent of order(history,n)){
    const entry=history[parent],source=parentRecord(record,entry)
    const after=entry.chain.at(-1)?.point.offset??-1
    const skip=history.filter(t=>t.parent===parent).map(t=>t.chain.at(-1).point.offset)
    const p=proposal(M,source,{after,skip,start:n%3===0?1:3})
    if(!p)continue
    // The board may have changed. Never reuse predicted later positions as orders.
    const arm=n%3===2?'five':n%3===0?'one':'three'
    const chain=[...entry.chain,{point:p.point,arm}]
    assert.ok(!known.has(pathKey(chain)))
    return {parent,chain,forecast:p.trees[arm].ranks.find(r=>!r.original)}
  }
  return {}
}
if(workerData?.startsWith?.(tag+'/')){
  const M=runtime()
  installKnownForts(M)
  if(workerData!==tag+'/confirm')installRankCache(M)
  const observer=opponentEngine(M)
  await batch(new URL(import.meta.url),workerData,null,t=>{
    if(workerData===tag+'/plan')return next(observer,t)
    return evaluate(M,t.record,t.chain,t.file,t.repeat,t.repeat)
  })
}
function prep(){
  const db=roots(),source=readPursuit(),base=readTrials('hard')
  assert.deepEqual(base.rows.map(t=>t.id),source.remaining)
  const records=source.remaining.map(id=>db.rows.find(t=>t.id===id))
  const cases=base.rows.map(({id,j,proposal,original,aliases,links,results})=>{
    const record=records[j]
    assert.equal(original.hash,record.base.hash)
    const history=[{chain:[],result:original}]
    if(proposal)for(const arm of new Set(Object.values(aliases))){
      const file=join(base.dir,'games',j+'-'+arm+'.json.gz')
      const chain=[{point:proposal.point,arm}]
      const t=evaluate(null,record,chain,file,true)
      assert.equal(t.link,links[arm])
      assert.deepEqual(t.result,results[arm])
      history.push({parent:0,chain,file,...t})
    }
    return {id,j,history}
  })
  return {records,cases,base,source}
}
async function step(ctx,n,threads,verify,repeat){
  const {cases,records,base,source}=ctx,d=folder(n)
  const locked=verify||repeat||existsSync(join(d,'summary.json'))
  const plan={revision,n,initial:digest(base.summary),prior:digest(source.summary),
    inputs:cases.map(({id,history})=>[id,history.map(t=>t.link??t.result.hash)])}
  write(d,'plan',plan,locked)
  const path=join(d,'edits.json.gz')
  if(!existsSync(path)||verify){
    if(locked)assert.ok(existsSync(path))
    const lists=cases.map(({history,j})=>({history,record:records[j],initial:base.rows[j].proposal,n}))
    const out=await batch(new URL(import.meta.url),tag+'/plan',lists,null,threads)
    if(!existsSync(path))compress(path,out)
    assert.equal(digest(packed(path)),digest(out))
  }
  const edits=packed(path),key=digest([plan,edits])
  assert.equal(edits.length,cases.length)
  write(d,'seal',{key},locked)
  const jobs=[],all=[],checks=[],winners=[],better=[]
  for(const [j,{parent,chain}] of edits.entries()){
    if(!chain)continue
    const {history}=cases[j]
    assert.deepEqual(chain.slice(0,-1),history[parent].chain)
    assert.ok(!history.some(t=>pathKey(t.chain)===pathKey(chain)))
    const file=output(n,j)
    const job={j,record:parentRecord(records[j],history[parent]),chain,file,repeat:false}
    all.push(job)
    if(!existsSync(file)){assert.ok(!locked);jobs.push(job)}
  }
  console.log(JSON.stringify({n,key,generated:all.length,pending:jobs.length}))
  await batch(new URL(import.meta.url),tag+'/run',jobs,null,threads)
  for(const t of all){
    const {record,j,chain,file}=t,entry=cases[j],history=entry.history
    const old=history[bestIndex(history)].result
    const r=evaluate(null,record,chain,file,true)
    history.push({parent:edits[j].parent,chain,file,...r})
    if(r.result.win&&!old.win)winners.push(entry.id)
    if(old.win&&bestIndex(history)===history.length-1)better.push(entry.id)
  }
  for(const {j,history} of cases)for(const t of history){
    if(!t.result.win||!t.file)continue
    if(n>1&&t.file!==output(n,j))continue
    checks.push({record:parentRecord(records[j],history[t.parent]),chain:t.chain,file:t.file,
      link:t.link,repeat:true})
  }
  if(!locked||repeat){
    const results=await batch(new URL(import.meta.url),tag+'/confirm',checks,null,Math.min(threads,3))
    assert.deepEqual(results.map(t=>t.link),checks.map(t=>t.link))
  }
  const rows=cases.map(({id,j,history})=>({id,j,best:bestIndex(history),history:history.map(({file,...t})=>t)}))
  const remaining=rows.filter(t=>!t.history[t.best].result.win).map(t=>t.id)
  const audit=edits.filter(t=>t.audit).map(t=>t.audit)
  const stats={attempts:all.length,extended:all.filter(t=>t.chain.length>1).length,
    winners,better,total:1024-remaining.length,remaining:remaining.length,
    wider:audit.length,missed:audit.filter(t=>t.gap>1e-8).length,outside:audit.filter(t=>t.outside).length}
  const summary={key,hash:digest(rows),confirmed:checks.map(t=>t.link),stats,remaining}
  write(d,'rows',rows,locked)
  write(d,'summary',summary,locked)
  assert.deepEqual(json(d,'summary'),summary)
  console.log(JSON.stringify({d,stats}))
}
export async function run({passes=1,threads=4,verify=false,repeat=false}={}){
  assert.ok(Number.isSafeInteger(passes)&&passes>0&&passes<=100)
  assert.ok(Number.isSafeInteger(threads)&&threads>0&&threads<=10)
  const release=verify||repeat?()=>{}:lock(dir)
  try{
    const ctx=prep()
    for(let n=1;n<=passes;n++)await step(ctx,n,threads,verify,repeat)
  }finally{release()}
}
if(isMainThread&&import.meta.main){
  const {values}=parseArgs({options:{passes:{type:'string'},threads:{type:'string'},
    verify:{type:'boolean'},repeat:{type:'boolean'}}})
  for(const k of ['threads','passes'])if(values[k])values[k]=Number(values[k])
  await run(values)
}
