// Retry unsolved maps at the strongest setback windows. Both the original
// loss and earlier edits remain available. Only a second, cache-free replay
// can add a victory. Work is checkpointed by map and by cohort.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {workerData,isMainThread} from 'node:worker_threads'
import {digest,save,read} from './mistvale-v13-auto-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {hard} from './mistvale-evolution-fork-hard.mjs'
import {home as forks} from './mistvale-evolution-fork-panel.mjs'
import {current} from './mistvale-evolution-fork-progress.mjs'
import {pathKey,bestIndex} from './mistvale-evolution-fork-order.mjs'
import {continueFrom} from './mistvale-evolution-fork-chain.mjs'
import {terminal,validate} from './mistvale-evolution-fork-play.mjs'
import {dir as learning} from './mistvale-evolution-observe-search.mjs'
import {fitOrder} from './mistvale-evolution-observe-order.mjs'
import {propose} from './mistvale-evolution-observe-window.mjs'

const revision=version([import.meta.url,...['observe-window','observe-order','observe-search','observe-data',
  'observe-budget','observe-space','board-lanes','fork-hard','fork-source','fork-hero','fork-formation','fork-push',
  'fork-points','fork-chain','fork-order','fork-play','rank-cache','known-forts'].map(s=>'mistvale-evolution-'+s+'.mjs')])
const dir=join(learning,'rescue',revision),tag='observe-rescue/'
const path=id=>join(dir,'games',id+'.json.gz')
const json=(dir,name)=>read(join(dir,name+'.json'))

function retrieve(t,j){
  const entry=t.history[j]
  if(!j)return {base:t.base,proof:t.proof}
  const {link,data}=packed(path(entry.input))
  assert.equal(link,entry.link)
  assert.equal(digest([entry.input,data]),link)
  return {proof:t.proof,base:{...data,win:entry.result.win}}
}
function select(M,t,model,step){
  const best=bestIndex(t.history),used=new Set([...t.tried,...t.history.map(e=>pathKey(e.chain))])
  const recent=t.history.map((_,j)=>j).reverse()
  const order=t.history[best].result.win?[best,0,...recent]:step%3===0?[0,best,...recent]:[...recent,0]
  for(const parent of new Set(order)){
    const record=retrieve(t,parent),prior=t.history[parent].chain
    const move=propose(M,record,prior,used,model,step)
    if(!move)continue
    const {point,arm,losses,queue}=move
    return {parent,chain:[...prior,{point,arm}],losses,queue}
  }
}
function attempt(M,key,{t,model,step,locked}){
  const move=select(M,t,model,step)
  if(!move)return null
  const {parent,chain}=move,record=retrieve(t,parent),{point,arm}=chain.at(-1)
  const input=digest([key,t.id,t.origin,record.base.hash,chain])
  if(!existsSync(path(input))){
    assert.ok(!locked)
    const data=continueFrom(M,record,chain)
    compress(path(input),{data,link:digest([input,data])})
  }
  const {data,link}=packed(path(input))
  assert.equal(link,digest([input,data]))
  const result=validate(record.base,t.proof.row.seat,point,arm,data)
  return {id:t.id,input,link,result,...move}
}
if(workerData?.startsWith?.(tag)){
  const [,key,mode]=workerData.split('/')
  const M=runtime()
  installKnownForts(M)
  if(mode==='try')installRankCache(M)
  await batch(new URL(import.meta.url),workerData,null,job=>{
    if(mode==='try')return attempt(M,key,job)
    const {t,entry}=job,record=retrieve(t,entry.parent)
    const data=continueFrom(M,record,entry.chain)
    assert.equal(digest([entry.input,data]),entry.link)
    assert.equal(data.result.winner,t.proof.row.seat)
    return entry.link
  })
}
function initialize(verify){
  const path=join(dir,'config.json')
  const snapshot=verify||existsSync(path)?read(path).cutoff:digest(json(join(forks,'progress'),'latest'))
  const prior=json(join(forks,'progress/history'),snapshot)
  assert.equal(digest(prior),snapshot)
  const {key,rows}=hard()
  assert.equal(key,prior.baseline)
  const selected=rows.filter(r=>prior.remaining.includes(r.id))
  assert.equal(selected.length,prior.remaining.length)
  const trained=json(learning,'before-1')
  assert.equal(digest(trained.model),trained.hash)
  const samples=trained.training.flatMap(({group,block,features})=>{
    const {rows}=json(join(learning,'input'),group+'-'+block)
    assert.equal(digest(rows),features)
    return rows
  })
  assert.equal(digest(fitOrder(samples).model),trained.hash)
  const used=new Map(selected.map(r=>[r.id,[]]))
  let stamp=digest(json(join(forks,'retry'),'config'))
  for(const {step,group} of prior.retries){
    const book=json(join(forks,'retry'),'round-'+step+'-'+group)
    assert.equal(book.prior,stamp)
    for(const t of book.results)if(t)used.get(t.id)?.push(pathKey(t.chain))
    stamp=digest(book)
  }
  assert.equal(prior.stamps.retry,stamp)
  const models=new Map()
  for(const t of selected){
    t.history=[{result:terminal(t.base,t.proof.row.seat),chain:[]}]
    t.tried=used.get(t.id)
    // Withhold every seat from this terrain, including any panel examples
    // that might come from the original River stage 7 acquisition book.
    const filtered=samples.filter(r=>r.terrain!==t.base.terrain)
    const model=filtered.length===samples.length?trained.model:fitOrder(filtered).model
    models.set(t.id,model)
  }
  const config={revision,cutoff:snapshot,previous:prior.summary,source:digest(trained),
    jobs:selected.map(t=>({id:t.id,model:digest(models.get(t.id)),tried:t.tried}))}
  write(dir,'config',config,verify)
  return {key:digest(config),selected,models}
}

export async function rescue({threads=3,until=2,verify=false,replay=false}={}){
  assert.ok(Number.isSafeInteger(until)&&until>0&&Number.isSafeInteger(threads)&&threads>0&&threads<=16)
  const release=verify?()=>{}:lock(dir)
  try{
    const {key,selected,models}=initialize(verify)
    console.log(JSON.stringify({key,maps:selected.length,dir}))
    const run=(mode,tasks)=>batch(new URL(import.meta.url),tag+key+'/'+mode,tasks,null,threads)
    let prior=key
    for(let step=1;step<=until;step++)for(let start=0;start<selected.length;start+=8){
      const group=start/8,label='step-'+step+'-'+group,set=selected.slice(start,start+8)
      const locked=verify||existsSync(join(dir,label+'.json'))
      const entries=await run('try',set.map(t=>({t,model:models.get(t.id),step,locked})))
      const checks=[],improved=[],newWins=[]
      for(const [j,t] of set.entries()){
        const entry=entries[j]
        if(!entry)continue
        const before=bestIndex(t.history)
        assert.equal(t.id,entry.id)
        assert.ok(!t.history.some(w=>pathKey(w.chain)===pathKey(entry.chain)))
        t.history.push(entry)
        if(entry.result.win){
          checks.push({t,entry})
          if(before!==bestIndex(t.history))(t.history[before].result.win?improved:newWins).push(t.id)
        }
      }
      const confirmed=checks.map(t=>t.entry.link)
      if(checks.length&&(!locked||replay))assert.deepEqual(await run('confirm',checks),confirmed)
      const winners=selected.map(t=>t.history[bestIndex(t.history)]).filter(t=>t.result.win)
      const library=winners.map(({id,link,input,result,chain})=>({id,link,input,result,chain}))
      const summary={step,group,attempts:entries.filter(Boolean).length,newWins,improved,solved:library.length}
      const data={key,prior,entries,confirmed,summary,library}
      write(dir,label,data,locked)
      prior=digest(data)
      if(!verify){
        const baseline=current(),extra=library.filter(t=>baseline.remaining.includes(t.id))
        const remaining=baseline.remaining.filter(id=>!extra.some(t=>t.id===id))
        const report={plan:key,round:prior,baseline:digest(baseline),summary,extra,
          won:1024-remaining.length,remaining}
        write(join(dir,'history'),digest(report),report)
        save(join(dir,'latest.json'),report)
      }
      console.log(JSON.stringify(summary))
    }
  }finally{release()}
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{until:{type:'string'},threads:{type:'string'},
    verify:{type:'boolean'},replay:{type:'boolean'}}})
  await rescue({...v,until:Number(v.until??2),threads:Number(v.threads??3)})
}
