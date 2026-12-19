import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {isMainThread,workerData} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version,packed,compress,environment} from './mistvale-evolution-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {input,parent} from './mistvale-evolution-council-games.mjs'
import {match} from './mistvale-evolution-rendezvous-play.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {evidence} from './mistvale-evolution-sentry-atlas.mjs'
import {get,baseline,design} from './mistvale-evolution-pivot-source.mjs'
import {home} from './mistvale-evolution-concert-games.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {late} from './mistvale-evolution-concert-ward.mjs'
import {book} from './mistvale-evolution-concert-watch.mjs'
import {validate} from './mistvale-evolution-concert-repeat.mjs'
import {add} from './mistvale-evolution-crossfire-index.mjs'
import {totals} from './mistvale-evolution-pivot-elite.mjs'

const revision=version([import.meta.url,...['concert-ward','concert-watch','concert-post','concert-repeat',
  'crossfire-index','pivot-elite'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const url=new URL(import.meta.url),tag='late/'+revision
if(!isMainThread&&workerData===tag){
  const M=runtime(),fetch=input(),intent=frozen().model.x
  installKnownForts(M)
  await batch(url,tag,null,({t,key,dir,start,prior,oldLink,verify})=>{
    const src=fetch(t),old=baseline(t,src).data
    const {i,seat,players,index,terrain}=t
    const file=join(dir,'late',i+'-'+seat+'.json.gz')
    const archived=packed(join(home,'watch',prior,'watch',i+'-'+seat+'.json.gz'))
    assert.equal(archived.link,oldLink)
    assert.equal(digest([archived.request,archived.game]),oldLink)
    const original=archived.game.data
    const request=digest([key,t,src.proof,src.env.config.policy,oldLink,start])
    function play(){
      const log=[],repairs=[]
      const data=match(M,src.proof,ctx=>{
        const team=parent(ctx,src.env.config.policy)
        return checked(M,team,late(M,team,intent,{start},e=>log.push(e)),r=>repairs.push(r))
      })
      return {log,repairs,data}
    }
    const turn=start[src.proof.row.config.townLimits?.actions??0]
    if(!existsSync(file)){
      assert.ok(!verify)
      const game=play()
      validate(t,old,turn,game)
      compress(file,{request,game,link:digest([request,game])})
    }
    const {request:q,link,game}=packed(file)
    assert.equal(q,request)
    assert.equal(link,digest([request,game]))
    const result=validate(t,old,turn,game),before=terminal(original,seat)
    if(verify&&result.win!==before.win)assert.deepEqual(play(),game)
    let shifted=null
    if(result.hash!==before.hash){
      const j=original.trace.findIndex((e,k)=>digest(e)!==digest(game.data.trace[k]))
      const ev=original.events.find(e=>e.offset===j),now=game.data.events.find(e=>e.offset===j)
      assert.equal(ev.reason,'ward')
      assert.equal(now.reason,'screen')
      assert.deepEqual(original.trace.slice(0,j),game.data.trace.slice(0,j))
      const commands=game.data.events.filter(e=>e.round===ev.round&&e.offset>=j)
      const where=commands.findIndex(e=>e.reason==='ward')
      assert.ok(where>0)
      assert.deepEqual(commands[where].action,ev.action)
      const count=commands.slice(0,where).filter(e=>e.action.kind==='recruit').length
      shifted={offset:j,round:ev.round,count}
    }
    const wins=result.win&&shifted?[evidence(t,src.proof,'concert-late',file,link,game.data,result)]:[]
    return {i,seat,players,index,terrain,results:{base:t.source,watch:before,late:result},
      trials:{late:{link,repairs:game.repairs.length,log:game.log}},shifted,wins}
  })
}
export async function run(catalog,verify=false){
  assert.match(catalog,/^[0-9a-f]{64}$/)
  const previous=join(home,'catalog',catalog),rows=get(previous,'rows')
  assert.equal(digest(get(previous,'plan')),catalog)
  assert.equal(digest(rows),get(previous,'summary').hash)
  const tasks=[]
  for(let n=34;n<=42;n++){
    const db=book(n)
    for(const [j,r] of db.rows.entries()){
      if(!r.trials.watch?.log.some(e=>e.reason==='ward'))continue
      const t=db.tasks[j]
      assert.deepEqual([t.i,t.seat],[r.i,r.seat])
      tasks.push({t,start:db.plan.model.start,prior:db.key,oldLink:r.trials.watch.link})
    }
  }
  const plan={revision,catalog,engine:environment(),tasks},key=digest(plan),dir=join(home,'late',key)
  const release=verify?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,verify)
    const results=await batch(url,tag,tasks.map(t=>({...t,key,dir,verify})),null,3)
    const {merged,added}=add(rows,results)
    const changed=results.filter(t=>t.shifted)
    const flips=win=>changed.filter(t=>t.results.watch.win!==win&&t.results.late.win===win).map(t=>[t.i,t.seat])
    const summary={key,hash:digest(merged),cases:digest(results),tried:results.length,
      changed:changed.length,recruits:changed.reduce((n,t)=>n+t.shifted.count,0),gained:flips(true),dropped:flips(false),
      repairs:results.reduce((n,t)=>n+t.trials.late.repairs,0),added,...totals(merged)}
    for(const [name,data] of Object.entries({cases:results,rows:merged,summary}))write(dir,name,data,verify)
    console.log(JSON.stringify(summary))
  }finally{release()}
}
if(isMainThread&&import.meta.main)await run(process.argv[2],process.argv.includes('--verify'))
