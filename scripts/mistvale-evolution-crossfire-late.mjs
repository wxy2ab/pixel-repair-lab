// Wait through earlier shots until a bodyguard really improves the
// worst legal reply. Arm 'pass' hands off at the same late opportunity.
import assert from 'node:assert/strict'
import {existsSync,readdirSync} from 'node:fs'
import {join} from 'node:path'
import {isMainThread,workerData} from 'node:worker_threads'
import {batch} from './mistvale-parallel.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {input,parent} from './mistvale-evolution-council-games.mjs'
import {match} from './mistvale-evolution-rendezvous-play.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {evidence} from './mistvale-evolution-sentry-atlas.mjs'
import {get,baseline} from './mistvale-evolution-pivot-source.mjs'
import {home,book as source} from './mistvale-evolution-crossfire-source.mjs'
import {status} from './mistvale-evolution-crossfire-guard.mjs'
import {validate} from './mistvale-evolution-crossfire-games.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {reserve,accepts} from './mistvale-evolution-pressure-hold.mjs'
import {finish} from './mistvale-evolution-detach-policy.mjs'
import {staged} from './mistvale-evolution-maneuver-stage.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'

const url=new URL(import.meta.url)
const revision=version([url.href,...['crossfire-guard','crossfire-games','crossfire-policy','crossfire-source',
  'rendezvous-play','campaign-stats','sentry-atlas','beacon-orders','maneuver-intent-fit'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='crossfire-late/'+revision
function proposal(r,id,{attack,cover}){
  return {round:r,id,attack,cover}
}
export function later(M,ctx,intent,arm,log){
  const P=masked(M),start=finish(M,ctx,staged(P,ctx,intent,'both'),()=>{})
  let used=false
  return v=>{
    let driver=start(v),prior=null,hold
    if(used||v.round>35)return driver
    return {next(live=v){
      if(!used&&prior?.kind==='attack'){
        const result=status(P,live,prior.id)
        if(result?.cover){
          const p=proposal(live.round,prior.id,result),sent=[]
          log.push({arm,proposal:p,sent})
          used=true
          driver=null
          if(arm==='cover'){
            hold={id:p.cover.id,round:p.round}
            sent.push(p.cover.move)
            ctx.notify({action:p.cover.move,stage:'late-cover',round:p.round})
            return p.cover.move
          }
        }
      }
      const view=hold?reserve(live,hold):live
      driver??=ctx.fallback(view)
      prior=driver.next(view)
      if(hold&&!accepts(P,live,prior,hold.id)){
        hold=null
        driver=ctx.fallback(live)
        prior=driver.next(live)
      }
      return prior
    }}
  }
}
export function setup(n){
  const src=source(n),folder=join(home,'guard')
  const folders=readdirSync(folder).map(k=>join(folder,k)).filter(d=>existsSync(join(d,'summary.json'))&&get(d,'plan').source===src.key)
  assert.equal(folders.length,1)
  const d=folders[0],meta=get(d,'summary'),guard=get(d,'rows')
  assert.equal(meta.key,digest(get(d,'plan')))
  assert.equal(meta.hash,digest(guard))
  assert.equal(guard.length,src.rows.length)
  const plan={revision,n,source:src.key,guard:digest(meta),intent:frozen().seal.key}
  const key=digest(plan),dir=join(home,'late',key)
  return {key,dir,plan,guard,src}
}
if(!isMainThread&&workerData===tag){
  const M=runtime(),fetch=input(),intent=frozen().model.x
  installKnownForts(M)
  await batch(url,tag,null,({t,e,dir,key,arm,verify})=>{
    const src=fetch(t),old=baseline(t,src).data
    const point={offset:e.offset,hash:digest(old.trace.slice(0,e.offset)),proposal:proposal(e.r,e.id,e)}
    const play=()=>{
      const log=[],repairs=[]
      const data=match(M,src.proof,ctx=>{
        const team=parent(ctx,src.env.config.policy)
        return checked(M,team,later(M,team,intent,arm,log),r=>repairs.push(r))
      })
      return {log,repairs,data}
    }
    const file=join(dir,arm,t.i+'-'+t.seat+'.json.gz')
    const request=digest([key,t,point,src.proof,src.env.config.policy,arm])
    if(!existsSync(file)){
      assert.ok(!verify)
      const game=play()
      validate({...t,point},old,arm,game)
      compress(file,{request,game,link:digest([request,game])})
    }
    const {game,link,request:q}=packed(file)
    assert.equal(request,q)
    assert.equal(link,digest([request,game]))
    const result=validate({...t,point},old,arm,game)
    if(verify&&(t.source.win!==result.win||game.repairs.length))assert.deepEqual(play(),game)
    const win=result.win&&result.hash!==t.source.hash?
      evidence(t,src.proof,'late-'+arm,file,link,game.data,result):null
    return {arm,link,result,win,repairs:game.repairs.length,point}
  })
}
export function book(n){
  const db=setup(n),rows=get(db.dir,'rows'),summary=get(db.dir,'summary')
  assert.deepEqual(db.plan,get(db.dir,'plan'))
  assert.equal(summary.key,db.key)
  assert.equal(summary.hash,digest(rows))
  return {...db,rows,summary}
}
export async function run(n,verify,workers){
  const {key,dir,plan,guard,src}=setup(n)
  const release=verify?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,verify)
    const jobs=src.rows.flatMap((t,j)=>{
      assert.deepEqual([guard[j].i,guard[j].seat],[t.i,t.seat])
      const e=guard[j].samples.find(p=>p.cover)
      return e?['cover','pass'].map(arm=>({t,e,dir,key,arm,verify})):[]
    })
    console.log(JSON.stringify({key,n,count:jobs.length}))
    const cases=jobs.length?await batch(url,tag,jobs,null,workers):[]
    let index=0
    const rows=src.rows.map((t,j)=>{
      const results={base:t.source,cover:t.source,pass:t.source},trials={},wins=[]
      let point=null
      if(guard[j].samples.some(p=>p.cover))for(const k of ['cover','pass']){
        const c=cases[index++]
        assert.equal(c.arm,k)
        if(point)assert.deepEqual(point,c.point)
        point=c.point
        results[k]=c.result
        trials[k]={link:c.link,repairs:c.repairs}
        if(c.win)wins.push(c.win)
      }
      return {i:t.i,seat:t.seat,players:t.players,terrain:t.terrain,index:n,point,results,trials,wins}
    })
    assert.equal(index,cases.length)
    const summary={key,n,hash:digest(rows),played:index,repairs:cases.reduce((v,t)=>v+t.repairs,0),
      play:report(rows,['base','pass','cover'])}
    write(dir,'rows',rows,verify)
    write(dir,'summary',summary,verify)
    console.log(JSON.stringify(summary.play.all))
  }finally{release()}
}
if(isMainThread&&import.meta.main)for(const n of process.argv[2].split(',').map(Number))
  await run(n,process.argv.includes('--verify'),Number(process.env.LATE_WORKERS||2))
