// Native pre-registered controls on fresh rank development groups. Only
// opaque links leave the worker; no policy choice, score or outcome is
// published by this runner.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync,readFileSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {schedule,M} from './mistvale-v13-auto-search.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {root,version,environment,compress,packed} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {boards} from './mistvale-evolution-rank-boards.mjs'
import {trainingBoards} from './mistvale-evolution-routing-boards.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {parameters} from './mistvale-evolution-detach-port.mjs'
import {input} from './mistvale-evolution-council-games.mjs'
import {simulate,locate} from './mistvale-evolution-truce-games.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {inspect} from './mistvale-evolution-concert-eval-audit.mjs'

const evo=join(root,'training/mistvale/evolution')
export const home=join(evo,'truce-eval')
export const indices=Object.freeze([14721,14722])
const url=new URL(import.meta.url)
function dependencies(file,seen=new Set()){
  if(seen.has(file))return seen
  seen.add(file)
  const code=readFileSync(new URL(file,url),'utf8')
  for(const match of code.matchAll(/(?:from\s*|import\s*)['"]\.\/(mistvale-[a-z0-9-]+\.mjs)['"]/g))
    dependencies(match[1],seen)
  return seen
}
const files=Array.from(dependencies('mistvale-evolution-truce-play.mjs')).sort()
const revision=version([url.href,'mistvale-v138-ffa.mjs','mistvale-free-for-all.mjs',...files,...[
  'truce-games','beacon-orders','rendezvous-play','council-games','rank-boards','routing-boards','adaptive-driver',
  'known-forts','runtime','detach-port','concert-eval-audit','fork-source','fork-play'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='truce-development/'+revision
const pivot='b8cf7f9dc70ca364e66068cfd845b24ba7383f2b5e770e443359bd1d387d54ff'
const get=(dir,name)=>read(join(dir,name+'.json'))
const control=join(home,'control')
export const filename=t=>t.i+'-'+t.seat+'.json.gz'
export const label=t=>t.i+'/'+t.seat
function exclusion(){
  const dir=join(evo,'pivot/arena',pivot),prior=get(dir,'plan'),blocked=get(dir,'blocked')
  assert.equal(digest(prior),pivot)
  assert.equal(digest(blocked),prior.blocked)
  assert.deepEqual(prior.indices,[51,52])
  const old=new Set(blocked)
  assert.equal(old.size,12012)
  for(const map of prior.maps)old.add(map.terrain)
  assert.equal(old.size,12084)
  // Extend the previous exclusions with whole batches, not just the
  // selected seats. River search and its internal arena use training maps.
  for(let index=37;index<=42;index++){
    const b=trainingBoards(index)
    for(const t of b.tasks)if(!t.seat)old.add(b.load(t).row.terrain)
  }
  const river=get(join(evo,'river'),'config')
  for(const split of ['search','arena'])for(const {config} of schedule(river,8192+37,split)){
    const g=open(config)
    try{old.add(digest(M.mapOf(g.view()).tiles))}finally{g.dispose()}
  }
  return [...old].sort()
}
export function setup(){
  const weights=parameters(),excluded=existsSync(join(control,'excluded.json'))?get(control,'excluded'):exclusion()
  const old=new Set(excluded),maps=[],tasks=[],seeds=new Set(),groups=[]
  assert.ok(old.size===excluded.length&&old.size>=12300)
  const fetch=input()
  for(const index of [33,34,35]){
    const b=trainingBoards(index,{worker:true})
    const {env}=fetch({...b.tasks[0],index})
    assert.deepEqual(env.config.policy,weights.shared)
  }
  for(const index of indices){
    assert.ok(!existsSync(join(evo,'routing/dev/batch-'+index)))
    const b=boards(index)
    groups.push({index,hash:b.hash})
    for(const t of b.tasks){
      const {row}=b.load(t),{terrain,config}=row
      assert.deepEqual([row.split,row.rival],['dev','v1312'])
      if(t.seat===0){
        assert.ok(config.seed>=0x80000000&&config.seed<0xc0000000&&!seeds.has(config.seed))
        assert.ok(!old.has(terrain),'Repeated training or development terrain')
        old.add(terrain)
        seeds.add(config.seed)
        maps.push({index,i:t.i,terrain,config})
      }
      if(t.players>=3&&config.victory==='leaders')
        tasks.push({...t,index,terrain,fog:config.fog,mode:config.mode})
    }
    for(const p of [3,4]){
      const rows=tasks.filter(t=>t.players===p&&t.index===index)
      assert.equal(rows.length,6*p)
      for(const list of Map.groupBy(rows,t=>t.i).values())
        assert.deepEqual(list.map(t=>t.seat),Array.from({length:p},(_,j)=>j))
    }
  }
  assert.equal(tasks.length,84)
  assert.equal(seeds.size,72)
  const plan={revision,engine:environment(),files,source:version(files),pivot,excluded:digest(excluded),
    excludedCount:excluded.length,groups,maps,tasks,indices,weights:digest(weights),split:'dev',opponent:'v1312',
    protocol:'Native truce(base), leaders only, 3/4 players, every seat. Never choose seats by outcome.'}
  const key=digest(plan)
  return {key,dir:control,plan,weights,tasks,excluded}
}
const sets=new Map()
export function load(t,weights){
  if(!sets.has(t.index))sets.set(t.index,boards(t.index,{worker:true}))
  const proof=sets.get(t.index).load(t),{row}=proof
  assert.ok(indices.includes(t.index)&&[3,4].includes(t.players))
  assert.deepEqual([row.config.victory,row.terrain,row.seat,row.rival,row.split],['leaders',t.terrain,t.seat,'v1312','dev'])
  return {proof,env:{config:{policy:weights.shared}}}
}
const request=(key,t,proof,weights)=>digest([key,t,proof,weights,'base'])
export function record(db,t,proof,expected){
  const {key,dir,plan}=db
  const item=packed(join(dir,'games',filename(t)))
  assert.equal(item.request,request(key,t,proof,plan.weights))
  assert.equal(item.link,digest([item.request,item.game,item.point]))
  if(expected)assert.equal(expected,item.link)
  return item
}
function validate(M,t,src,game,point){
  const {data,log}=game
  inspect(src.proof,data)
  for(const e of data.events){
    assert.notEqual(e.stage,'truce')
    assert.deepEqual(data.trace[e.offset],[t.seat,e.round,e.action])
  }
  assert.deepEqual(log,point?[{forecast:point.proposal,mode:'base',turns:[]}]:[])
  if(point)assert.deepEqual(data.trace[point.offset],[t.seat,point.round,point.action])
}
if(!isMainThread&&workerData===tag){
  const runtimeM=runtime(),P=masked(runtimeM)
  installKnownForts(runtimeM)
  await batch(url,tag,null,({key,t,verify,expected})=>{
    const weights=get(control,'weights')
    assert.equal(digest(weights),expected)
    const src=load(t,weights),path=join(control,'games',filename(t))
    if(!existsSync(path)){
      assert.ok(!verify)
      const game=simulate(runtimeM,src,weights.intent,'base')
      const point=locate(P,t,src,game.data)
      validate(runtimeM,t,src,game,point)
      const q=request(key,t,src.proof,expected)
      compress(path,{request:q,game,point,link:digest([q,game,point])})
    }
    const db={key,dir:control,plan:{weights:expected}}
    const {game,link,point}=record(db,t,src.proof)
    if(verify||game.repairs.length){
      assert.deepEqual(locate(P,t,src,game.data),point)
      validate(runtimeM,t,src,game,point)
    }
    return {id:label(t),link}
  })
}
export function readControl(){
  const db=setup(),{dir,key,tasks,plan,weights}=db
  assert.deepEqual(plan,get(dir,'plan'))
  assert.deepEqual(weights,get(dir,'weights'))
  const receipt=get(dir,'receipt'),links=get(dir,'links')
  assert.deepEqual(receipt,{key,count:tasks.length,hash:digest(links)})
  assert.deepEqual(links.map(t=>t.id),tasks.map(label))
  return {...db,receipt,links:new Map(links.map(t=>[t.id,t.link]))}
}
export async function run({threads=2,verify=false,prepare=false}={}){
  assert.ok(Number.isSafeInteger(threads)&&threads>=1&&threads<=2)
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const release=verify?()=>{}:lock(control)
  try{
    const {dir,key,plan,tasks,weights,excluded}=setup()
    if(!verify&&!existsSync(join(dir,'plan.json')))assert.ok(!existsSync(join(dir,'games')))
    if(verify)assert.deepEqual(exclusion(),excluded)
    write(dir,'excluded',excluded,verify)
    write(dir,'weights',weights,verify)
    write(dir,'plan',plan,verify)
    console.log(JSON.stringify({key,threads,pid:process.pid,seats:tasks.length,excluded:excluded.length}))
    if(prepare)return
    const jobs=tasks.map(t=>({key,t,verify,expected:plan.weights})).sort((a,b)=>b.t.players-a.t.players)
    const links=await batch(url,tag,jobs,null,threads)
    const order=new Map(tasks.map((t,j)=>[label(t),j]))
    links.sort((a,b)=>order.get(a.id)-order.get(b.id))
    assert.deepEqual(links.map(t=>t.id),tasks.map(label))
    const receipt={key,count:links.length,hash:digest(links)}
    write(dir,'links',links,verify)
    write(dir,'receipt',receipt,verify)
    console.log(JSON.stringify(receipt))
  }finally{release()}
}
if(isMainThread&&import.meta.main){
  const {values}=parseArgs({options:{threads:{type:'string'},verify:{type:'boolean'},prepare:{type:'boolean'}}})
  await run({...values,threads:Number(values.threads??2)})
}
