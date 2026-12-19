// No training outcomes except for the frozen public weights. For a given
// seat all arms are identical until one public choice, so a duplicate
// choice reuses the same deterministic path. Every path is replayed.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {isMainThread,workerData} from 'node:worker_threads'
import {digest,read,fingerprint} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version,root,packed,compress} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {batch} from './mistvale-parallel.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {core} from './mistvale-evolution-campaign-trials.mjs'
import {parent} from './mistvale-evolution-council-games.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {scan} from './mistvale-evolution-fork-source.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {match} from './mistvale-evolution-rendezvous-play.mjs'
import {boards} from './mistvale-evolution-rank-boards.mjs'
import {trainingBoards} from './mistvale-evolution-routing-boards.mjs'
import {manifest} from './mistvale-evolution-detach-eval-maps.mjs'
import {pivot} from './mistvale-evolution-pivot-policy.mjs'
import {pick} from './mistvale-evolution-pivot-learn.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {revision as games} from './mistvale-evolution-pivot-games.mjs'
const rootDir=join(root,'training/mistvale/evolution')
const home=join(rootDir,'pivot/arena'),indices=[51,52]
const playerKey='6abdb1154ee7e7bc4255e985d13be62836bd26fcd70b1b6505451560a8dcb77e'
const modelKey='2b27cddafced5042e0e11a0b302517599a84aa440e2339f6bae96b933c4256d7'
const revision=version([import.meta.url,'mistvale-v138-ffa.mjs','mistvale-free-for-all.mjs',...[
 'pivot-learn','pivot-fit','pivot-policy','rank-boards','routing-boards','detach-eval-maps','campaign-stats',
 'campaign-trials','known-forts','adaptive-driver','rendezvous-play','fork-source'].map(t=>'mistvale-evolution-'+t+'.mjs')])
const tag='pivot-eval/'+revision,url=new URL(import.meta.url)
export function parameters(){
  const dir=join(rootDir,'pivot/forward',playerKey)
  assert.equal(digest(read(join(dir,'plan.json'))),playerKey)
  const net=read(join(dir,'model.json'))
  assert.equal(digest(net),modelKey)
  const player=read(join(dir,'player.json'))
  assert.deepEqual(Object.keys(player).sort(),['play/drive','play/reinforce'])
  for(const [k,v] of Object.entries(player))assert.deepEqual(v,{w:net[k].w})
  const {shared}=core(),intent=frozen().model.x
  assert.equal(digest(shared),'c2fc849fd947d4226c5d89ada5ccdccd9fd7429c9b1b042e12be539fb60ded6f')
  return {player,intent,shared}
}
export function allocate(){
  const prior=manifest(),old=new Set(read(join(rootDir,'detach-eval/excluded.json')))
  for(const map of prior.data.maps)old.add(map.terrain)
  for(let index=33;index<=36;index++){
    const db=trainingBoards(index)
    for(const t of db.tasks.filter(t=>t.seat===0))old.add(db.load(t).row.terrain)
  }
  assert.equal(old.size,12012)
  const blocked=[...old].sort(),maps=[],tasks=[]
  for(const index of indices){
    assert.ok(!existsSync(join(rootDir,'routing/dev/batch-'+index)))
    const db=boards(index)
    for(const t of db.tasks){
      const {terrain,config,split,rival}=db.load(t).row
      assert.deepEqual([split,rival],['dev','v1312'])
      if(!t.seat){
        assert.ok(!old.has(terrain))
        old.add(terrain)
        maps.push({index,i:t.i,terrain,config})
      }
      tasks.push({...t,index,terrain,victory:config.victory})
    }
  }
  for(const n of [2,3,4]){
    const sample=maps.filter(t=>t.config.sides===n)
    assert.equal(sample.length,24)
    assert.equal(sample.filter(t=>t.config.victory==='leaders').length,12)
    for(const mode of ['off','partial','all'])assert.equal(sample.filter(t=>t.config.fog===mode).length,8)
  }
  const weights=parameters()
  const plan={revision,games,playerKey,modelKey,weights:digest(weights),engine:fingerprint(),prior:prior.key,
    blocked:digest(blocked),indices,maps,tasks,split:'dev',opponent:'v1312',first:'stay',alternatives:['reinforce','learned'],
    method:'One game per distinct public response. No retries. All seats, native engine. Timeout is not a win.'}
  const key=digest(plan),dir=join(home,key)
  return {dir,key,plan,blocked,weights}
}
function simulate(M,weights,proof,arm){
  const log={salvo:[],repairs:[]}
  const data=match(M,proof,ctx=>{
    const team=parent(ctx,weights.shared)
    return checked(M,team,pivot(M,team,weights.intent,()=>arm,log),t=>log.repairs.push(t))
  })
  return {data,log}
}
if(!isMainThread&&workerData===tag){
  const M=runtime(),weights=parameters(),sets=new Map()
  installKnownForts(M)
  await batch(url,tag,null,({t,key,dir,verify})=>{
    if(!sets.has(t.index))sets.set(t.index,boards(t.index,{worker:true}))
    const proof=sets.get(t.index).load(t),{seat,i,terrain,players,victory}=t
    assert.equal(terrain,proof.row.terrain)
    const play=arm=>{
      const request=digest([key,t,proof,arm,digest(weights)])
      const file=join(dir,arm,i+'-'+seat+'.json.gz')
      if(!existsSync(file)){
        assert.ok(!verify)
        const game=simulate(M,weights,proof,arm)
        compress(file,{request,game,link:digest([request,game])})
      }
      const {request:stamp,game,link}=packed(file)
      assert.equal(stamp,request)
      assert.equal(link,digest([request,game]))
      const {data,log}=game,score=terminal(data,seat)
      scan({proof,base:{...data,win:score.win}},undefined,[])
      return {data,log,score,link}
    }
    const base=play('stay'),state=base.log.decision?.state
    const learned=pick(weights.player,state).primary
    const choices={stay:'stay',reinforce:state?'reinforce':'stay',learned}
    const variants={stay:base}
    if(state){
      assert.ok(players>2&&victory==='leaders')
      const n=base.data.trace.findIndex(([k,r])=>k===seat&&r===state.round)
      assert.ok(n>=0)
      for(const arm of new Set(Object.values(choices))){
        if(arm==='stay')continue
        const v=variants[arm]=play(arm)
        assert.deepEqual(v.log.decision,{state,choice:arm})
        assert.equal(v.data.combat,base.data.combat)
        assert.deepEqual(v.data.trace.slice(0,n),base.data.trace.slice(0,n))
      }
    }
    const transform=f=>Object.fromEntries(Object.entries(choices).map(([name,arm])=>[name,f(variants[arm])]))
    if(verify&&Object.values(variants).some(v=>v.score.win!==base.score.win))
      for(const [arm,v] of Object.entries(variants))assert.equal(digest(simulate(M,weights,proof,arm)),digest({data:v.data,log:v.log}))
    return {...t,active:!!state,choices,links:transform(v=>v.link),results:transform(v=>v.score),
      played:Object.keys(variants).length,repairs:Object.values(variants).reduce((n,v)=>n+v.log.repairs.length,0)}
  })
}
export async function run(verify,threads){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const {key,dir,plan,weights,blocked}=allocate(),release=verify?()=>{}:lock(dir)
  try{
    console.log(JSON.stringify({key,n:plan.tasks.length,excluded:blocked.length}))
    write(dir,'plan',plan,verify)
    write(dir,'weights',weights,verify)
    write(dir,'blocked',blocked,verify)
    const jobs=plan.tasks.map(t=>({t,key,dir,verify}))
    const rows=await batch(url,tag,jobs,null,threads)
    const by=panel=>report(panel,['stay','reinforce','learned'])
    const all=by(rows),multi=by(rows.filter(t=>t.players>=3&&t.victory==='leaders'))
    const summary={key,hash:digest(rows),active:rows.filter(t=>t.active).length,played:rows.reduce((a,t)=>a+t.played,0),
      repairs:rows.reduce((a,t)=>a+t.repairs,0),all,multi}
    write(dir,'rows',rows,verify)
    write(dir,'summary',summary,verify)
    if(verify)write(dir,'verified',{key,hash:summary.hash,receipt:digest(summary)},existsSync(join(dir,'verified.json')))
    console.log(JSON.stringify({key,active:summary.active,played:summary.played,all:all.all}))
  }finally{release()}
}
if(import.meta.main&&isMainThread)await run(process.argv.includes('--verify'),Number(process.env.PIVOT_WORKERS||3))
