// Development set only. Keep all three candidate formulas fixed even when
// the default policy changes after calibration. No production weights written.
import {isMainThread,Worker,workerData,parentPort} from 'node:worker_threads'
import {once} from 'node:events'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {makeLesson} from './mistvale-search-maps.mjs'

const directory=new URL('../training/mistvale/search-v1/',import.meta.url)
const file=new URL('calibration.json',directory)
const jobs=4,count=600,seedStart=15003260
const formulas={withoutSearch:'0',current:'8*tanh(value/3)',student:'clamp(6*value,-38,38)'}
const versions=Object.keys(formulas)
const modules=['campaign','units','creatures','abilities','heroes','studies','items',
  'scenarios','economy','tactics','engine','domains','super-economy','super-invest','budget-weights','super-budget',
  'duel-weights','super-duel','search-weights','super-search','super-ai']
const sources=modules.map(name=>new URL('../games/mistvale/'+name+'.js',import.meta.url))
async function digest(){
  const hash=createHash('sha256')
  for(const path of [new URL('mistvale-search-maps.mjs',import.meta.url),...sources])
    hash.update((await readFile(path,'utf8')).replaceAll('\r\n','\n'))
  return hash.digest('hex')
}
if(!isMainThread){
  for(const path of sources)await import(path)
  const M=globalThis.MV
  if(!M.superPlan||!M.duelModel||!M.searchModel||!M.searchBonus)throw Error('Missing policy')
  const options={style:'balanced',focus:0,heroMode:'manual',super:true,experimental:true}
  const weighted=fn=>(s,pick)=>{
    if(s.side||!pick.odds||s.fog&&(!M.explored(s,pick.a)||!M.explored(s,pick.v)))return 0
    return fn(M.searchValue(M.searchInputs(s,pick)))
  }
  const policies={withoutSearch:()=>0,current:weighted(v=>8*Math.tanh(v/3)),
    student:weighted(v=>Math.max(-38,Math.min(38,6*v)))}
  function play(initial,name){
    M.searchBonus=policies[name]
    const s=structuredClone(initial)
    for(let step=0;s.phase==='playing';step++){
      if(step>=512)throw Error('Controller stalled '+s.seed+' '+name)
      const a=M.ai(s,s.side?undefined:options)
      if(!M.act(s,a))throw Error('Illegal command '+s.seed+' '+name+' '+JSON.stringify(a))
    }
    if(!['leader','timeout','commander'].includes(s.reason)||(s.phase==='won')!==(s.reason==='commander'))
      throw Error('Unknown result '+s.reason)
    return s.reason
  }
  const rows=[]
  for(let i=workerData.offset;i<count;i+=jobs){
    const seed=seedStart+i
    const {s,meta}=makeLesson(M,seed)
    rows.push({seed,...meta,...Object.fromEntries(versions.map(name=>[name,play(s,name)]))})
  }
  parentPort.postMessage(rows)
}else{
  const engine=await digest()
  const pool=Array.from({length:jobs},(_,offset)=>new Worker(new URL(import.meta.url),{workerData:{offset}}))
  const rows=await Promise.all(pool.map(async worker=>(await once(worker,'message'))[0]))
    .finally(()=>Promise.all(pool.map(w=>w.terminate())))
    .then(parts=>parts.flat().sort((a,b)=>a.seed-b.seed))
  if(rows.length!==count||rows.some((r,i)=>r.seed!==i+seedStart))throw Error('Seed list incomplete')
  if(engine!==await digest())throw Error('Source changed during development run')
  function summarize(group){
    const n=group.length,wins=(r,name)=>r[name]==='commander'
    const pct=x=>+(100*x/n).toFixed(3)
    const scores={},pairs={}
    for(const [i,name] of versions.entries()){
      const w=group.filter(r=>wins(r,name)).length
      const timeout=group.filter(r=>r[name]==='timeout').length
      scores[name]={wins:w,losses:n-w,winPct:pct(w),leader:n-w-timeout,timeout}
      for(const other of versions.slice(0,i)){
        const gain=group.filter(r=>wins(r,name)&&!wins(r,other)).length
        const loss=group.filter(r=>!wins(r,name)&&wins(r,other)).length
        pairs[name+'-vs-'+other]={gain,loss,net:gain-loss,netPct:pct(gain-loss),unchanged:n-gain-loss}
      }
    }
    return {n,scores,pairs}
  }
  const by=key=>Object.fromEntries([...new Set(rows.map(r=>r[key]))].sort()
    .map(value=>[value,summarize(rows.filter(r=>r[key]===value))]))
  const report={engine,split:'development',seedStart,count,formulas,overall:summarize(rows),
    byRace:by('race'),byTask:by('task'),rows}
  console.log(JSON.stringify(report.overall,null,2))
  if(process.argv.includes('--verify')){
    if(JSON.stringify(report)!==JSON.stringify(JSON.parse(await readFile(file,'utf8'))))throw Error('Different result')
  }else{
    await mkdir(directory,{recursive:true})
    await writeFile(file,JSON.stringify(report)+'\n')
  }
}
