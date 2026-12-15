// One V13 seat against independently acting V12.4 seats. Use the same
// FFA adapter (private observations, rotating treasuries, symmetric objectives)
// for two, three and four armies, including elimination and city duels.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {registerHooks} from 'node:module'
import {workerData} from 'node:worker_threads'
import {arenaDir,maps,pools,schedule} from './mistvale-v13-maps.mjs'
import {checkGames,evaluate} from './mistvale-v13-arena-metrics.mjs'
import {batch,output,rows,sha,src} from './mistvale-parallel.mjs'

const file=new URL(import.meta.url)
const path=name=>new URL(name,arenaDir)
const json=obj=>JSON.stringify(obj,null,2)+'\n'
const lines=data=>data.map(t=>JSON.stringify(t)).join('\n')+'\n'

async function engine(){
  // Hash every actual game and policy dependency, rather than relying on
  // a manually maintained list of weights or a version string.
  const files=new Set([file.href,...['mistvale-v13-maps.mjs','mistvale-v13-arena-metrics.mjs',
    'mistvale-parallel.mjs'].map(f=>new URL(f,file).href)])
  const hook=registerHooks({load(url,ctx,next){
    if(url.startsWith('file:')&&!/\/mistvale-v13-(fast|paths)\.mjs$/.test(url))files.add(url)
    return next(url,ctx)
  }})
  try{
    const {M}=await import('./mistvale-v13-runtime.mjs')
    const {playFFA}=await import('./mistvale-free-for-all.mjs')
    assert.ok(M.v13Turn&&M.v12dTurn)
    const hash=()=>sha(Array.from(files).sort().map(url=>sha(src(new URL(url)))).join('/'))
    return {M,playFFA,digest:hash(),hash}
  }finally{hook.deregister()}
}

export function match(job,{M,playFFA},trace=false){
  const {seat,config}=job
  const turns=config.races.map(()=>0),commands=createHash('sha256')
  const stats={firstContact:null,hires:0,builds:0,trade:0,attacks:0,skills:0,items:0}
  let openingHash,terrainHash
  const players=config.races.map((race,i)=>s=>{
    if(!openingHash){
      const map=M.mapOf(s)
      openingHash=sha(JSON.stringify([map,s.units,s.gold,s.eco]))
      terrainHash=sha(JSON.stringify(map.tiles))
    }
    assert.equal(s.side,0)
    assert.equal(M.stageConfig(s.config,s.chapter).race,race)
    assert.ok(!('rng' in s)&&!('rng' in s.eco)&&!s.seed)
    assert.ok(s.gold.slice(1).every(n=>n===0))
    return i===seat?M.v13Turn(s):M.v12dTurn(s)
  })
  const caps=Object.entries(config.townLimits??{})
  const result=playFFA(config,players,(s,i)=>{turns[i]++},(s,i,a)=>{
    commands.update(JSON.stringify([i,s.round,a])+'\n')
    if(trace)console.log(JSON.stringify({seat:i+1,round:s.round,a}))
    if(caps.length){
      const used=M.townCounts(s)
      for(const [key,limit] of caps)assert.ok(used[key]<=limit,key+' budget exceeded')
    }
    if(i!==seat)return
    if(stats.firstContact===null&&s.units.some(u=>u.side))stats.firstContact=s.round
    stats.hires+=+(a.kind==='recruit')
    stats.builds+=+['build','upgrade','capital'].includes(a.op)
    stats.trade+=+['buy','sell'].includes(a.op)
    stats.attacks+=+(a.kind==='attack')
    stats.skills+=+(a.kind==='skill')
    stats.items+=+['use','equip'].includes(a.kind)
  })
  return {...job,openingHash,terrainHash,turns,stats,result,actionsSHA256:commands.digest('hex')}
}

function panel(data,split,pool,count,digest){
  checkGames(data,split,pool,count)
  return {split,pool,count,digest,sha256:sha(lines(data)),report:evaluate(data)}
}
function read(split,pool,digest){
  assert.ok(['dev','test'].includes(split)&&Object.hasOwn(pools,pool))
  const key=split+'-'+pool
  const data=rows(path(key+'.jsonl')),meta=JSON.parse(src(path(key+'.json')))
  assert.equal(meta.sha256,sha(src(path(key+'.jsonl'))))
  assert.deepEqual(meta,panel(data,split,pool,meta.count,digest))
  return data
}
function print(key,{report:{all:t}}){
  console.log(key,'V13',t.wins+'/'+t.games,t.rate+'%','V12.4',t.v124Wins+'/'+t.v124Seats,t.v124Rate+'%',
    'timeouts',t.timeouts,'matched gap (pp)',t.gapPP,'95% CI',t.gapCI)
}

async function main(){
  const [cmd,name,n,workers,position]=process.argv.slice(2)
  if(cmd==='train'){
    const data=maps(cmd,name,Number(n))
    output(path('train-'+name+'.jsonl'),lines(data))
    return
  }
  const runtime=await engine()
  const {digest}=runtime
  if(cmd==='summary'){
    const data=Object.keys(pools).flatMap(pool=>read(name,pool,digest))
    const summary={split:name,digest,sha256:sha(lines(data)),report:evaluate(data)}
    output(path(name+'-summary.json'),json(summary))
    print(name,summary)
    return
  }
  if(cmd==='replay'){
    const row=read(name,n,digest).find(t=>t.config.seed===Number(workers)&&t.seat===Number(position)-1)
    assert.ok(row,'Expected replay dev|test duel|three|four seed one-based-seat [--trace]')
    const {i,config,seat}=row
    assert.deepEqual(match({i,config,seat},runtime,process.argv.includes('--trace')),row)
    console.log('Verified',name,n,config.seed,seat+1,row.actionsSHA256)
    return
  }
  const count=Number(n),identity='arena-v13/'+digest
  let jobs=[],previous=[]
  if(!workerData){
    assert.ok(['dev','test'].includes(cmd)&&Object.hasOwn(pools,name)&&count>0&&count%6===0,
      'Expected dev|test duel|three|four mapCount (multiple of 6) workers [--extend] --write|--verify')
    assert.ok(['--write','--verify'].includes(process.argv.at(-1)))
    if(position==='--extend'){
      previous=read(cmd,name,digest)
      assert.ok(previous.length<count*pools[name])
    }
    jobs=schedule(cmd,name,count).slice(previous.length)
    // Start likely stragglers first. Reassemble in canonical map/seat order.
    const cost=c=>(c.fog==='off'?5:c.fog==='partial'?3:1)*(c.townLimits?1:2)*
      (c.size-2)*(c.victory==='eliminate'?2:1)
    jobs.sort((a,b)=>cost(b.config)-cost(a.config))
  }
  const result=await batch(file,identity,jobs,job=>match(job,runtime),workers)
  if(!result)return
  assert.equal(runtime.hash(),digest,'Engine or weights changed during evaluation')
  const data=previous.concat(result.sort((a,b)=>a.i-b.i||a.seat-b.seat))
  const key=cmd+'-'+name,meta=panel(data,cmd,name,count,digest)
  output(path(key+'.jsonl'),lines(data))
  output(path(key+'.json'),json(meta))
  print(key,meta)
}

if(import.meta.main||workerData?.startsWith?.('arena-v13/'))await main()
