// Transfer the split-force hypothesis to all outstanding multiplayer
// leader games. Only visible or public home goals are used. Restore the
// original driver for the garrison. Match the pressure prefix exactly.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {isMainThread,workerData} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {home,get} from './mistvale-evolution-pivot-source.mjs'
import {input,parent} from './mistvale-evolution-council-games.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {evidence} from './mistvale-evolution-sentry-atlas.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {match} from './mistvale-evolution-rendezvous-play.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {sighting} from './mistvale-evolution-rendezvous-sight.mjs'
import {plan} from './mistvale-evolution-circuit-detachment.mjs'
import {approach} from './mistvale-evolution-outrider-wing.mjs'
import {rotate} from './mistvale-evolution-detach-rotate.mjs'
import {finish} from './mistvale-evolution-detach-policy.mjs'
const revision=version([import.meta.url,...['detach-rotate','detach-policy','detach-lanes','circuit-detachment',
  'outrider-wing','march-field','rendezvous-sight','rendezvous-play','pivot-source','sentry-atlas'].map(n=>'mistvale-evolution-'+n+'.mjs')])
const url=new URL(import.meta.url),tag='pivot-division/'+revision
const path='detach/search/67c792bc8f35d0d512b1f8b1a7fd8f171cf0e24b0f452a8d1d9791c6fd2357c6'
export const ledger='detach/index/deb77b7d186506871a3701f9ce830ef34a15bed17eb071593ce0083d4a5dc253'
const initial=join(home,'..',path)
export function book(folder){
  const dir=join(home,'..',folder),summary=get(dir,'summary'),rows=get(dir,'rows')
  assert.equal(digest(get(dir,'plan')),summary.key)
  assert.equal(digest(rows),summary.hash)
  return {summary,rows}
}
export function focus(M,c){
  const priority=t=>50*M.distance(c.chief,t.goal)+t.units.reduce((n,u)=>n+u.hp,0)
  const active=c.ranked.filter(t=>t.goal)
  if(active.length>=2)return active.sort((a,b)=>priority(b)-priority(a))[0]
}
export function division(M,ctx,base,ratio,log){
  let chosen,crew=new Set()
  return live=>{
    const round=live.round
    if(round<7||round>=22)return base(live)
    const s=M.v4Visible(live),c=M.v7Context(s)
    chosen??=focus(M,c)?.side
    const target=c.ranked.find(t=>t.side===chosen&&t.goal)
    if(!target)return base(live)
    const queue=plan(M,s,sighting(M,live),target.goal,crew,ratio)
    crew=new Set(queue.map(t=>t.u.id))
    let driver
    return {next(v=live){
      while(!driver&&queue.length){
        const {u,eta}=queue.shift(),now=M.v7Context(M.v4Visible(v))
        const t=now.ranked.find(t=>t.side===chosen&&t.goal)
        const fighter=now.line.find(t=>t.id===u.id&&!t.acted&&!t.guard&&t.mp>0)
        if(!t||!fighter)continue
        // Keep the helpers' true move budgets. The ordinary volley and
        // formation planners own all attacks, including those after a move.
        const action=approach(M,v,now,fighter,t.goal,0,0)
        if(action){
          const e={stage:'pivot-division',side:chosen,round,action,eta,visible:!!t.lord}
          ctx.notify(e)
          log.push(e)
          return action
        }
      }
      driver??=base(v)
      return driver.next(v)
    }}
  }
}
function trial(M,src,intent,ratio){
  const log=[],repairs=[],salvo=[]
  const data=match(M,src.proof,ctx=>{
    const team=parent(ctx,src.env.config.policy)
    const start=rotate(M,team,intent,'pressure',[],true)
    const main=division(M,team,start,ratio,log)
    return checked(M,team,finish(M,team,main,t=>salvo.push(t)),t=>repairs.push(t))
  })
  return {data,log,repairs,salvo}
}
export function design(ratio){
  assert.ok(ratio>0&&ratio<=1)
  const parent=book(ledger),prior=book(path)
  const table=new Map(prior.rows.map(t=>[t.id,t.link]))
  const tasks=parent.rows.filter(t=>!t.score.win&&t.players>=3&&table.has(t.i+'/'+t.seat))
    .map(({i,seat,players,index,terrain})=>({i,seat,players,index,terrain,link:table.get(i+'/'+seat)}))
  assert.equal(tasks.length,46)
  const plan={revision,ratio,prior:digest(prior.summary),parent:digest(parent.summary),tasks}
  const key=digest(plan),dir=join(home,'division',key)
  return {key,dir,plan,tasks}
}
if(!isMainThread&&workerData===tag){
  const M=runtime(),fetch=input(),intent=frozen().model.x
  installKnownForts(M)
  await batch(url,tag,null,({t,dir,key,ratio,verify})=>{
    const src=fetch(t),{proof,env}=src,name=t.i+'-'+t.seat+'.json.gz'
    const before=packed(join(initial,'pressure',name))
    assert.equal(before.request,digest([get(initial,'summary').key,'pressure','rotate-fire',proof,env.config.policy]))
    assert.equal(before.link,t.link)
    assert.equal(before.link,digest([before.request,before.game]))
    const request=digest([key,t,proof,env.config.policy]),file=join(dir,name)
    if(!existsSync(file)){
      assert.ok(!verify)
      const game=trial(M,src,intent,ratio)
      compress(file,{request,game,link:digest([request,game])})
    }
    const {game,link,request:q}=packed(file),{data,log}=game,base=before.game.data
    assert.equal(q,request)
    assert.equal(link,digest([q,game]))
    assert.equal(data.terrain,t.terrain)
    assert.equal(data.combat,base.combat)
    const first=data.events.find(e=>e.stage==='pivot-division')?.offset??data.trace.length
    assert.deepEqual(data.trace.slice(0,first),base.trace.slice(0,first))
    if(!log.length)assert.equal(data.hash,base.hash)
    const score=terminal(data,t.seat)
    let win=null
    if(score.win){
      assert.deepEqual(trial(M,src,intent,ratio),game)
      win=evidence(t,proof,'division-'+ratio,file,link,data,score)
    }
    return {id:t.i+'/'+t.seat,link,first,score,win,shifted:score.hash!==base.hash,orders:log.length}
  })
}
export async function run(ratio,verify,threads){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const {key,dir,plan,tasks}=design(ratio)
  const release=verify?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,verify)
    console.log(JSON.stringify({key,n:tasks.length}))
    const rows=await batch(url,tag,tasks.map(t=>({t,dir,key,ratio,verify})),null,threads)
    const summary={key,hash:digest(rows),n:rows.length,trigger:rows.filter(t=>t.orders).length,
      shifted:rows.filter(t=>t.shifted).length,saved:rows.filter(t=>t.win).map(t=>t.id)}
    write(dir,'rows',rows,verify)
    write(dir,'summary',summary,verify)
    console.log(JSON.stringify(summary))
  }finally{release()}
}
if(isMainThread&&import.meta.main)await run(Number(process.argv[2]??.5),process.argv.includes('--verify'),Number(process.env.PIVOT_WORKERS||2))
