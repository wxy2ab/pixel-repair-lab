// Direct play on new maps. Every non-tested seat always runs the same
// frozen baseline. One job is one physical game, including the reference.
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {join,resolve,relative} from 'node:path'
import {fileURLToPath} from 'node:url'
import {parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {gzipSync,gunzipSync} from 'node:zlib'
import {rng,races,sample} from './mistvale-v138-maps.mjs'
import {open,play} from './mistvale-v138-ffa.mjs'
import {M} from './mistvale-v13-auto-search.mjs'
import {digest,fingerprint,read,save} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch,src} from './mistvale-parallel.mjs'
import {summarize} from './mistvale-evolution-arena-stats.mjs'
import {drift} from './mistvale-evolution-drift.mjs'
import {validatePlayer,runtime,runtimeFiles} from './mistvale-evolution-runtime.mjs'
import {reserveFinal} from './mistvale-evolution-seal.mjs'

const file=new URL(import.meta.url),tag='evolution-arena/'
const defaults={maps:12,streams:2,split:'dev',seed:0}
const versions=['v1312','v1311','v1310']
function integer(value,min,max){
  assert.ok(Number.isSafeInteger(value)&&value>=min&&value<=max,'Expected integer in '+min+'..'+max)
}
// Training uses non-zero seeds below 2^31. Give development and final
// separate high-bit namespaces. Odd products and right xorshifts permute
// the low 30 bits, keeping *all* panel IDs and board indices disjoint.
export function boardSeed(split,seed,i,sides){
  assert.ok(split==='dev'||split==='final')
  integer(seed,0,16383); integer(i,0,16383); integer(sides,2,4)
  let x=seed*65536+3*i+sides-2
  x=Math.imul(x^(x>>>15),0x21f0aaad)&0x3fffffff
  x=Math.imul(x^(x>>>13),0x735a2d97)&0x3fffffff
  return (split==='dev'?0x80000000:0xc0000000)+(x^(x>>>15))
}
function board({split,seed},i,sides){
  const block=Math.floor(i/6),k=i%6
  const key=['mistvale-evaluation',split,seed,sides,block]
  const deck=rng([...key,'races']).shuffle(races)
  const offsets=rng([...key,'seats']).shuffle(races).slice(0,sides)
  const team=offsets.map(j=>deck[(j+k)%6])
  // Each block gives every seat all six races and covers both modes at
  // all fog settings. Caps and elimination objectives vary independently.
  const draw=rng([...key,'mode']).shuffle(races)[k]
  const mode=draw<3?'war':'city',fog=['off','partial','all'][draw%3]
  let config,attempt=0
  do{config=sample([...key,k].join('/'),attempt++).config}while(config.mode!==mode)
  Object.assign(config,{sides,races:team,race:team[0],fog,seed:boardSeed(split,seed,i,sides)})
  if(k===rng([...key,'strict']).pick(races))
    config.townLimits={actions:1,trade:1,build:1,train:1,craft:1,project:1}
  return config
}
export function schedule(options={}){
  const settings={...defaults,...options},jobs=[]
  integer(settings.maps,1,16384); integer(settings.streams,1,16)
  for(let i=0;i<settings.maps;i++)for(const sides of [2,3,4]){
    const config=board(settings,i,sides)
    for(let stream=0;stream<settings.streams;stream++)
      for(let seat=-1;seat<sides;seat++)jobs.push({i,config,stream,seat})
  }
  return jobs
}

function model(value){
  if(versions.includes(value))return value
  const m=typeof value==='string'?read(value):value
  if(m?.strategyLimit!==undefined)integer(m.strategyLimit,0,32)
  assert.ok(m?.schema===1&&Number.isSafeInteger(m.stage)&&m.stage>=0&&m.heads&&
    typeof m.heads==='object'&&!Array.isArray(m.heads),'Expected a V13 auto policy or '+versions.join(', '))
  return validatePlayer(m)
}
function player(weights,stats){
  const memory={}
  const turn=typeof weights==='string'
    ?v=>M[weights+'Turn'](v,{...M[weights+'Model'],memory})
    :v=>M.v1313Turn(v,{weights,memory})
  function timed(fn,v){
    const start=performance.now()
    const output=fn(v)
    stats.ms+=performance.now()-start
    return output
  }
  return v=>{
    const driver=timed(turn,v)
    const next=driver.next.bind(driver)
    return {next(view){stats.decisions++;return timed(next,view)}}
  }
}
export function battle(job,{candidate,baseline}){
  runtime()
  for(const player of [candidate,baseline])if(!versions.includes(player))validatePlayer(player)
  const {config,seat,stream}=job
  const game=open(config)
  try{
    const terrain=digest(M.mapOf(game.view()).tiles)
    // Stream zero keeps the native start. Only the combat PRNG moves for
    // additional streams. Terrain, economy, order and rules stay fixed.
    const combat=game.s.rng=(game.s.rng+Math.imul(stream,0x9e3779b9))>>>0
    const view=game.view
    game.view=()=>{
      const v=view()
      // The hot-seat adapter already removes future rolls. Its cloned
      // config is also safe to redact without touching the live map.
      v.config.seed=0
      return v
    }
    const orders=[]
    const stats=config.races.map(()=>({attacks:0,turns:0,decisions:0,ms:0}))
    const players=stats.map((row,k)=>player(k===seat?candidate:baseline,row))
    const result=play(game,players,(_,k)=>stats[k].turns++,(v,k,a)=>{
      if(M.v1311Strike(a))stats[k].attacks++
      orders.push([k,v.round,a])
    })
    return {job,terrain,combat,result,stats,orders}
  }finally{game.dispose()}
}

// Frozen models are read once per worker, and replies contain only the
// checkpoint hash. A complete trajectory never needs to cross threads.
const archive=new URL('../training/mistvale/evolution/v2/mistvale-evolution-arena.txt',file)
const registry=fileURLToPath(new URL('../training/mistvale/evolution/final-panels/',file))
const source=(generation=3,legacy)=>digest([fingerprint(),
  src(generation===1?legacy:generation===2?archive:file),
  ...['evolution-arena-stats','evolution-policy','parallel',
    ...(generation===1?[]:['evolution-initiative','evolution-drift','evolution-limit'])]
  .map(name=>src(new URL('./mistvale-'+name+'.mjs',file))),
  ...(generation===3?[...runtimeFiles,'mistvale-evolution-seal.mjs']
    .map(name=>src(new URL(name,file))):[])])
const gameFile=(dir,id)=>join(dir,'games',String(id).padStart(7,'0')+'.json.gz')
function unpack(dir,id,job,key,observe){
  const path=gameFile(dir,id)
  const record=JSON.parse(gunzipSync(readFileSync(path)))
  assert.equal(record.key,key,'Wrong panel or policy in '+path)
  assert.equal(record.hash,digest(record.row),'Changed game in '+path)
  const {orders,...row}=record.row
  assert.deepEqual(row.job,job,'Wrong game in '+path)
  assert.equal(orders.length,row.result.commands.reduce((a,b)=>a+b,0))
  observe?.(record.row)
  return {...row,hash:record.hash}
}
if(workerData?.startsWith?.(tag)){
  const {dir,key}=JSON.parse(workerData.slice(tag.length))
  const frozen=read(join(dir,'frozen.json'))
  assert.equal(digest(frozen),key,'Changed frozen policies')
  assert.equal(frozen.source,source(),'Simulation changed')
  await batch(file,workerData,null,({id,job})=>{
    const row=battle(job,frozen),hash=digest(row)
    save(gameFile(dir,id),gzipSync(JSON.stringify({key,hash,row})))
    return hash
  })
}
export async function runArena(options){
  const {threads=2,jobs:limit,verify=false}=options
  integer(threads,1,16)
  if(limit!==undefined)integer(limit,1,Number.MAX_SAFE_INTEGER)
  const dir=resolve(options.dir),path=join(dir,'frozen.json'),report=join(dir,'summary.json')
  if(verify)assert.ok(existsSync(report),'No completed arena')
  const unlock=lock(dir)
  try{
    const prev=existsSync(path)?read(path):null
    const settings=Object.fromEntries(Object.entries(defaults).map(([k,v])=>[k,options[k]??prev?.settings[k]??v]))
    let candidate=model(options.candidate??prev?.candidate)
    if(options.strategyLimit!==undefined){
      assert.ok(typeof candidate==='object','Strategy interventions require a trained player')
      candidate=model({...candidate,strategyLimit:options.strategyLimit})
    }
    const baseline=model(options.baseline??prev?.baseline??'v1312')
    // Verify complete pre-initiative panels against their exact archived
    // source. A new simulation always requires the current worker.
    const archived=join(dir,'initial-arena.txt')
    let engine=source()
    if(prev&&existsSync(report)&&prev.source!==engine){
      if(existsSync(archived))engine=source(1,archived)
      else engine=source(2)
    }
    const frozen={settings,candidate,baseline,source:engine},key=digest(frozen)
    if(prev)assert.equal(key,digest(prev),'Simulation, panel or models changed. Use a new arena name.')
    const jobs=schedule(settings)
    // The same held-out seed cannot be opened with another model or run
    // name, even by two workers starting at the same instant.
    reserveFinal(registry,frozen,relative(registry,dir).replaceAll('\\','/'),{verify:verify||!!prev})
    if(!prev)save(path,frozen)
    const waiting=[],rows=[]
    for(const [id,job] of jobs.entries()){
      if(existsSync(gameFile(dir,id)))rows[id]=unpack(dir,id,job,key)
      else waiting.push({id,job})
    }
    if(waiting.length){
      assert.equal(engine,source(),'Cannot extend a historical panel')
      assert.ok(!verify&&!existsSync(report),'Missing archived games')
      const tasks=waiting.slice(0,limit)
      const hashes=await batch(file,tag+JSON.stringify({dir,key}),tasks,null,Math.min(threads,tasks.length))
      for(const [j,{id,job}] of tasks.entries()){
        rows[id]=unpack(dir,id,job,key)
        assert.equal(hashes[j],rows[id].hash)
      }
      if(tasks.length<waiting.length)return {complete:false,done:jobs.length-waiting.length+tasks.length,total:jobs.length}
    }
    const summary={complete:true,key,settings,candidateHash:digest(candidate),baselineHash:digest(baseline),
      records:digest(rows.map(r=>r.hash)),...summarize(rows,settings)}
    if(existsSync(report))assert.deepEqual(read(report),summary,'Changed arena summary')
    else save(report,summary)
    const study=drift()
    let base
    for(const [id,job] of jobs.entries())unpack(dir,id,job,key,r=>{
      if(job.seat===-1)base=r
      else study.observe(base,r)
    })
    const analysis=join(dir,'drift.json'),changes={key,...study.result()}
    if(existsSync(analysis))assert.deepEqual(read(analysis),changes,'Changed drift summary')
    else if(!verify)save(analysis,changes)
    return summary
  }finally{unlock()}
}

if(isMainThread&&import.meta.main){
  const numbers=['maps','streams','threads','seed','jobs','strategy-limit']
  const {values:v}=parseArgs({options:Object.fromEntries([
    ...['name','candidate','baseline','split',...numbers].map(k=>[k,{type:'string'}]),
    ['verify',{type:'boolean'}],['help',{type:'boolean'}]])})
  if(v.help){
    console.log('node --import ./scripts/mistvale-v13-fast.mjs scripts/mistvale-evolution-arena.mjs --name NAME [--candidate model.json] [--baseline v1312|model.json] [--strategy-limit N] [--split dev|final] [--seed 0] [--maps 12] [--streams 2] [--threads 2] [--jobs N] [--verify]')
    console.log('Maps per player count. Runs 9 × maps × streams evaluated games and 3 × maps × streams baseline self-plays. Resume with --name alone.')
  }else{
    assert.match(v.name??'',/^[A-Za-z0-9][A-Za-z0-9_-]{0,47}$/)
    for(const k of numbers)if(v[k]!=null)v[k]=Number(v[k])
    const dir=fileURLToPath(new URL('../training/mistvale/evolution-arena/'+v.name+'/',file))
    const summary=await runArena({...v,dir,strategyLimit:v['strategy-limit']})
    console.log(dir)
    console.log(JSON.stringify(summary.complete?summary.bySides:summary,null,2))
  }
}
