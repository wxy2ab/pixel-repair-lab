// Fixed independent comparison. No training, arm selection or interim scoring.
import assert from 'node:assert/strict'
import {join,relative} from 'node:path'
import {existsSync,readdirSync} from 'node:fs'
import {isMainThread,workerData} from 'node:worker_threads'
import {lock} from './train-mistvale-v13-auto.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {get} from './mistvale-evolution-cairn-arena.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {table} from './mistvale-evolution-toll-archive.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {observer} from './mistvale-evolution-cairn-public.mjs'
import {runOne,validate,mode,opponent} from './mistvale-evolution-tideline-base.mjs'
import {home as bankDir,sealed,indices,validate as checkBank} from './mistvale-evolution-inlet-maps.mjs'
import {home as loopDir,training} from './mistvale-evolution-inlet-training.mjs'
import {sweep} from './mistvale-evolution-inlet-sweep-policy.mjs'
import {raid} from './mistvale-evolution-inlet-sweep-raid.mjs'

const url=new URL(import.meta.url),revision=version([...sources('mistvale-evolution-inlet-sweep-blind.mjs')])
const tag='inlet-sweep-blind/'+revision
const root=join(bankDir,'..'),where=join(root,'inlet-sweep-blind')
const frozen='99ee0e68314867d54c97b7e897d4a8904848f604508d4b401a193b817615c948'
const source=join(root,'tideline','compare',frozen)

export function disjoint(maps,references){
  const seen=f=>new Set(maps.map(f))
  const ids=seen(t=>t.i),seeds=seen(t=>t.config.seed),tiles=seen(t=>t.terrain)
  for(const t of references){
    assert.ok(!ids.has(t.i)&&!seeds.has(t.config?.seed)&&!tiles.has(t.terrain),'Held-out map already referenced')
  }
}
export function setup(){
  const bank=sealed(),train=training()
  const archive=get(bankDir,'manifest'),history=get(bankDir,'excluded'),kept=get(loopDir,'excluded')
  assert.deepEqual([digest(history),digest(kept),history.length,kept.length,archive.engine],
    [archive.history,get(loopDir,'manifest').history,29376,30240,environment()])
  checkBank(bank.maps,history)
  const maps=bank.maps.filter(t=>t.players===4&&mode(t)==='eliminate-open')
  validate(maps,'dev')
  assert.deepEqual([indices[0],indices.at(-1),maps.length,maps.flatMap(t=>t.seats).length],[14933,14956,48,192])
  for(const j of indices)assert.equal(maps.filter(t=>t.index===j).length,2)
  assert.ok(maps.every(t=>kept.includes(t.terrain)))
  disjoint(maps,train.maps)
  const old=get(source,'plan')
  assert.deepEqual([digest(old),old.revision,old.opponent,old.engine,old.split,old.options],
    [frozen,version([...sources('mistvale-evolution-inlet-sweep-repeat.mjs')]),opponent,environment(),'search',{raid}])
  const plan={revision,opponent,engine:environment(),split:'dev',bank:bank.key,loop:train.key,frozen,
    options:old.options,maps,primary:'raidVsBase',rule:'All four seats on every 4-player eliminate-open map. V13.12 and public observer throughout. Timeout is not a win. Paired whole-map bootstrap. No feedback to training.'}
  const key=digest(plan),dir=join(where,key)
  return {key,dir,plan}
}
function census(maps){
  const records=[]
  function scan(d){
    if(!existsSync(d))return
    const files=readdirSync(d,{withFileTypes:true})
    for(const f of files){
      if(f.name==='plan.json'){
        const p=get(d,'plan'),refs=p.maps??p.tasks?.map(t=>t.map??t)??[]
        disjoint(maps,refs)
        records.push({name:relative(root,d).replaceAll('\\','/'),hash:digest(p),n:refs.length})
      }else if(f.isDirectory()&&!['games','traces','replays','packs','records','proofs'].includes(f.name)){
        scan(join(d,f.name))
      }
    }
  }
  for(const d of ['inlet','inlet-retry','inlet-duel-review','inlet-port','inlet-sweep','tideline'])scan(join(root,d))
  return records.sort((a,b)=>a.name.localeCompare(b.name,'en'))
}
if(!isMainThread&&workerData===tag){
  const M=native()
  installKnownForts(M)
  const mask=observer(M)
  let plan
  batch(url,tag,null,({key,dir,i,seat,verify,again})=>{
    if(!plan){
      plan=get(dir,'plan')
      assert.deepEqual([digest(plan),plan.revision,plan.frozen,plan.options],[key,revision,frozen,{raid}])
    }
    const m=plan.maps.find(t=>t.i===i),arm=seat===null?'base':'raid'
    const driver=(P,ctx,base,record)=>sweep(P,ctx,base,record,plan.options.raid)
    const {one,link,receipt}=runOne(M,mask,m,seat,arm,dir,key,seat===null?null:driver,verify,again)
    const d=one.data
    if(seat!==null)for(const {offset,round,action} of one.orders[seat]){
      assert.ok(round===5||round===6)
      assert.deepEqual(d.trace[offset],[seat,round,action])
    }
    return {i,seat,arm,link,combat:d.combat,n:receipt.n,changes:one.orders.flat().length,
      results:seat===null?m.seats.map(k=>terminal(d,k)):[terminal(d,seat)]}
  })
}
export function pair(plan,games){
  const rows=[]
  let i=0
  for(const m of plan.maps){
    const b=games[i++]
    assert.deepEqual([b.i,b.seat,b.arm,b.changes],[m.i,null,'base',0])
    for(const seat of m.seats){
      const t=games[i++]
      assert.deepEqual([t.i,t.seat,t.arm,t.combat],[m.i,seat,'raid',b.combat])
      const {index,players,config:{fog,richness}}=m
      const results={base:b.results[seat],raid:t.results[0]}
      assert.ok(t.changes||results.base.hash===results.raid.hash)
      rows.push({index,i:m.i,players,seat,fog,richness,links:{base:b.link,raid:t.link},results})
    }
  }
  assert.equal(i,games.length)
  return rows
}
export async function run(verify=false,again=false){
  const {key,dir,plan}=setup()
  const closed=verify||again||existsSync(join(dir,'summary.json'))
  const release=closed?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,closed)
    if(!existsSync(join(dir,'prior.json')))write(dir,'prior',census(plan.maps),closed)
    const prior=get(dir,'prior')
    for(const {name,hash} of prior)assert.equal(digest(get(join(root,name),'plan')),hash)
    const jobs=plan.maps.flatMap(m=>[null,...m.seats].map(seat=>({dir,key,i:m.i,seat,verify:closed,again})))
    console.log(JSON.stringify({key,jobs:jobs.length,prior:prior.length,overlap:0}))
    const games=await batch(url,tag,jobs,null,4),rows=pair(plan,games)
    const csv=[['batch','map','seat','fog','base','raid','base_rounds','raid_rounds','base_loss','raid_loss','base_hash','raid_hash']]
    for(const t of rows){
      const {base:a,raid:r}=t.results
      csv.push([t.index,t.i,t.seat,t.fog,+a.win,+r.win,a.rounds,r.rounds,a.losses,r.losses,a.hash,r.hash])
    }
    const stats=report(rows,['base','raid'])
    const summary={key,prior:digest(prior),hash:digest(rows),games:digest(games),n:games.length,
      commands:games.reduce((n,t)=>n+t.n,0),csv:table(dir,'paired',csv,closed),...stats}
    for(const [k,v] of Object.entries({games,rows,summary}))write(dir,k,v,closed)
    console.log(JSON.stringify({key,commands:summary.commands,all:stats.all}))
  }finally{release()}
}
if(import.meta.main&&isMainThread)await run(process.argv.includes('--verify'),process.argv.includes('--rerun'))
