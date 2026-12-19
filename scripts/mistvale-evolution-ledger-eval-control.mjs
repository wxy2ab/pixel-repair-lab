// Opaque receipts only. Exclude previously allocated batches as a whole,
// including seats/maps omitted from their comparisons. No outcome reads
// are needed to allocate a new development batch.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {root,version,environment,compress} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {boards} from './mistvale-evolution-rank-boards.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {simulate,locate} from './mistvale-evolution-truce-games.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {inspect} from './mistvale-evolution-concert-eval-audit.mjs'
import {readControl as previous,filename,label,record} from './mistvale-evolution-truce-eval-control.mjs'
export {filename,label,record}
const evo=join(root,'training/mistvale/evolution')
export const home=join(evo,'ledger-eval')
export const indices=Object.freeze([14725,14726])
const dir=join(home,'control'),url=new URL(import.meta.url)
const prior='e432e4ecbbe863c756a3a90d4a2fadcb38472fd8d73692ff9b72752e53232c91'
const get=(folder,name)=>read(join(folder,name+'.json'))
const revision=version([url.href,'mistvale-v138-ffa.mjs','mistvale-free-for-all.mjs',...[
  'truce-eval-control','truce-games','truce-play','rank-boards','arena','beacon-orders','rendezvous-play',
  'council-games','known-forts','runtime','relief-mask','concert-eval-audit','fork-source','fork-play'
].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='ledger-control/'+revision
export function setup(){
  const db=previous(),earlyDir=join(evo,'truce-early-eval'),before=get(earlyDir,'plan')
  assert.equal(digest(before),prior)
  assert.equal(before.previous,db.key)
  assert.deepEqual(db.plan.indices,[14721,14722])
  assert.deepEqual(before.indices,[14723,14724])
  const old=new Set([...db.excluded,...db.plan.maps.map(m=>m.terrain)])
  assert.equal(digest([...old].sort()),before.excluded)
  assert.equal(old.size,12372)
  for(const m of before.maps)old.add(m.terrain)
  assert.equal(old.size,12444)
  const excluded=[...old].sort(),maps=[],tasks=[],groups=[],seeds=new Set()
  for(const index of indices){
    assert.ok(!existsSync(join(evo,'routing/dev/batch-'+index)))
    const b=boards(index)
    groups.push({index,hash:b.hash})
    for(const t of b.tasks){
      const {row}=b.load(t),{config,terrain}=row
      assert.deepEqual([row.split,row.rival],['dev','v1312'])
      if(!t.seat){
        // Official final maps use the entire distinct [0xc0000000,2^32)
        // prefix. Do not enumerate or open any hidden evaluation maps.
        assert.ok(config.seed>=0x80000000&&config.seed<0xc0000000&&!seeds.has(config.seed))
        assert.ok(!old.has(terrain),'Duplicate development or training terrain')
        old.add(terrain)
        seeds.add(config.seed)
        maps.push({index,i:t.i,terrain,config})
      }
      if(config.victory==='leaders')tasks.push({...t,index,terrain,fog:config.fog,mode:config.mode,town:config.townLimits?.actions??0})
    }
    for(const p of [2,3,4]){
      const rows=tasks.filter(t=>t.index===index&&t.players===p)
      assert.equal(rows.length,6*p)
      for(const g of Map.groupBy(rows,t=>t.i).values())
        assert.deepEqual(g.map(t=>t.seat),Array.from({length:p},(_,j)=>j))
    }
  }
  assert.equal(tasks.length,108)
  assert.equal(seeds.size,72)
  const {weights}=db
  const plan={revision,engine:environment(),prior,previous:db.key,files:db.plan.files,source:db.plan.source,
    excluded:digest(excluded),excludedCount:excluded.length,indices,groups,maps,tasks,weights:digest(weights),
    split:'dev',opponent:'v1312',protocol:'Native truce(base), every physical seat on every leader map at 2/3/4 players.'}
  return {key:digest(plan),dir,plan,weights,tasks,excluded}
}
const sets=new Map()
export function load(t,weights){
  assert.ok(indices.includes(t.index)&&[2,3,4].includes(t.players))
  if(!sets.has(t.index))sets.set(t.index,boards(t.index,{worker:true}))
  const proof=sets.get(t.index).load(t),{row}=proof
  assert.deepEqual([row.split,row.rival,row.terrain,row.seat,row.config.victory,row.config.townLimits?.actions??0],
    ['dev','v1312',t.terrain,t.seat,'leaders',t.town])
  return {proof,env:{config:{policy:weights.shared}}}
}
if(!isMainThread&&workerData===tag){
  const M=runtime(),P=masked(M)
  installKnownForts(M)
  const plan=get(dir,'plan'),key=digest(plan),weights=get(dir,'weights')
  assert.equal(plan.revision,revision)
  assert.equal(digest(weights),plan.weights)
  await batch(url,tag,null,({t,verify,pin})=>{
    assert.equal(pin,key)
    const src=load(t,weights),path=join(dir,'games',filename(t))
    let initial
    if(!existsSync(path)){
      assert.ok(!verify)
      const game=simulate(M,src,weights.intent,'base')
      initial=locate(P,t,src,game.data)
      const request=digest([key,t,src.proof,plan.weights,'base'])
      compress(path,{request,game,point:initial,link:digest([request,game,initial])})
    }
    const {game,point,link}=record({key,dir,plan},t,src.proof)
    assert.deepEqual(point,initial===undefined?locate(P,t,src,game.data):initial)
    assert.deepEqual(game.log,point?[{forecast:point.proposal,mode:'base',turns:[]}]:[])
    if(point)assert.deepEqual(game.data.trace[point.offset],[t.seat,point.round,point.action])
    inspect(src.proof,game.data)
    for(const e of game.data.events){
      assert.notEqual(e.stage,'truce')
      assert.deepEqual(game.data.trace[e.offset],[t.seat,e.round,e.action])
    }
    return {id:label(t),link}
  })
}
export function readControl(){
  const db=setup(),{key,plan,tasks,weights,excluded}=db
  assert.deepEqual(get(dir,'plan'),plan)
  assert.deepEqual(get(dir,'weights'),weights)
  assert.deepEqual(get(dir,'excluded'),excluded)
  const receipt=get(dir,'receipt'),links=get(dir,'links')
  assert.deepEqual(receipt,{key,count:tasks.length,hash:digest(links)})
  assert.deepEqual(links.map(t=>t.id),tasks.map(label))
  return {...db,receipt,links:new Map(links.map(t=>[t.id,t.link]))}
}
export async function run({threads=2,verify=false,prepare=false}={}){
  assert.ok(Number.isSafeInteger(threads)&&threads>=1&&threads<=2)
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const release=verify?()=>{}:lock(dir)
  try{
    const {key,plan,weights,tasks,excluded}=setup()
    if(!verify&&!existsSync(join(dir,'plan.json')))assert.ok(!existsSync(join(dir,'games')))
    write(dir,'excluded',excluded,verify)
    write(dir,'weights',weights,verify)
    write(dir,'plan',plan,verify)
    console.log(JSON.stringify({key,threads,pid:process.pid,seats:tasks.length,excluded:excluded.length}))
    if(prepare)return
    const jobs=tasks.map(t=>({t,pin:key,verify})).sort((a,b)=>b.t.players-a.t.players)
    const links=await batch(url,tag,jobs,null,threads)
    const order=new Map(tasks.map((t,j)=>[label(t),j]))
    links.sort((a,b)=>order.get(a.id)-order.get(b.id))
    assert.deepEqual(links.map(t=>t.id),tasks.map(label))
    const receipt={key,count:tasks.length,hash:digest(links)}
    write(dir,'links',links,verify)
    write(dir,'receipt',receipt,verify)
    console.log(JSON.stringify(receipt))
  }finally{release()}
}
if(isMainThread&&import.meta.main){
  const {values}=parseArgs({options:{threads:{type:'string'},verify:{type:'boolean'},prepare:{type:'boolean'}}})
  await run({...values,threads:Number(values.threads??2)})
}
