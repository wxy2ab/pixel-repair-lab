// Independent end-to-end matches. One registered board is played to the
// end four times, with exactly the same initial formations and red policy.
// --dev uses 10 unrelated seeds without reading or writing the release scores.
// --verify replays the full fixture and checks every decision style and score.
import {Worker,isMainThread,workerData,parentPort} from 'node:worker_threads'
import {existsSync} from 'node:fs'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {once} from 'node:events'

const directory=new URL('../training/mistvale/front-v1/',import.meta.url)
const file=new URL('games.json',directory)
const policies=['ordinary','line','mission','ai']
const opponents=['line','spear','wings','screen','rally']
const mission={commander:'spear',hold:'screen',villages:'wings',beacons:'wings'}
const dev=isMainThread?process.argv.includes('--dev'):workerData.dev
const seedStart=dev?215742910:201641900,count=dev?10:1000
const sources=['campaign','units','creatures','abilities','heroes','studies','tactics','engine',
  'duel-weights','super-duel','front-maps','front-tactics','front-model','front-weights','front-ai']
  .map(name=>new URL('../games/mistvale/'+name+'.js',import.meta.url))
const stub=isMainThread?dev&&sources.slice(-2).some(url=>!existsSync(url)):workerData.stub
if(stub)sources.splice(-2)
async function digest(){
  const hash=createHash('sha256')
  for(const path of sources)hash.update((await readFile(path,'utf8')).replaceAll('\r\n','\n'))
  return hash.digest('hex')
}

// The real state (including combat rolls) is private to M.act. Avoid reading
// seed or rng even when constructing the public view for the ordinary AI.
function observe(s){
  const descriptors=Object.getOwnPropertyDescriptors(s)
  delete descriptors.seed
  delete descriptors.rng
  return Object.defineProperties({},descriptors)
}

function play(M,initial,policy,opponent,task){
  const s=structuredClone(initial)
  const styles=[]
  let commands=0
  while(s.phase==='playing'){
    if(++commands>512)throw Error('Controller stalled '+policy)
    const view=observe(s)
    if(!s.side&&styles.length<s.round){
      const next=policy==='ai'?M.frontPlan(view).style:policy==='mission'?mission[task]:policy
      if(policy!=='ordinary'&&!M.frontStyles.includes(next))throw Error('Invalid style '+next)
      styles.push(next)
    }
    const action=s.side?M.frontAction(view,opponent):
      policy==='ordinary'?M.ai(view):M.frontAction(view,styles.at(-1))
    if(!M.act(s,action))throw Error('Illegal order '+policy+' '+JSON.stringify(action))
  }
  if(s.phase==='won'?s.reason!==task:s.phase!=='lost'||!['leader','fort','timeout'].includes(s.reason))
    throw Error('Unexpected terminal state '+s.phase+' '+s.reason)
  if(s.round!==styles.length)throw Error('Missed a blue turn')
  return {reason:s.reason,round:s.round,commands,opening:styles[0],styles}
}

function summarize(rows){
  const n=rows.length,pct=v=>+(100*v/n).toFixed(3)
  const won=(r,k)=>r[k].reason===r.task
  const scores={},pairs={}
  for(const [i,k] of policies.entries()){
    const wins=rows.filter(r=>won(r,k)).length
    const reasons={}
    for(const row of rows){
      const reason=row[k].reason
      reasons[reason]=(reasons[reason]??0)+1
    }
    scores[k]={wins,losses:n-wins,winPct:pct(wins),reasons}
    for(const other of policies.slice(0,i)){
      const gain=rows.filter(r=>won(r,k)&&!won(r,other)).length
      const loss=rows.filter(r=>!won(r,k)&&won(r,other)).length
      pairs[k+'-vs-'+other]={gain,loss,net:gain-loss,netPct:pct(gain-loss),unchanged:n-gain-loss}
    }
  }
  const styles=Object.fromEntries(opponents.map(k=>[k,{openings:0,rounds:0}]))
  let switches=0,gamesWithSwitches=0
  for(const {ai} of rows){
    styles[ai.opening].openings++
    let changes=0
    for(const [i,k] of ai.styles.entries()){
      styles[k].rounds++
      if(i>0&&k!==ai.styles[i-1])changes++
    }
    switches+=changes
    if(changes)gamesWithSwitches++
  }
  return {n,scores,pairs,styles,switches,gamesWithSwitches}
}

if(!isMainThread){
  for(const path of sources)await import(path)
  const M=globalThis.MV
  if(stub)M.frontPlan=s=>M.frontOptions(s)[0]
  if(!M.frontPlan||!M.duelModel||!opponents.every(k=>M.frontStyles.includes(k)))
    throw Error('Incomplete front runtime')
  if(!dev&&(M.frontPolicy?.version!==1||!M.frontPolicy.network?.length))
    throw Error('Refusing release evaluation without a trained front policy')
  const rows=[]
  const {offset,jobs}=workerData
  for(let i=offset;i<count;i+=jobs){
    const seed=seedStart+i
    const {s,map,meta}=M.makeFront(seed)
    const opponent=opponents[i%opponents.length]
    const row={seed,...meta,w:map.w,h:map.h,size:map.w+'x'+map.h,opponent}
    try{
      for(const policy of policies)row[policy]=play(M,s,policy,opponent,meta.task)
    }catch(error){
      throw Error('Seed '+seed+' against '+opponent+': '+error.message,{cause:error})
    }
    rows.push(row)
    if(!offset&&!dev&&rows.length%25===0)console.log('Worker 1:',rows.length,'of',Math.ceil(count/jobs))
  }
  parentPort.postMessage(rows)
}else{
  const verify=process.argv.includes('--verify')
  if(dev&&verify)throw Error('Use either --dev or --verify')
  const index=process.argv.indexOf('--jobs')
  const jobs=Number(index>=0?process.argv[index+1]:process.argv.find(k=>k.startsWith('--jobs='))?.split('=')[1]??4)
  if(!Number.isInteger(jobs)||jobs<1||jobs>16)throw Error('Use 1–16 workers')
  if(stub)console.warn('Development only. Weights unavailable, testing the first preview option as a stub.')
  const engine=await digest()
  const expected=verify?JSON.parse(await readFile(file,'utf8')):null
  if(verify&&expected.engine!==engine)throw Error('Different engine or model')
  const pool=Array.from({length:jobs},(_,offset)=>new Worker(new URL(import.meta.url),
    {workerData:{offset,jobs,dev,stub}}))
  const rows=await Promise.all(pool.map(async worker=>(await once(worker,'message'))[0]))
    .finally(()=>Promise.all(pool.map(w=>w.terminate())))
    .then(parts=>parts.flat().sort((a,b)=>a.seed-b.seed))
  if(rows.length!==count||rows.some((r,i)=>r.seed!==i+seedStart))throw Error('Incomplete seed list')
  if(engine!==await digest())throw Error('Changed source during evaluation')
  const by=key=>Object.fromEntries([...new Set(rows.map(r=>r[key]))].sort()
    .map(value=>[value,summarize(rows.filter(r=>r[key]===value))]))
  const report={engine,seedStart,count,policies,opponents,mission,overall:summarize(rows),
    byTask:by('task'),byOpponent:by('opponent'),byRace:by('race'),byEnemyRace:by('enemyRace'),
    byTerrain:by('terrain'),bySize:by('size'),rows}
  console.log(JSON.stringify(report.overall,null,2))
  if(verify){
    if(JSON.stringify(expected)!==JSON.stringify(report))throw Error('Different result')
    console.log('Verified',count*policies.length,'games')
  }else if(!dev){
    await mkdir(directory,{recursive:true})
    await writeFile(file,JSON.stringify(report)+'\n')
  }
}
