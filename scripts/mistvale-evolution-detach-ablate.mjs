// Keep the opening, recruitment, trigger and role reassignment identical.
// Re-run without joint fire only where the joint controller issued an order.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {workerData,isMainThread} from 'node:worker_threads'
import {batch} from './mistvale-parallel.mjs'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version,root,packed,compress} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {match} from './mistvale-evolution-rendezvous-play.mjs'
import {input,parent} from './mistvale-evolution-council-games.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {evidence} from './mistvale-evolution-sentry-atlas.mjs'
import {source} from './mistvale-evolution-detach-sweep.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {rotate} from './mistvale-evolution-detach-rotate.mjs'
const home=join(root,'training/mistvale/evolution')
const paths={pressure:'detach/search/67c792bc8f35d0d512b1f8b1a7fd8f171cf0e24b0f452a8d1d9791c6fd2357c6',flank:'detach/search/6501f3cb98fbecca41eb8875a52236ebccc3f5f3f58583fbda2598e81a7b6975'}
const revision=version([import.meta.url,...['detach-search','detach-rotate','detach-split','detach-sweep',
  'relief-mask','maneuver-policy','rendezvous-play'].map(t=>'mistvale-evolution-'+t+'.mjs')])
const readAt=(d,k)=>read(join(d,k+'.json'))
const tag='detach-ablate/'+revision
if(!isMainThread&&workerData?.startsWith?.(tag)){
  const M=runtime(),get=input(),intent=frozen().model.x
  installKnownForts(M)
  await batch(new URL(import.meta.url),tag,null,({t,axis,id,link,key,dir,verify})=>{
    const {proof,env}=get(t)
    const name=id.replace('/','-')+'.json.gz',file=join(dir,axis,name)
    const prior=packed(join(home,paths[axis],axis,name))
    assert.equal(prior.link,link)
    assert.equal(digest([prior.request,prior.game]),link)
    const original=prior.game.data
    const first=original.events.find(e=>e.stage.startsWith('salvo-'))
    assert.ok(first)
    const request=digest([key,proof,env.config.policy,link])
    const play=()=>{
      const log=[],repairs=[]
      const data=match(M,proof,ctx=>{
        const team=parent(ctx,env.config.policy)
        return checked(M,team,rotate(M,team,intent,axis,log,true),t=>repairs.push(t))
      })
      return {data,log,repairs}
    }
    if(!existsSync(file)){
      assert.ok(!verify)
      const game=play()
      compress(file,{request,game,link:digest([request,game])})
    }
    const stored=packed(file),{game}=stored
    assert.equal(request,stored.request)
    assert.equal(stored.link,digest([request,game]))
    const {data}=game
    assert.equal(data.combat,original.combat)
    assert.equal(data.terrain,original.terrain)
    assert.deepEqual(data.trace.slice(0,first.offset),original.trace.slice(0,first.offset))
    assert.deepEqual(data.trace[first.offset].slice(0,2),[t.seat,first.round])
    const score=terminal(data,t.seat)
    if(score.win||verify&&first.round<=2)assert.deepEqual(play(),game)
    const win=score.win?evidence(t,proof,'detach-'+axis+'-plain',file,stored.link,data,score):null
    return {id,axis,offset:first.offset,round:first.round,score,win,link:stored.link}
  })
}
export async function run(verify=false){
  const {rows}=source(),src=[],hashes=[]
  for(const d of Object.values(paths)){
    const folder=join(home,d),r=readAt(folder,'rows'),m=readAt(folder,'summary')
    assert.equal(digest(readAt(folder,'plan')),m.key)
    assert.equal(digest(r),m.hash)
    hashes.push(digest(m))
    src.push(...r)
  }
  const plan={revision,hashes,rule:'same policy until first salvo order, then omit finish() throughout'}
  const key=digest(plan),dir=join(home,'detach/ablate',key)
  const release=verify?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,verify)
    const jobs=src.filter(t=>t.fire.length).map(({id,axis,link})=>({id,axis,link,dir,key,verify,
      t:rows.find(a=>a.i+'/'+a.seat===id)}))
    console.log(JSON.stringify({key,n:jobs.length}))
    const attempts=await batch(new URL(import.meta.url),tag,jobs,null,2)
    const byAxis={}
    for(const axis of Object.keys(paths)){
      const all=src.filter(t=>t.axis===axis),before=all.map(t=>attempts.find(r=>r.axis===axis&&r.id===t.id)??t)
      const count=f=>all.filter((t,j)=>f(t,before[j])).length
      byAxis[axis]={n:all.length,active:count(t=>t.fire.length),changed:count((a,b)=>a.score.hash!==b.score.hash),
        plain:count((a,b)=>b.score.win),salvo:count(a=>a.score.win),gained:count((a,b)=>a.score.win&&!b.score.win),
        lost:count((a,b)=>!a.score.win&&b.score.win)}
    }
    const summary={key,hash:digest(attempts),byAxis,plain:attempts.filter(t=>t.score.win).map(t=>t.id)}
    write(dir,'rows',attempts,verify)
    write(dir,'summary',summary,verify)
    console.log(JSON.stringify(summary))
  }finally{release()}
}
if(isMainThread&&import.meta.main)await run(process.argv.includes('--verify'))
