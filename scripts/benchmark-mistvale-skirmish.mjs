// --baseline saves the archived controllers. --v2 reuses those exact results.
// No flags reruns all three. --verify checks a full rerun without writing.
import {isMainThread,Worker,workerData,parentPort} from 'node:worker_threads'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {once} from 'node:events'

const current=new URL('../games/mistvale/',import.meta.url)
const archived=new URL('../training/mistvale/v1/games/mistvale/',import.meta.url)
const directory=new URL('../training/mistvale/evaluation/',import.meta.url)
const file=new URL('skirmish.json',directory)
const html=await readFile(new URL('arena.html',current),'utf8')
const scripts=[...html.matchAll(/<script src="([\w-]+\.js)"/g)].map(m=>m[1])
const end=scripts.indexOf('arena-core.js')
if(end<0)throw Error('Missing arena adapter')
const modules=scripts.slice(0,end+1)
const sources=live=>modules.filter(name=>live||!['super-search.js','search-weights.js'].includes(name)).map(name=>new URL(name,live||name==='arena-core.js'?current:archived))
const seedStart=1850520,spacing=1000,games=100
async function digest(live){
  const hash=createHash('sha256')
  for(const path of sources(live))hash.update((await readFile(path,'utf8')).replaceAll('\r\n','\n'))
  return hash.digest('hex')
}

if(!isMainThread){
  const {offset,jobs,live}=workerData
  for(const path of sources(live))await import(path)
  const M=globalThis.MV,{maps,start,pilot,issue}=M.arena
  const ordinary={style:'balanced',focus:0,heroMode:'manual'}
  function play(index,seed,normal){
    const s=start(index)
    s.seed=s.rng=seed
    for(let n=0;s.phase==='playing';n++){
      if(n>=512)throw Error('Stalled '+index+' '+seed)
      issue(s,normal&&!s.side?M.ai(s,ordinary):pilot(s))
    }
    if(!s.reason||(s.phase==='won')!==(s.reason==='commander'))throw Error('Unknown result '+s.reason)
    return s.reason
  }
  const rows=[]
  for(let i=offset;i<maps.length*games;i+=jobs){
    const index=Math.floor(i/games),seed=seedStart+index*spacing+i%games
    const result=live?{v2:play(index,seed,false)}:
      {ordinary:play(index,seed,true),v1:play(index,seed,false)}
    rows.push({index,id:maps[index].id,seed,...result})
  }
  parentPort.postMessage(rows)
}else{
  const arg=key=>process.argv.includes('--'+key)
  const jobs=Number(process.argv.find(a=>a.startsWith('--jobs='))?.split('=')[1]??4)
  if(!Number.isInteger(jobs)||jobs<1||jobs>4)throw Error('Use 1 to 4 workers')
  if(['baseline','v2','verify'].filter(arg).length>1)throw Error('Choose a single benchmark mode')
  async function run(live){
    const pool=Array.from({length:jobs},(_,offset)=>new Worker(new URL(import.meta.url),{workerData:{offset,jobs,live}}))
    try{
      const out=await Promise.all(pool.map(async worker=>(await once(worker,'message'))[0]))
      return out.flat().sort((a,b)=>a.seed-b.seed)
    }finally{await Promise.all(pool.map(w=>w.terminate()))}
  }
  const versions=arg('baseline')?['ordinary','v1']:['ordinary','v1','v2']
  const engine={archived:await digest(false)}
  const cached=arg('v2')||arg('verify')?JSON.parse(await readFile(file,'utf8')):null
  if(cached&&cached.engine.archived!==engine.archived)throw Error('Archived controller or arena changed')
  const rows=arg('v2')?cached.rows:await run(false)
  if(!arg('baseline')){
    engine.current=await digest(true)
    const update=await run(true)
    if(rows.length!==update.length)throw Error('Arena size changed')
    for(const [i,r] of rows.entries()){
      const v=update[i]
      if(v.index!==r.index||v.seed!==r.seed||v.id!==r.id)throw Error('Different paired scenario')
      r.v2=v.v2
    }
  }
  const won=(row,name)=>row[name]==='commander'
  function summary(group){
    const scores={},differences={}
    for(const version of versions){
      const reasons={}
      for(const r of group)reasons[r[version]]=(reasons[r[version]]??0)+1
      scores[version]={wins:reasons.commander??0,reasons}
      for(const ref of versions.slice(0,versions.indexOf(version))){
        const gain=group.filter(r=>won(r,version)&&!won(r,ref)).length
        const loss=group.filter(r=>!won(r,version)&&won(r,ref)).length
        differences[version+'-vs-'+ref]={gain,loss,unchanged:group.length-gain-loss,net:gain-loss}
      }
    }
    return {games:group.length,scores,differences}
  }
  const maps=[...new Set(rows.map(r=>r.id))].map((id,index)=>({
    id,index,start:seedStart+index*spacing,...summary(rows.filter(r=>r.id===id)),
  }))
  const overall=summary(rows)
  const result={engine,modules,maps,overall,rows}
  if(arg('verify')){
    if(JSON.stringify(result)!==JSON.stringify(cached))throw Error('Paired arena outcomes differ')
  }else{
    await mkdir(directory,{recursive:true})
    await writeFile(file,JSON.stringify(result,null,2)+'\n')
  }
  console.log(JSON.stringify({maps,overall}))
}

