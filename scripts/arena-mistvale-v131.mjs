// V13.1 or the frozen V13.0 on a common, independently generated map panel.
// Reuse the exact V13 match adapter, observation checks and map bootstrap.
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import {workerData} from 'node:worker_threads'
import {arenaDir,pools,schedule} from './mistvale-v131-maps.mjs'
import {match as play} from './arena-mistvale-v13.mjs'
import {evaluate} from './mistvale-v13-arena-metrics.mjs'
import {batch,output,rows,sha,src} from './mistvale-parallel.mjs'

const file=new URL(import.meta.url)
const path=(key,ref=false)=>new URL((ref?'reference/':'')+key,arenaDir)
const json=v=>JSON.stringify(v,null,2)+'\n'
const lines=data=>data.map(t=>JSON.stringify(t)).join('\n')+'\n'
const label=ref=>ref?'V13.0':'V13.1'

async function engine(ref){
  const files=new Set([file.href,...['arena-mistvale-v13','mistvale-v13-maps','mistvale-v131-maps',
    'mistvale-v13-arena-metrics','mistvale-parallel'].map(f=>new URL(f+'.mjs',file).href)])
  const hook=registerHooks({load(url,ctx,next){
    if(url.startsWith('file:')&&!/\/mistvale-v13-(fast|paths)\.mjs$/.test(url))files.add(url)
    return next(url,ctx)
  }})
  try{
    const {M}=await import(ref?'./mistvale-v13-runtime.mjs':'./mistvale-v131-runtime.mjs')
    const {playFFA}=await import('./mistvale-free-for-all.mjs')
    assert.ok(M.v13Turn&&M.v12dTurn&&(ref||M.v131Turn))
    const hash=()=>sha(Array.from(files).sort().map(url=>sha(src(new URL(url)))).join('/'))
    return {M,playFFA,digest:hash(),hash,ref}
  }finally{hook.deregister()}
}

export function match(job,{M,playFFA,ref=false},trace=false){
  // Keep the real M.v13Turn untouched. A new agent may delegate to it.
  const api=ref?M:Object.assign(Object.create(M),{v13Turn:M.v131Turn})
  return play(job,{M:api,playFFA},trace)
}
export function checkGames(data,split,pool,count){
  const expected=schedule(split,pool,count)
  assert.equal(data.length,expected.length)
  for(const [i,row] of data.entries()){
    const {config,seat,turns,result,terrainHash,openingHash,actionsSHA256}=row,n=config.sides
    assert.deepEqual({config,seat,i:row.i},expected[i])
    for(const value of [terrainHash,openingHash,actionsSHA256])assert.match(value,/^[a-f0-9]{64}$/)
    assert.equal(terrainHash,data[i-seat].terrainHash)
    assert.equal(openingHash,data[i-seat].openingHash)
    for(const counts of [turns,result.commands]){
      assert.equal(counts.length,n)
      assert.ok(counts.every(k=>Number.isInteger(k)&&k>0))
    }
    assert.equal(result.outAt.length,n)
    const w=result.winner
    if(w===null)assert.ok(['draw','timeout'].includes(result.reason))
    else{
      assert.equal(result.reason,'expedition')
      assert.ok(Number.isInteger(w)&&w>=0&&w<n&&result.city[w].complete)
      assert.ok(result.outAt.every((v,j)=>(j===w)===(v===null)))
    }
  }
  assert.equal(new Set(data.map(t=>t.terrainHash)).size,count)
}

function panel(runtime,data,split,pool,count){
  if(pool)checkGames(data,split,pool,count)
  return {split,controller:label(runtime.ref),...(pool?{pool,count}:{}),
    digest:runtime.digest,sha256:sha(lines(data)),report:evaluate(data)}
}
function read(runtime,split,pool){
  assert.ok(['dev','test'].includes(split)&&Object.hasOwn(pools,pool))
  const key=split+'-'+pool
  const data=rows(path(key+'.jsonl',runtime.ref)),info=JSON.parse(src(path(key+'.json',runtime.ref)))
  assert.deepEqual(info,panel(runtime,data,split,pool,info.count))
  return data
}
function print(key,{controller,report:{all:t}}){
  console.log(key,controller,t.wins+'/'+t.games,t.rate+'%','V12.4 matched',t.matchedRate+'%',
    'timeouts',t.timeouts,'gap (pp)',t.gapPP,'95% CI',t.gapCI)
}
function summary(runtime,split){
  const data=Object.keys(pools).flatMap(pool=>read(runtime,split,pool))
  const info=panel(runtime,data,split)
  output(path(split+'-summary.json',runtime.ref),json(info))
  print(split,info)
  return {data,info}
}
async function main(){
  const args=process.argv.slice(2),[cmd,name,n,workers,seat]=args
  const ref=workerData?workerData.startsWith('arena-v131/ref/'):args.includes('--reference')
  const runtime=await engine(ref)
  if(cmd==='summary'){
    const current=summary(runtime,name)
    if(args.includes('--paired')){
      assert.ok(!ref)
      const {paired}=await import('./mistvale-v131-paired.mjs')
      const baseline=Object.keys(pools).flatMap(pool=>rows(path(name+'-'+pool+'.jsonl',true)))
      const previous=JSON.parse(src(path(name+'-summary.json',true)))
      assert.equal(previous.controller,'V13.0')
      assert.equal(previous.split,name)
      assert.equal(sha(lines(baseline)),previous.sha256)
      const report=paired(current.data,baseline)
      const info={split:name,current:current.info.sha256,reference:previous.sha256,report}
      output(path(name+'-paired.json'),json(info))
      console.log('V13.1 vs V13.0 on matched seats',report.all)
    }
    return
  }
  if(cmd==='replay'){
    const row=read(runtime,name,n).find(t=>t.config.seed===Number(workers)&&t.seat===Number(seat)-1)
    assert.ok(row,'Replay expects split, pool, seed, one-based seat and optional --trace')
    const {i,config}=row
    assert.deepEqual(match({i,config,seat:row.seat},runtime,args.includes('--trace')),row)
    console.log('Verified',label(ref),name,n,config.seed,seat,row.actionsSHA256)
    return
  }
  const count=Number(n),id='arena-v131/'+(ref?'ref':'new')+'/'+runtime.digest
  let jobs=[],previous=[]
  if(!workerData){
    assert.ok(['dev','test'].includes(cmd)&&Object.hasOwn(pools,name)&&count>0&&count%6===0,
      'Use dev|test duel|three|four mapCount (multiple of 6) workers [--reference] [--extend] --write|--verify')
    assert.ok(['--write','--verify'].includes(args.at(-1)))
    if(args.includes('--extend')){
      previous=read(runtime,cmd,name)
      assert.ok(previous.length<count*pools[name])
    }
    jobs=schedule(cmd,name,count).slice(previous.length)
    const cost=c=>(c.fog==='off'?5:c.fog==='partial'?3:1)*(c.townLimits?1:2)*
      (c.size-2)*(c.victory==='eliminate'?2:1)
    jobs.sort((a,b)=>cost(b.config)-cost(a.config))
  }
  const result=await batch(file,id,jobs,job=>match(job,runtime),workers)
  if(!result)return
  assert.equal(runtime.hash(),runtime.digest,'Engine or weights changed during evaluation')
  const data=previous.concat(result.sort((a,b)=>a.i-b.i||a.seat-b.seat))
  const key=cmd+'-'+name,info=panel(runtime,data,cmd,name,count)
  output(path(key+'.jsonl',ref),lines(data))
  output(path(key+'.json',ref),json(info))
  print(key,info)
}

if(import.meta.main||workerData?.startsWith?.('arena-v131/'))await main()
