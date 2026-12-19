// Transfer the paired purchase / advance evidence to the frozen unresolved
// training set. Each group is committed before its results can guide another.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {packed,compress,version} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {home} from './mistvale-evolution-fork-panel.mjs'
import {hard} from './mistvale-evolution-fork-hard.mjs'
import {initial,panel} from './mistvale-evolution-fork-optimize.mjs'
import {continueFrom} from './mistvale-evolution-fork-chain.mjs'
import {terminal,validate} from './mistvale-evolution-fork-play.mjs'
import {points} from './mistvale-evolution-fork-points.mjs'
import {examples,fit,predict} from './mistvale-evolution-fork-learn.mjs'
import {choose,bestIndex,pathKey} from './mistvale-evolution-fork-order.mjs'

const dir=join(home,'retry'),tag='fork-transfer/'
const file=id=>join(dir,'games',id+'.json.gz')
const revision=()=>version([import.meta.url,...['learn','order','play','hard','chain','optimize',
  'points','hero','formation','push','source','panel'].map(n=>'mistvale-evolution-fork-'+n+'.mjs')])
function retrieve(t,entry){
  if(!entry.input)return {base:t.base,proof:t.proof}
  assert.match(entry.input,/^[0-9a-f]{64}$/)
  const {data,link}=packed(file(entry.input))
  assert.equal(entry.link,link)
  assert.equal(digest([entry.input,data]),link)
  const score=terminal(data,t.proof.row.seat)
  assert.equal(score.hash,entry.result.hash)
  return {base:{...data,win:score.win},proof:t.proof}
}
function first(M,record,table){
  const options=[]
  for(const point of points(M,record))for(const arm of Object.keys(point.options)){
    const estimate=predict(table,false,point,arm)
    options.push({point,arm,...estimate})
  }
  if(!options.length)return
  options.sort((a,b)=>b.priority-a.priority)
  const {point,arm}=options[0]
  const queue=options.map(({point,...t})=>({...t,round:point.round}))
  return {parent:0,point,arm,record,chain:[{point,arm}],queue}
}
function attempt(M,key,{t,step,table,locked}){
  const {id,history,proof}=t
  // Stage 7 has a separate full intervention panel. Start with earlier
  // alternatives there and avoid training on any result from this map.
  let job=step===1&&t.stage!==7?first(M,retrieve(t,history[0]),table):null
  job??=choose(M,history,entry=>retrieve(t,entry),table,step)
  if(!job)return null
  const {record,point,arm,parent,chain,queue}=job
  const input=digest([key,id,t.origin,history[parent].result.hash,chain])
  if(!existsSync(file(input))){
    assert.ok(!locked)
    const data=continueFrom(M,record,chain)
    compress(file(input),{data,link:digest([input,data])})
  }
  const {data,link}=packed(file(input))
  assert.equal(link,digest([input,data]))
  const result=validate(record.base,proof.row.seat,point,arm,data)
  return {id,parent,chain,input,link,result,queue}
}
if(workerData?.startsWith?.(tag)){
  const [,key,mode]=workerData.split('/')
  const M=runtime()
  installKnownForts(M)
  if(mode==='try')installRankCache(M)
  await batch(new URL(import.meta.url),workerData,null,job=>{
    if(mode==='try')return attempt(M,key,job)
    const {t,entry}=job
    const data=continueFrom(M,retrieve(t,t.history[entry.parent]),entry.chain)
    assert.equal(digest([entry.input,data]),entry.link)
    assert.equal(data.result.winner,t.proof.row.seat)
    return entry.link
  })
}
export async function retry({until=3,threads=3,verify=false,replay=false}={}){
  assert.ok(Number.isSafeInteger(threads)&&threads>0&&threads<=16)
  assert.ok(Number.isSafeInteger(until)&&until>=1)
  const release=verify?()=>{}:lock(dir)
  try{
    const blocks=[0,1].map(i=>panel('7',i).book)
    const {samples}=initial('7',blocks.flatMap(b=>b.rows))
    const {key:source,rows}=hard()
    const config={source,revision:revision(),panel:blocks.map(b=>b.hash),ids:rows.map(t=>t.id)}
    write(dir,'config',config,verify)
    const key=digest(config)
    const invoke=(mode,jobs)=>batch(new URL(import.meta.url),tag+key+'/'+mode,jobs,null,threads)
    assert.equal(rows.length,132)
    for(const t of rows)t.history=[{result:terminal(t.base,t.proof.row.seat),chain:[]}]
    let prior=key
    for(let step=1;step<=until;step++)for(let group=0;group<11;group++){
      const label=step+'-'+group
      const set=rows.slice(group*12,(group+1)*12)
      const locked=verify||existsSync(join(dir,'round-'+label+'.json'))
      const template={prior,step,group,ids:set.map(t=>t.id),table:fit(samples),source:digest(samples)}
      write(dir,'model-'+label,template,locked)
      const jobs=set.map(t=>({t,step,table:fit(samples,t.id),locked}))
      const results=await invoke('try',jobs)
      const checks=[],newWins=[],improved=[],skipped=[]
      for(const [j,t] of set.entries()){
        const entry=results[j]
        if(!entry){skipped.push(t.id);continue}
        const {chain,parent,result}=entry
        assert.equal(entry.id,t.id)
        const before=bestIndex(t.history)
        assert.ok(!t.history.some(g=>pathKey(g.chain)===pathKey(chain)))
        const {point,arm}=chain.at(-1)
        const original=t.history[parent].result
        samples.push(...examples(t.id,point,{original,[arm]:result}))
        t.history.push(entry)
        if(result.win){
          checks.push({t,entry})
          if(before!==bestIndex(t.history))
            (t.history[before].result.win?improved:newWins).push(t.id)
        }
      }
      if(checks.length&&(!locked||replay))await invoke('confirm',checks)
      const library=[],unresolved=[]
      for(const {id,history} of rows){
        const g=history[bestIndex(history)]
        if(g.result.win)library.push({id,input:g.input,link:g.link,result:g.result,chain:g.chain})
        else unresolved.push(id)
      }
      const summary={step,group,attempts:set.length-skipped.length,skipped,newWins,improved,
        solved:library.length,remaining:unresolved.length}
      const book={key,prior,model:digest(template),summary,results,confirmed:checks.map(j=>j.entry.link),library,unresolved}
      write(dir,'round-'+label,book,locked)
      prior=digest(book)
      console.log(JSON.stringify(summary))
    }
  }finally{release()}
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{threads:{type:'string'},until:{type:'string'},
    verify:{type:'boolean'},replay:{type:'boolean'}}})
  for(const k of ['threads','until'])if(k in v)v[k]=Number(v[k])
  await retry(v)
}
