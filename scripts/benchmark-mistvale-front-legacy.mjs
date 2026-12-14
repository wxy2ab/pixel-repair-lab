// Paired transfer test for the previous released controller. Its own map
// and force-size dispatch rules are left intact. Abort if the expanded
// runtime changes ANY recorded front-model game, including its command count.
import {Worker,isMainThread,workerData,parentPort} from 'node:worker_threads'
import {once} from 'node:events'
import {readFile,writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'

const dir=new URL('../training/mistvale/front-v1/',import.meta.url)
const result=new URL('legacy.json',dir)
const source=await readFile(new URL('games.json',dir),'utf8')
const fixture=JSON.parse(source)
const common=['campaign','units','creatures','abilities','heroes','studies']
const front=['duel-weights','super-duel','front-maps','front-tactics','front-model','front-weights','front-ai']
const base=[...common,'tactics','engine',...front]
const expanded=[...common,'items','scenarios','economy','tactics','engine','domains','super-economy',
  'super-invest','budget-weights','super-budget','duel-weights','super-duel','search-weights','super-search',
  'super-ai',...front.slice(2)]
const path=name=>new URL('../games/mistvale/'+name+'.js',import.meta.url)
const orders={style:'balanced',focus:0,heroMode:'manual',super:true,experimental:false}
async function digest(modules){
  const hash=createHash('sha256')
  for(const file of modules)hash.update((await readFile(path(file),'utf8')).replaceAll('\r\n','\n'))
  return hash.digest('hex')
}
function play(M,s,opponent,task,legacy){
  const styles=[]
  let commands=0
  while(s.phase==='playing'){
    if(++commands>512)throw Error('Controller stalled')
    const descriptors=Object.getOwnPropertyDescriptors(s)
    delete descriptors.seed
    delete descriptors.rng
    const view=Object.defineProperties({},descriptors)
    if(!legacy&&!s.side&&styles.length<s.round)styles.push(M.frontPlan(view).style)
    const action=s.side?M.frontAction(view,opponent):
      legacy?M.ai(view,orders):M.frontAction(view,styles.at(-1))
    if(!['move','attack','skill','end','promote'].includes(action?.kind)||!M.act(s,action))
      throw Error('Unexpected or illegal command '+JSON.stringify(action))
  }
  if(s.phase==='won'?s.reason!==task:s.phase!=='lost'||!['leader','fort','timeout'].includes(s.reason))
    throw Error('Unexpected terminal state')
  return {reason:s.reason,round:s.round,commands,...(legacy?{}:{opening:styles[0],styles})}
}
function summarize(rows){
  const n=rows.length,pct=k=>+(100*k/n).toFixed(3)
  const won=(r,k)=>r[k].reason===r.task
  const scores={}
  for(const k of ['legacy','ai']){
    const wins=rows.filter(r=>won(r,k)).length
    const reasons={}
    for(const r of rows)reasons[r[k].reason]=(reasons[r[k].reason]??0)+1
    scores[k]={wins,losses:n-wins,winPct:pct(wins),reasons}
  }
  const gain=rows.filter(r=>won(r,'ai')&&!won(r,'legacy')).length
  const loss=rows.filter(r=>!won(r,'ai')&&won(r,'legacy')).length
  return {n,scores,pairs:{'ai-vs-legacy':{gain,loss,net:gain-loss,netPct:pct(gain-loss),unchanged:n-gain-loss}}}
}

if(!isMainThread){
  for(const file of expanded)await import(path(file))
  const M=globalThis.MV
  if(!M.frontPolicy?.network?.length||!M.superPlan||!M.searchModel||!M.duelModel)throw Error('Missing model')
  // In this worker every map is an economy-free drill. Prevent campaign
  // layout generation and stock creation while keeping all query helpers.
  M.setupEconomy=M.initEconomy=undefined
  const rows=[]
  for(let i=workerData.offset;i<fixture.rows.length;i+=workerData.jobs){
    const {seed,task,race,enemyRace,terrain,formation,w,h,size,opponent,ai}=fixture.rows[i]
    try{
      const {s,map,meta}=M.makeFront(seed)
      // items.js compares coordinates on every move even without loot.
      map.treasure={x:-1,y:-1,z:0}
      assert.deepEqual(meta,{race,enemyRace,terrain,task,formation})
      assert.ok(map.frontDrill&&map.w===w&&map.h===h&&!s.eco&&!map.recruits.length&&!map.enemies.length)
      const check=play(M,structuredClone(s),opponent,task,false)
      assert.deepEqual(check,ai)
      const legacy=play(M,structuredClone(s),opponent,task,true)
      rows.push({seed,...meta,size,opponent,legacy,ai:check})
    }catch(error){
      throw Error('Seed '+seed+' against '+opponent+': '+error.message,{cause:error})
    }
  }
  parentPort.postMessage(rows)
}else{
  const verify=process.argv.includes('--verify')
  const index=process.argv.indexOf('--jobs')
  const jobs=Number(index>=0?process.argv[index+1]:process.argv.find(k=>k.startsWith('--jobs='))?.split('=')[1]??8)
  if(!Number.isInteger(jobs)||jobs<1||jobs>16)throw Error('Use 1–16 workers')
  if(fixture.rows.length!==1000||fixture.seedStart!==201641900||await digest(base)!==fixture.engine)
    throw Error('Wrong fixture or front runtime changed')
  const engine=await digest(expanded)
  const workers=Array.from({length:jobs},(_,offset)=>new Worker(new URL(import.meta.url),{workerData:{offset,jobs}}))
  const rows=await Promise.all(workers.map(async w=>(await once(w,'message'))[0]))
    .finally(()=>Promise.all(workers.map(w=>w.terminate())))
    .then(parts=>parts.flat().sort((a,b)=>a.seed-b.seed))
  if(rows.length!==fixture.rows.length||rows.some((r,i)=>r.seed!==fixture.seedStart+i)||
    engine!==await digest(expanded)||source!==await readFile(new URL('games.json',dir),'utf8'))
    throw Error('Incomplete or changed fixture')
  const by=k=>Object.fromEntries([...new Set(rows.map(r=>r[k]))].sort()
    .map(value=>[value,summarize(rows.filter(r=>r[k]===value))]))
  const report={engine,baseEngine:fixture.engine,fixture:createHash('sha256').update(source.trim()).digest('hex'),
    orders,seedStart:fixture.seedStart,count:rows.length,matchedFrontReplays:rows.length,overall:summarize(rows),
    byTask:by('task'),byOpponent:by('opponent'),byRace:by('race'),byEnemyRace:by('enemyRace'),
    byTerrain:by('terrain'),bySize:by('size'),rows}
  console.log(JSON.stringify(report.overall,null,2))
  if(verify){
    if(JSON.stringify(report)!==JSON.stringify(JSON.parse(await readFile(result,'utf8'))))throw Error('Different result')
    console.log('Verified',2*rows.length,'games')
  }else await writeFile(result,JSON.stringify(report)+'\n')
}
