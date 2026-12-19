// Same four-turn handoff in all factorial cells. Hide the optional
// proposal generator only inside follow(), never from a real game, the
// base controller, volley planner, opponents or order validator.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {workerData,isMainThread} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {batch} from './mistvale-parallel.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {input,parent} from './mistvale-evolution-council-games.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {evidence} from './mistvale-evolution-sentry-atlas.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {match} from './mistvale-evolution-rendezvous-play.mjs'
import {staged} from './mistvale-evolution-maneuver-stage.mjs'
import {finish} from './mistvale-evolution-detach-policy.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {tracker,withWatch} from './mistvale-evolution-pivot-window.mjs'
import {follow} from './mistvale-evolution-pivot-policy.mjs'
import {home,baseline} from './mistvale-evolution-pivot-source.mjs'
import {book,revision as games} from './mistvale-evolution-pivot-games.mjs'
const revision=version([import.meta.url,'mistvale-evolution-pivot-games.mjs','mistvale-evolution-pivot-policy.mjs'])
const tag='pivot-ablate/'+revision,url=new URL(import.meta.url)
export function filter(M,arm){
  if(!['empty','treat','draft','both'].includes(arm))throw Error('Unknown intervention')
  const change={}
  if(arm==='draft'||arm==='empty')change.abilities={value:()=>[]}
  if(arm==='treat'||arm==='empty')change.recruitCells={value:()=>[]}
  return Object.create(M,change)
}
function simulate(M,src,intent,arm){
  const stage=filter(M,arm),repairs=[]
  let point
  const data=match(M,src.proof,ctx=>{
    const team=parent(ctx,src.env.config.policy),observer=tracker(M,intent)
    const main=staged(masked(M),team,intent,'both')
    const start=finish(M,team,v=>point&&v.round<point.round+4?
      follow(stage,team,v,point,'reinforce'):main(v),()=>{})
    return checked(M,team,v=>{
      point??=observer.inspect(v)
      const driver=start(v)
      return point?driver:withWatch(observer.watch,driver,v)
    },t=>repairs.push(t))
  })
  return {data,point,repairs}
}
const spell=e=>e.stage==='pivot-reinforce'&&e.action.kind==='skill'
const purchase=e=>e.stage==='pivot-reinforce'&&e.action.kind!=='skill'
if(!isMainThread&&workerData===tag){
  const M=runtime(),fetch=input(),intent=frozen().model.x
  installKnownForts(M)
  await batch(url,tag,null,({dir,key,parentDir,arm,t,row,verify})=>{
    const src=fetch(t),prior=baseline(t,src).data
    const name=t.i+'-'+t.seat+'.json.gz'
    const {request:q,game:parent,link:id}=packed(join(parentDir,'reinforce',name))
    assert.equal(id,row.link)
    assert.equal(id,digest([q,parent]))
    const changes=parent.data.events.filter(e=>(arm!=='treat'&&spell(e))||(arm!=='draft'&&purchase(e)))
    if(!changes.length)return {arm,link:id,reuse:true,score:row.score}
    const request=digest([key,arm,src.proof,src.env.config.policy,id]),file=join(dir,arm,name)
    if(!existsSync(file)){
      assert.ok(!verify)
      const game=simulate(M,src,intent,arm)
      compress(file,{request,game,link:digest([request,game])})
    }
    const {request:stamp,game,link}=packed(file)
    assert.equal(stamp,request)
    assert.equal(link,digest([request,game]))
    assert.deepEqual(game.point,t.point.state)
    assert.equal(prior.combat,game.data.combat)
    assert.equal(t.terrain,game.data.terrain)
    const offset=changes[0].offset
    assert.ok(offset>=t.point.offset)
    assert.deepEqual(game.data.trace.slice(0,offset),parent.data.trace.slice(0,offset))
    const score=terminal(game.data,t.seat)
    if(score.win)evidence(t,src.proof,'ablate-'+arm,file,link,game.data,score)
    if(verify&&score.win!==row.score.win)assert.deepEqual(simulate(M,src,intent,arm),game)
    return {arm,link,offset,reuse:false,score}
  })
}
export async function run(index,threads,verify){
  const db=book(index,'staged','reinforce'),arms=['draft','treat','empty']
  const plan={index,revision,games,source:digest(db.summary),arms}
  const key=digest(plan),dir=join(home,'ablate',key),release=verify?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,verify)
    const jobs=db.tasks.flatMap((t,j)=>arms.map(arm=>({t,arm,dir,key,parentDir:db.dir,row:db.rows[j],verify})))
    const raw=await batch(url,tag,jobs,null,threads)
    const rows=db.tasks.map(({i,seat,point,source},j)=>{
      const both=db.rows[j],parts=raw.slice(j*3,j*3+3)
      assert.deepEqual(parts.map(t=>t.arm),arms)
      return {i,seat,point,source,both,...Object.fromEntries(parts.map(t=>[t.arm,t]))}
    })
    const summary={key,hash:digest(rows),index,n:rows.length,played:raw.filter(t=>!t.reuse).length,
      original:rows.filter(t=>t.source.win).length}
    for(const arm of [...arms,'both']){
      const count=f=>rows.filter(t=>f(t[arm].score,t.both.score)).length
      summary[arm]={wins:count(t=>t.win),changed:count((a,b)=>a.hash!==b.hash),
        gainedOverBoth:count((a,b)=>a.win&&!b.win),lostAgainstBoth:count((a,b)=>!a.win&&b.win)}
    }
    write(dir,'rows',rows,verify)
    write(dir,'summary',summary,verify)
    console.log(JSON.stringify(summary))
  }finally{release()}
}
if(isMainThread&&import.meta.main)for(const index of process.argv[2].split(',').map(Number))
  await run(index,Number(process.env.PIVOT_WORKERS||2),process.argv.includes('--verify'))
