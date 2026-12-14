// Paired search ablation. Run once per held-out lesson, never sampling
// different opponents or combat rolls to break ties between controllers.
import {isMainThread,Worker,workerData,parentPort} from 'node:worker_threads'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {once} from 'node:events'
import {makeLesson} from './mistvale-search-maps.mjs'

const directory=new URL('../training/mistvale/evaluation/',import.meta.url)
// Reserve a separate post-selection comparison for the deployed controller.
const confirm=isMainThread?process.argv.includes('--confirm'):workerData.confirm
const file=new URL(confirm?'confirmation.json':'search.json',directory)
const dev=isMainThread?process.argv.includes('--dev'):workerData.dev,verify=process.argv.includes('--verify')
const jobs=3,count=dev?12:confirm?2400:1200,seedStart=dev?176710:confirm?89004170:74003260
const versions=confirm?['ordinary','release']:['ordinary','withoutSearch','search']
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
  const enabled=M.searchBonus,disabled=()=>0
  const normal={style:'balanced',focus:0,heroMode:'manual'}
  const enhanced={...normal,super:true}
  function play(initial,name){
    M.searchBonus=name==='withoutSearch'?disabled:enabled
    const s=structuredClone(initial)
    let first
    for(let step=0;s.phase==='playing';step++){
      if(step>=512)throw Error('Controller stalled '+s.seed+' '+name)
      const a=M.ai(s,s.side?undefined:name==='ordinary'?normal:{...enhanced,experimental:name==='search'})
      if(step===0)first=JSON.stringify(a,Object.keys(a).sort())
      if(!M.act(s,a))throw Error('Illegal command '+s.seed+' '+name+' '+JSON.stringify(a))
    }
    if(!['leader','timeout','commander'].includes(s.reason)||(s.phase==='won')!==(s.reason==='commander'))
      throw Error('Unknown result '+s.reason)
    return {reason:s.reason,first}
  }
  const rows=[]
  for(let i=workerData.offset;i<count;i+=jobs){
    const seed=seedStart+i
    const {s,meta}=makeLesson(M,seed)
    if(confirm){
      const [ordinary,release]=versions.map(name=>play(s,name))
      rows.push({seed,...meta,ordinary:ordinary.reason,release:release.reason,firstChanged:ordinary.first!==release.first})
      continue
    }
    const [ordinary,withoutSearch,search]=versions.map(name=>play(s,name))
    rows.push({seed,...meta,ordinary:ordinary.reason,withoutSearch:withoutSearch.reason,search:search.reason,
      firstChanged:withoutSearch.first!==search.first})
  }
  parentPort.postMessage(rows)
}else{
  const engine=await digest()
  const pool=Array.from({length:jobs},(_,offset)=>new Worker(new URL(import.meta.url),{workerData:{offset,dev,confirm}}))
  const rows=await Promise.all(pool.map(async worker=>(await once(worker,'message'))[0]))
    .finally(()=>Promise.all(pool.map(w=>w.terminate())))
    .then(parts=>parts.flat().sort((a,b)=>a.seed-b.seed))
  if(rows.length!==count||rows.some((r,i)=>r.seed!==i+seedStart))throw Error('Seed list incomplete')
  if(engine!==await digest())throw Error('Source changed during benchmark')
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
    const firstChanged=group.filter(r=>r.firstChanged).length
    return {n,scores,pairs,firstChanged,firstChangedPct:pct(firstChanged)}
  }
  const by=key=>Object.fromEntries([...new Set(rows.map(r=>r[key]))].sort()
    .map(value=>[value,summarize(rows.filter(r=>r[key]===value))]))
  const report={engine,seedStart,count,versions,overall:summarize(rows),byRace:by('race'),
    byTask:by('task'),byEnemyRace:by('enemyRace'),byTerrain:by('terrain'),rows}
  console.log(JSON.stringify(report.overall,null,2))
  if(verify){
    if(JSON.stringify(report)!==JSON.stringify(JSON.parse(await readFile(file,'utf8'))))throw Error('Different result')
  }else if(!dev){
    await mkdir(directory,{recursive:true})
    await writeFile(file,JSON.stringify(report)+'\n')
  }
}
