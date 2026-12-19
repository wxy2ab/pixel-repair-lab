// Native isolated DEV. Control games may be paid for before choosing a
// candidate. Progress and the control seal contain no outcomes.
import assert from 'node:assert/strict'
import {existsSync,readdirSync} from 'node:fs'
import {join} from 'node:path'
import {setPriority,constants} from 'node:os'
import {parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {batch} from './mistvale-parallel.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version,environment,compress} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {path,verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {compare} from './mistvale-evolution-inlet-hex-review.mjs'
import {runtime,game,audit,divergence,release} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {queue} from './mistvale-evolution-inlet-ladder-arena-panel.mjs'

const eq=assert.deepEqual,url=new URL(import.meta.url)
const panel='d67041e277465b6e4fa3e616529291425809b6ce13890f6498a384672c424ad3'
const name='mistvale-evolution-inlet-ladder-arena.mjs'
const defaultEntry='mistvale-evolution-inlet-ladder-policy.mjs'
const revision=version([...sources(name)].sort()),tag='ladder-arena/'+revision
export const root=join(home,'..','inlet-ladder-arena')
const protocol={split:'dev',revision,panel,release,engine:environment(),maps:360,seats:1080,
  role:'All seats use the frozen browser Shoal dispatcher. Keep all moves, timeouts, inactive seats and maps.',
  replay:'Original stream, identical public information. Reject invalid orders and require native replay.'}
export const controlKey=digest(protocol)
const controlDir=join(root,'control',controlKey)
const matchDir=key=>{
  assert.match(key,/^[a-f0-9]{64}$/)
  assert.notEqual(key,controlKey)
  return join(root,'candidate',key)
}
const directory=key=>key===controlKey?controlDir:matchDir(key)
function boards(){
  const b=queue()
  eq([b.key,b.maps.length],[panel,protocol.maps])
  return b.maps
}
export function descriptor({entry=defaultEntry,symbol='player',model}){
  assert.match(entry,/^mistvale-evolution-inlet-[a-z0-9-]+\.mjs$/)
  assert.match(symbol,/^[A-Za-z_][A-Za-z0-9_]*$/)
  assert.ok(model&&typeof model==='object')
  if(entry===defaultEntry&&symbol==='player'){
    const {live,margin,team,threshold}=model
    assert.ok([margin,threshold].every(Number.isFinite))
    for(const v of [live,team])assert.ok(v===null||(Array.isArray(v)&&v.length>0&&v.every(Number.isFinite)))
    if(live)eq(live.length,33)
    if(team)eq(team.length,32)
    model={live,margin,team,threshold}
  }
  eq(JSON.parse(JSON.stringify(model)),model,'Supply a portable JSON model')
  const files=[...sources(entry)].sort()
  return {split:'dev',controlKey,panel,entry,symbol,files,source:version(files),model,
    design:'Replace exactly one Shoal seat from move one. Same map, seat and initial combat stream.',
    metric:'Wins / all assigned seats. A timeout is not a win. Compare gain and loss against the same physical control seat. Stratified 10000 whole-map resamples.'}
}
async function loadAdapter(d){
  const fn=(await import(new URL(d.entry,url).href))[d.symbol]
  assert.equal(typeof fn,'function')
  return fn
}
export async function freeze(options){
  const d=descriptor(structuredClone(options)),key=digest(d),dir=matchDir(key)
  boards()
  await loadAdapter(d)
  const releaseLock=lock(dir)
  try{
    save(dir,'plan',d)
    save(dir,'frozen',{key,controlKey,source:d.source,model:digest(d.model)})
    return key
  }finally{releaseLock()}
}
function load(key){
  const dir=directory(key),d=get(dir,'plan')
  eq(digest(d),key)
  if(key===controlKey)eq(d,protocol)
  else{
    eq(d,descriptor(d))
    eq(get(dir,'frozen'),{key,controlKey,source:d.source,model:digest(d.model)})
  }
  return d
}
export function status(key=controlKey){
  const dir=directory(key),files=existsSync(dir)?readdirSync(dir):[]
  const n=files.filter(f=>/^done-\d+\.json$/.test(f)).length
  const games=files.includes('games')?readdirSync(join(dir,'games')).filter(f=>f.endsWith('.json.gz')).length:0
  return {key,maps:n,total:360,games,expected:key===controlKey?360:1080,sealed:files.includes('seal.json')}
}
function record(rt,m,dir,key,seat,mode,play){
  const arm=seat===null?'shoal':'candidate',file=path(dir,m,seat,arm)
  const fresh=!existsSync(file)
  if(fresh){
    assert.equal(mode,'play','Missing game during verification')
    const one=play(),receipt=audit(rt,m,one,seat)
    const request=digest([key,m.i,m.terrain,seat,arm])
    compress(file,{request,one,receipt,link:digest([request,one,receipt])})
  }
  const item=verified(dir,key,m,seat,arm)
  eq([item.receipt.repairs,item.one.data.repairs],[0,[]])
  if(!fresh)eq(audit(rt,m,item.one,seat),item.receipt)
  if(mode==='rerun')eq(digest(play()),digest(item.one))
  return item
}
function receipt(key,j,m,links){
  return {key,j,i:m.i,count:links.length,proof:digest(links)}
}
function worker(rt,key,maps,plan,adapter){
  const dir=directory(key)
  return ({j,mode})=>{
    const m=maps[j]
    if(key===controlKey){
      const a=record(rt,m,dir,key,null,mode,()=>game(rt,m))
      const proof=receipt(key,j,m,[a.link])
      save(dir,'done-'+j,proof,mode!=='play')
      return proof
    }
    const base=verified(controlDir,controlKey,m,null,'shoal')
    eq(get(controlDir,'done-'+j),receipt(controlKey,j,m,[base.link]))
    eq([base.receipt.repairs,base.one.data.repairs],[0,[]])
    const control=base.one.data
    const rows=m.seats.map(seat=>{
      const other=record(rt,m,dir,key,seat,mode,()=>game(rt,m,seat,adapter,plan.model))
      const d=other.one.data,first=divergence(control,d,seat)
      const links={shoal:base.link,candidate:other.link}
      const results={shoal:terminal(control,seat),candidate:terminal(d,seat)}
      return {i:m.i,players:m.players,seat,first,links,results,routes:{shoal:'shoal',candidate:'candidate'}}
    })
    const proof=receipt(key,j,m,rows.map(r=>r.links))
    save(dir,'done-'+j,proof,mode!=='play')
    return {proof,rows}
  }
}
async function dispatch(key,maps,plan,jobs,workers){
  if(workers>1)return batch(url,tag+'/'+key,jobs,null,workers)
  const adapter=key===controlKey?null:await loadAdapter(plan),rt=runtime()
  try{
    const run=worker(rt,key,maps,plan,adapter)
    return jobs.map((job,j)=>{
      const data=run(job)
      if((j+1)%5===0||j+1===jobs.length)console.log((j+1)+'/'+jobs.length)
      return data
    })
  }finally{rt.close()}
}
if(!isMainThread&&typeof workerData==='string'&&workerData.startsWith('ladder-arena/')){
  const key=workerData.split('/').at(-1)
  eq(workerData,tag+'/'+key)
  const maps=boards(),d=load(key)
  const adapter=key===controlKey?null:await loadAdapter(d)
  await batch(url,workerData,null,worker(runtime(),key,maps,d,adapter))
}
function controlSeal(maps){
  const proofs=maps.map((m,j)=>{
    const p=get(controlDir,'done-'+j)
    eq([p.key,p.j,p.i,p.count],[controlKey,j,m.i,1])
    return p
  })
  return {key:controlKey,maps:maps.length,proof:digest(proofs)}
}
export function summarize(all,maps){
  eq([maps.length,all.length],[360,360])
  const links=new Set()
  for(const [j,{rows}] of all.entries()){
    const m=maps[j]
    eq(rows.map(t=>[t.i,t.players,t.seat]),m.seats.map(k=>[m.i,m.players,k]))
    for(const r of rows){
      eq(r.links.shoal,rows[0].links.shoal)
      links.add(r.links.candidate)
      if(r.first===null)eq(r.results.shoal,r.results.candidate)
    }
    links.add(rows[0].links.shoal)
  }
  eq(links.size,1440)
  const rows=all.flatMap(t=>t.rows),pairs=compare(rows,'candidate','shoal')
  eq(pairs.players.map(t=>[t.maps,t.n]),[[120,240],[120,360],[120,480]])
  const rates=(t,n)=>({players:n,...t,candidateRate:t.a/t.n,shoalRate:t.b/t.n,
    changed:rows.filter(r=>(!n||r.players===n)&&r.first!==null).length})
  return {games:links.size,all:rates(pairs.all,null),players:pairs.players.map((t,j)=>rates(t,j+2))}
}
async function execute(key,{workers=1,until=360,verify=false,rerun=false}={}){
  assert.ok(Number.isSafeInteger(workers)&&workers>=1&&workers<=16)
  assert.ok(Number.isSafeInteger(until)&&until>0&&until<=360)
  assert.ok(isMainThread)
  const mode=rerun?'rerun':verify?'verify':'play',dir=directory(key)
  const unlock=lock(dir)
  try{
    const maps=boards(),control=key===controlKey
    if(control)save(dir,'plan',protocol,mode!=='play')
    else eq(get(controlDir,'seal'),controlSeal(maps))
    const d=load(key),jobs=maps.slice(0,until).map((_,j)=>({j,mode}))
    const all=await dispatch(key,maps,d,jobs,workers)
    eq(load(key),d)
    if(until!==360)return status(key)
    eq(boards(),maps)
    if(control){
      const seal=controlSeal(maps)
      eq(seal.proof,digest(all))
      save(dir,'seal',seal,mode!=='play')
      return status(key)
    }
    const seal={key,controlKey,maps:360,seats:1080,proof:digest(all.map(t=>t.proof)),
      rows:digest(all.flatMap(t=>t.rows))}
    const report=summarize(all,maps)
    save(dir,'seal',seal,mode!=='play')
    save(dir,'rows',all.flatMap(t=>t.rows),mode!=='play')
    save(dir,'summary',{seal,...report},mode!=='play')
    return {seal,...report}
  }finally{unlock()}
}
export const runControl=options=>execute(controlKey,options)
export async function run(key,options){
  matchDir(key)
  load(key)
  if(!status().sealed)await runControl({...options,until:360})
  return execute(key,options)
}
if(import.meta.main&&isMainThread){
  setPriority(0,constants.priority.PRIORITY_LOW)
  const {values:v}=parseArgs({options:{control:{type:'boolean'},key:{type:'string'},
    workers:{type:'string',default:'1'},until:{type:'string',default:'360'},
    verify:{type:'boolean'},rerun:{type:'boolean'},status:{type:'boolean'}}})
  const opts={workers:+v.workers,until:+v.until,verify:v.verify,rerun:v.rerun}
  if(v.status)console.log(status(v.key))
  else{
    assert.ok(Boolean(v.control)!==Boolean(v.key),'Pass --control or --key <frozen key>')
    console.log(JSON.stringify(v.control?await runControl(opts):await run(v.key,opts)))
  }
}
