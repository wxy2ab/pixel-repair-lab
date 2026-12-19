// Curriculum with two objectives. The deployment model learns from all
// starts. Only the retry model also sees old unsolved training positions.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {isMainThread,workerData} from 'node:worker_threads'
import {batch} from './mistvale-parallel.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version,root,packed,compress} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {match} from './mistvale-evolution-rendezvous-play.mjs'
import {input,parent} from './mistvale-evolution-council-games.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {setup} from './mistvale-evolution-routing-games.mjs'
import {manifest} from './mistvale-evolution-detach-eval-maps.mjs'
import {evidence} from './mistvale-evolution-sentry-atlas.mjs'
import {rotate} from './mistvale-evolution-detach-rotate.mjs'
import {staged} from './mistvale-evolution-maneuver-stage.mjs'
import {finish} from './mistvale-evolution-detach-policy.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {arms,decision,update,alternatives} from './mistvale-evolution-detach-learning.mjs'

const revision=version([import.meta.url,...['detach-search','detach-learning','detach-policy','detach-lanes',
  'detach-split','detach-rotate','detach-eval-maps','routing-games','routing-boards','relief-mask','relief-budget',
  'relief-public','relief-axis','relief-muster','contact-field','maneuver-stage','maneuver-policy',
  'maneuver-intent','council-games','beacon-orders','rendezvous-play','sentry-atlas'].map(t=>'mistvale-evolution-'+t+'.mjs')])
const base=join(root,'training/mistvale/evolution')
const tag='detach-cycle/'+revision
const url=new URL(import.meta.url)
const get=(d,n)=>read(join(d,n+'.json'))
const warmup=["detach/search/d2baf5f7114473d80da9140a2e10012124168df790e4777ba201bc24ce489b96","detach/search/6501f3cb98fbecca41eb8875a52236ebccc3f5f3f58583fbda2598e81a7b6975","detach/search/67c792bc8f35d0d512b1f8b1a7fd8f171cf0e24b0f452a8d1d9791c6fd2357c6"]
export function warm(){
  const cases=new Map(),receipts=[]
  for(const name of warmup){
    const dir=join(base,name),meta=get(dir,'summary'),rows=get(dir,'rows')
    assert.equal(meta.key,digest(get(dir,'plan')))
    assert.equal(meta.hash,digest(rows))
    assert.equal(rows.length,72)
    receipts.push(digest(meta))
    for(const a of rows){
      const {players,terrain,id,cap,axis,score}=a
      const t=cases.get(id)??{terrain,players,seat:Number(id.split('/')[1]),cap,results:{}}
      assert.deepEqual([terrain,players,cap],[t.terrain,t.players,t.cap])
      assert.ok(!t.results[axis])
      t.results[axis]=score
      cases.set(id,t)
    }
  }
  assert.equal(cases.size,72)
  let model={}
  for(const group of Map.groupBy([...cases.values()],t=>t.terrain).values())model=update(model,group,true)
  return {model,receipts}
}
function simulate(M,source,intent,k){
  const {proof,env}=source,log=[],salvo=[],repairs=[]
  const data=match(M,proof,ctx=>{
    const team=parent(ctx,env.config.policy)
    const start=k==='staged'?staged(masked(M),team,intent,'both'):rotate(M,team,intent,k,log,true)
    return checked(M,team,finish(M,team,start,t=>salvo.push(t)),t=>repairs.push(t))
  })
  return {data,log,salvo,repairs}
}
if(!isMainThread&&workerData?.startsWith?.(tag)){
  const M=runtime(),fetchSource=input(),intent=frozen().model.x
  installKnownForts(M)
  await batch(url,tag,null,({t,dir,key,verify})=>{
    const src=fetchSource(t),{proof,env}=src
    const {i,seat,players,terrain,cap,pick}=t
    assert.deepEqual([proof.row.terrain,proof.row.config.victory,proof.row.config.townLimits?.actions??0],
      [terrain,'leaders',cap])
    const routes=arms(players),primary=pick.primary
    const order=[primary,pick.retry[primary]]
    order.push(...routes.filter(k=>!order.includes(k)))
    assert.equal(new Set(order).size,routes.length)
    const results={},links={},wins={}
    for(const k of order){
      const request=digest([key,proof,env.config.policy,k])
      const file=join(dir,k,i+'-'+seat+'.json.gz')
      if(!existsSync(file)){
        assert.ok(!verify)
        const game=simulate(M,src,intent,k)
        compress(file,{request,game,link:digest([request,game])})
      }
      const {request:q,game,link}=packed(file)
      assert.equal(q,request)
      assert.equal(link,digest([request,game]))
      assert.equal(game.data.terrain,terrain)
      const score=terminal(game.data,seat)
      results[k]=score
      links[k]=link
      if(score.win)wins[k]=evidence(t,proof,'cycle-'+k,file,link,game.data,score)
      if(verify&&(score.win||game.repairs.length))assert.deepEqual(simulate(M,src,intent,k),game)
    }
    return {...t,order,results,wins,links,search:alternatives(pick,results,players)}
  })
}
export function report(rows){
  const sum=f=>rows.reduce((n,t)=>n+Number(f(t)),0)
  const by=fn=>({wins:sum(t=>fn(t).win),commands:sum(t=>fn(t).actions)})
  const search=Object.fromEntries(['fixed','opposite','learnedRetry','combined'].map(k=>[k,{
    ...by(t=>t.search[k]),attempts:sum(t=>t.search[k].used.length)}]))
  return {seats:rows.length,maps:new Set(rows.map(t=>t.terrain)).size,
    games:sum(t=>t.order.length),staged:by(t=>t.results.staged),pressure:by(t=>t.results.pressure),
    flank:by(t=>t.results.flank??t.results.pressure),policy:by(t=>t.results[t.pick.primary]),
    changedPolicy:sum(t=>t.pick.primary!=='staged'),search,solved:sum(t=>Object.keys(t.wins).length>0)}
}
export async function run(through,threads,verify=false){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  assert.ok(Number.isInteger(through)&&through>=33&&through<16384)
  const initial=warm(),prior=manifest(),used=new Set(get(join(base,'detach-eval'),'excluded'))
  for(const t of prior.data.maps)used.add(t.terrain)
  let memory=initial.model,parentHash=digest(initial)
  for(let index=33;index<=through;index++){
    const env=setup('search',index),boards=[]
    for(const tasks of Map.groupBy(env.input.tasks,t=>t.i).values()){
      const {config,terrain}=env.input.load(tasks[0]).row
      assert.ok(!used.has(terrain),'Repeated map')
      used.add(terrain)
      if(config.victory!=='leaders')continue
      const cap=config.townLimits?.actions??0
      boards.push(tasks.map(t=>({...t,terrain,cap,index})))
    }
    assert.equal(boards.length,18)
    const plan={revision,parentHash,excluded:prior.key,board:env.key,intent:frozen().seal.key,index,boards,
      method:'All seats. Freeze before each group of six maps. Learn after all counterfactual routes have ended.'}
    const key=digest(plan),dir=join(base,'detach/cycle',key)
    const release=verify?()=>{}:lock(dir)
    try{
      console.log(JSON.stringify({key,index}))
      write(dir,'plan',plan,verify)
      write(dir,'initial',memory,verify)
      const rows=[]
      for(let j=0;j<boards.length;j+=6){
        const jobs=boards.slice(j,j+6).flat().map(t=>({...t,pick:decision(memory,t.players,t.cap)}))
        const sub=join(dir,String(j/6+1))
        write(sub,'decisions',jobs,verify)
        const block=await batch(url,tag,jobs.map(t=>({t,key,dir,verify})),null,threads)
        assert.equal(block.length,jobs.length)
        for(const group of Map.groupBy(block,t=>t.terrain).values()){
          assert.equal(group.length,group[0].players)
          memory=update(memory,group)
        }
        rows.push(...block)
        write(sub,'rows',block,verify)
        write(sub,'model',memory,verify)
        write(sub,'summary',report(block),verify)
      }
      const stats={key,hash:digest(rows),model:digest(memory),...report(rows),
        byPlayers:[2,3,4].map(players=>({players,...report(rows.filter(t=>t.players===players))}))}
      write(dir,'rows',rows,verify)
      write(dir,'model',memory,verify)
      write(dir,'summary',stats,verify)
      parentHash=digest(stats)
      console.log(JSON.stringify({...stats,byPlayers:undefined}))
    }finally{release()}
  }
}
if(isMainThread&&import.meta.main)await run(Number(process.argv[2]??33),Number(process.env.DETACH_WORKERS||3),process.argv.includes('--verify'))
