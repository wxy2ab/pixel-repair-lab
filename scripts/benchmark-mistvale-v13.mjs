// Replay frozen V12.4 games against V11, including the original physical seat.
// Pair fresh Node workers to measure the same fixtures under similar CPU load.
// Wall-clock timings are observations. Verification compares deterministic data.
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads'
import {once} from 'node:events'
import {cpus} from 'node:os'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {rows,sha,src,output} from './mistvale-parallel.mjs'

const report=new URL('../training/mistvale/q-v13/speed/benchmark.json',import.meta.url)
const old=new URL('../training/mistvale/q-v12d/',import.meta.url)
const schedule={
  duel:[42,0,3,20,46,74,90],
  multi:[36,0,4,39,145,157,165,192,225],
}
const round=x=>Math.round(100*x)/100
const total=(games,key)=>games.reduce((a,g)=>a+g[key],0)
const digest=()=>sha(['benchmark-mistvale-v13.mjs','mistvale-v13-fast.mjs','mistvale-v13-paths.mjs',
  'mistvale-league.mjs','mistvale-free-for-all.mjs',...['units','engine','tactics'].map(k=>'../games/mistvale/'+k+'.js')]
  .map(path=>sha(src(new URL(path,import.meta.url)))).join('/'))

async function evaluate(pool,fast){
  process.env.MISTVALE_V13_FAST=String(+fast)
  const {enabled}=await import('./mistvale-v13-fast.mjs')
  assert.equal(enabled,fast)
  const {M}=await import('./mistvale-v12d-runtime.mjs')
  const api=pool==='duel'?await import('./mistvale-league.mjs'):await import('./mistvale-free-for-all.mjs')
  const play=api.playLeague??api.playFFA
  const archived=rows(new URL('test-'+pool+'.jsonl',old))
  const games=[]
  for(const index of schedule[pool]){
    const {config,seat,result,actionsSHA256}=archived[index]
    const sides=config.sides??2,trace=createHash('sha256')
    const players=Array.from({length:sides},(_,j)=>s=>j===seat?M.v12dTurn(s):M.v11Turn(s))
    const start=performance.now()
    const actual=play(config,players,null,(s,i,a)=>trace.update(JSON.stringify([i,s.round,a])+'\n'))
    const ms=round(performance.now()-start)
    assert.equal(trace.digest('hex'),actionsSHA256,pool+' / '+index)
    assert.deepEqual(actual,result)
    games.push({pool,index,seed:config.seed,seat,sides,size:config.size,fog:config.fog,
      victory:config.victory??'leaders',mode:config.mode??'war',cap:config.townLimits?.actions??null,
      commands:actual.commands.reduce((a,b)=>a+b),actionsSHA256,ms})
  }
  // Both workers perform and verify one warmup game outside the timed sample.
  return games.slice(1)
}

async function worker(pool,fast){
  const child=new Worker(new URL(import.meta.url),{workerData:{pool,fast},execArgv:[]})
  const result=once(child,'message')
  const [code]=await once(child,'exit')
  assert.equal(code,0)
  return (await result)[0]
}

if(!isMainThread){
  parentPort.postMessage(await evaluate(workerData.pool,workerData.fast))
}else{
  const mode=process.argv[2]
  assert.ok(['--write','--verify'].includes(mode),'Usage: node scripts/benchmark-mistvale-v13.mjs --write|--verify')
  const games=[]
  for(const pool of Object.keys(schedule)){
    const [reference,fast]=await Promise.all([worker(pool,false),worker(pool,true)])
    for(const [i,{ms:baselineMs,...entry}] of reference.entries()){
      const {ms:fastMs,...replay}=fast[i]
      assert.deepEqual(replay,entry)
      games.push({...entry,baselineMs,fastMs})
    }
    console.log(pool,'verified')
  }
  const summary={games:games.length,commands:total(games,'commands'),
    baselineMs:round(total(games,'baselineMs')),fastMs:round(total(games,'fastMs'))}
  summary.ratio=round(summary.baselineMs/summary.fastMs)
  const snapshot={node:process.version,cpu:cpus()[0].model,platform:process.platform,
    sources:digest(),schedule,summary,games}
  const invariant=({sources,schedule,games})=>({sources,schedule,games:games.map(({baselineMs,fastMs,...g})=>g)})
  if(mode==='--write')output(report,JSON.stringify(snapshot,null,2)+'\n',mode)
  else assert.deepEqual(invariant(snapshot),invariant(JSON.parse(src(report))))
  console.log(summary)
}
