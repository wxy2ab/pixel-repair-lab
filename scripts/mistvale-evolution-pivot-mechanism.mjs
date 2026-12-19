// Conditional ablation only on the four recovered seats. Do not add
// these post-selected trials to the training/evaluation denominator.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {isMainThread,workerData} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {root,version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {input,parent} from './mistvale-evolution-council-games.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {match} from './mistvale-evolution-rendezvous-play.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {scan} from './mistvale-evolution-fork-source.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {finish} from './mistvale-evolution-detach-policy.mjs'
import {rotate} from './mistvale-evolution-detach-rotate.mjs'
import {tracker,withWatch} from './mistvale-evolution-pivot-window.mjs'
import {filter} from './mistvale-evolution-pivot-ablate.mjs'
import {follow} from './mistvale-evolution-pivot-policy.mjs'
import {home,get} from './mistvale-evolution-pivot-source.mjs'
const anchor='67e9ce24e45f0498e60b9470283f74b519150a0a4cd560caa7a3e23645e54ff2'
const revision=version([import.meta.url,...['pivot-recovery','pivot-atlas','pivot-ablate','pivot-policy','pivot-window',
  'detach-rotate','detach-policy','rendezvous-play','beacon-orders'].map(n=>'mistvale-evolution-'+n+'.mjs')])
const tag='pivot-mechanism/'+revision,url=new URL(import.meta.url)
function simulate(M,src,intent,axis,kind,mode){
  const silent=()=>undefined
  const engine=mode==='noWind'?Object.create(M,{usable:{value:silent},
    v11Orders:{value:{...M.v11Orders,craft:silent}}}):filter(M,['draft','treat'].includes(mode)?mode:'both')
  let state
  const data=match(M,src.proof,ctx=>{
    const team=parent(ctx,src.env.config.policy),observer=tracker(M,intent)
    const original=rotate(M,team,intent,axis,[],true)
    const start=finish(M,team,v=>{
      const duration=mode==='one'?1:mode==='two'?2:4
      if(!state||v.round>=state.round+duration)return original(v)
      if(mode==='handoff')return team.fallback(v)
      return follow(engine,team,v,state,kind)
    },()=>{})
    return checked(M,team,v=>{
      state??=observer.inspect(v)
      const driver=start(v)
      return state?driver:withWatch(observer.watch,driver,v)
    })
  })
  return {state,data}
}
if(!isMainThread&&workerData===tag){
  const M=runtime(),fetch=input(),intent=frozen().model.x
  installKnownForts(M)
  await batch(url,tag,null,({t,w,kind,axis,mode,key,dir,verify})=>{
    const src=fetch(t),old=packed(join(root,w.witnessed.path))
    assert.equal(w.witnessed.link,digest([old.request,old.game]))
    const name=w.id.replace('/','-')+'-'+mode+'.json.gz',file=join(dir,name)
    const request=digest([key,w,src.proof,src.env.config.policy,mode])
    if(!existsSync(file)){
      assert.ok(!verify)
      const game=simulate(M,src,intent,axis,kind,mode)
      compress(file,{request,game,link:digest([request,game])})
    }
    const {request:q,game,link}=packed(file),data=game.data,base=old.game.data
    assert.equal(q,request)
    assert.equal(link,digest([request,game]))
    assert.equal(data.terrain,t.terrain)
    assert.equal(data.combat,base.combat)
    assert.deepEqual(game.state,old.game.log.decision.state)
    const duration=mode==='one'?1:mode==='two'?2:0
    const stop=duration?base.trace.findIndex(([k,r])=>k===t.seat&&r>=w.round+duration):w.prefix
    assert.deepEqual(data.trace.slice(0,stop<0?undefined:stop),base.trace.slice(0,stop<0?undefined:stop))
    const score=terminal(data,t.seat)
    scan({proof:src.proof,base:{...data,win:score.win}},undefined,[])
    if(mode==='both')assert.deepEqual(score,w.score)
    return {id:w.id,kind,mode,link,score,same:score.hash===w.score.hash}
  })
}
export async function run(verify=false){
  const dir0=join(home,'atlas',anchor),prior=get(dir0,'summary'),seats=get(dir0,'rows')
  assert.equal(digest(get(dir0,'plan')),anchor)
  assert.equal(digest(seats),prior.hash)
  const tests=prior.witnesses.flatMap(w=>{
    const t=seats.find(t=>t.i+'/'+t.seat===w.id)
    const [,axis,kind]=w.arm.split('-')
    return ['both','handoff','one','two',...(kind==='drive'?['noWind']:['treat','draft'])].map(mode=>({t,w,kind,axis,mode}))
  })
  const plan={revision,anchor,source:digest(prior),tests:tests.map(({w,mode})=>[w.id,mode])}
  const key=digest(plan),dir=join(home,'mechanism',key)
  write(dir,'plan',plan,verify)
  const rows=await batch(url,tag,tests.map(t=>({...t,key,dir,verify})),null,3)
  const scores=Object.fromEntries([...Map.groupBy(rows,t=>t.id)].map(([id,group])=>[id,
    Object.fromEntries(group.map(t=>[t.mode,t.same?'same':t.score.win?'win':'lost']))]))
  const result={key,hash:digest(rows),scores}
  write(dir,'rows',rows,verify)
  write(dir,'summary',result,verify)
  console.log(JSON.stringify(result))
}
if(import.meta.main&&isMainThread)await run(process.argv.includes('--verify'))
