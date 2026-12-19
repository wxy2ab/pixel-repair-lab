// Across generations retain every trial, the geographic panel and the
// exact source. A new generation can only read completed earlier ones.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {lock} from './train-mistvale-v13-auto.mjs'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {packed,compress,version} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {label,location,fingerprint} from './mistvale-evolution-reactive-source.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {hardBank} from './mistvale-evolution-reactive-hard.mjs'
import {playRules} from './mistvale-evolution-reactive-play.mjs'
import {nextGenome,reward,macro} from './mistvale-evolution-reactive-macros.mjs'

const tag='reactive-league/',dir=join(location,'league')
const file=(t,k)=>join(dir,'games',label(t),k+'.json.gz')
function prepare(worker=false){
  const bank=hardBank({worker})
  const config={base:fingerprint(),source:version(['macros','league','hard','play','fit'].map(
    n=>'mistvale-evolution-reactive-'+n+'.mjs')),input:bank.hash,tasks:bank.tasks}
  return {bank,config,key:digest(config)}
}
function simulate(proof,genome){
  const {trace,menus,win,hash,terrain,result}=playRules(proof,0,macro(genome))
  const changes={}
  for(const m of menus)if(m.choice)changes[m.kind]=(changes[m.kind]??0)+1
  return {genome,trace,win,hash,terrain,result,changes,...(win?{menus}:{})}
}
function metrics({hp,losses},seat,trace){
  const own=trace.filter(a=>a[0]===seat)
  return {turns:new Set(own.map(a=>a[1])).size,attacks:own.filter(a=>a[2].kind==='attack').length,
    share:hp[seat]/Math.max(1,hp.reduce((s,n)=>s+n,0)),
    attrition:losses.reduce((s,n)=>s+n,0)-2*losses[seat]}
}
export function inspectGame(row,history,t){
  const {win,hash,trace,genome,result,changes,menus}=t
  const {seat}=row
  assert.equal(t.terrain,row.terrain)
  assert.equal(hash,traceHash(trace))
  assert.equal(win,result.winner===seat)
  if(win){
    const pick=macro(genome)
    for(const {kind,plans,choice} of menus)assert.equal(pick(kind,plans),choice)
    assert.ok(menus.some(m=>m.choice))
  }
  const stat={genome,win,hash,actions:trace.length,timeout:result.reason==='timeout',changes,
    duplicate:row.root.hash===hash||history.some(g=>g.hash===hash),...metrics(result,seat,trace)}
  stat.reward=reward(metrics(row.root,seat,row.trace),stat)
  assert.ok(Number.isFinite(stat.reward))
  return stat
}
if(workerData?.startsWith?.(tag)){
  const {bank,key}=prepare(true)
  assert.equal(workerData,tag+key)
  const M=runtime()
  installKnownForts(M)
  installRankCache(M)
  await batch(new URL(import.meta.url),workerData,null,job=>{
    const {task,k,genome}=job
    const data=simulate(bank.load(task),genome)
    const path=file(task,k)
    assert.ok(!existsSync(path))
    compress(path,{data,hash:digest([key,job,data])})
    return data.win
  })
}
export function winningMenus(until){
  const {bank,key}=prepare(true)
  const book=read(join(dir,'until-'+until+'.json'))
  assert.equal(book.key,key)
  assert.deepEqual(book.games.map(g=>g.id),bank.tasks.map(label))
  return book.games.flatMap(({history},i)=>{
    const last=history.at(-1)
    if(!last.win)return []
    const task=bank.tasks[i],k=history.length
    const {data,hash}=packed(file(task,k))
    const job={task,k,genome:last.genome,prev:history.at(-2)?.link??key}
    assert.equal(hash,digest([key,job,data]))
    assert.equal(last.link,hash)
    assert.ok(data.win)
    return [{task,menus:data.menus,trace:data.trace}]
  })
}
export async function league({until=3,threads=10,verify=false}={}){
  assert.ok(Number.isInteger(threads)&&threads>=1&&threads<=16)
  assert.ok(Number.isInteger(until)&&until>=1&&until<=599)
  const {config,key,bank}=prepare()
  const rows=bank.tasks.map(t=>bank.load(t).row)
  const histories=rows.map(()=>[])
  const unlock=verify?()=>{}:lock(dir)
  try{
    write(dir,'config',config,verify)
    for(let k=1;k<=until;k++){
      const jobs=bank.tasks.map((task,i)=>{
        const prior=histories[i].at(-1)
        return prior?.win?null:{task,k,genome:nextGenome(histories,i),prev:prior?.link??key}
      })
      const missing=jobs.filter(j=>j&&!existsSync(file(j.task,k)))
      if(missing.length){
        assert.ok(!verify&&!existsSync(join(dir,'until-'+k+'.json')))
        await batch(new URL(import.meta.url),tag+key,missing,null,threads)
      }
      for(const [i,job] of jobs.entries())if(job){
        const {data,hash}=packed(file(job.task,k))
        assert.equal(hash,digest([key,job,data]))
        assert.deepEqual(data.genome,job.genome)
        const stat=inspectGame(rows[i],histories[i],data)
        histories[i].push({...stat,link:hash})
      }
      const games=bank.tasks.map((task,i)=>({id:label(task),history:histories[i]}))
      const all=histories.flat(),solved=games.filter(g=>g.history.at(-1).win).map(g=>g.id)
      const summary={key,until:k,solved,attempts:all.length,repeats:all.filter(t=>t.duplicate).length,
        actions:all.reduce((s,t)=>s+t.actions,0),timeouts:all.filter(t=>t.timeout).length}
      write(dir,'until-'+k,{...summary,games},verify)
      console.log(summary)
      if(solved.length===games.length)break
    }
  }finally{unlock()}
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{threads:{type:'string'},until:{type:'string'},verify:{type:'boolean'}}})
  for(const k of ['threads','until'])if(v[k])v[k]=Number(v[k])
  await league(v)
}
