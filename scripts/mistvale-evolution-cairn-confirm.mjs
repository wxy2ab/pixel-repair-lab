// The first development panel suggested an anchor effect. Test that
// specific option on every seat of the second (fully public) panel.
// Reuse its original immutable control game, never the candidate moves.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {isMainThread,workerData} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {version,environment,compress} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {native,check,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {pinned,home,get,parent,path,verified} from './mistvale-evolution-cairn-arena.mjs'
import {model} from './mistvale-evolution-cairn-fit.mjs'
import {sealed} from './mistvale-evolution-cairn-maps.mjs'
import {recipes} from './mistvale-evolution-cairn-blend.mjs'
import {fight,observer} from './mistvale-evolution-cairn-public.mjs'

const url=new URL(import.meta.url),revision=version([...sources('mistvale-evolution-cairn-confirm.mjs')])
const tag='confirm/'+revision
const origin='5c51651bea50db16aec24e6880a7530630acefbc18d9ddd12f361d0dee69ec8a'
const src=join(home,'public',origin)
const arm='keep'
function setup(){
  const dataset=sealed(),risk=model(63)
  const maps=dataset.maps.filter(t=>t.index>=14813&&t.config.victory==='leaders'&&!t.config.townLimits?.actions)
  const baseline=get(src,'plan')
  assert.equal(digest(baseline),origin)
  assert.deepEqual([baseline.maps,baseline.model,baseline.weights,baseline.engine,baseline.bank],
    [maps,digest(risk.m),pinned,environment(),dataset.key])
  assert.equal(maps.length,72)
  const plan={revision,origin,split:'dev',maps,arm,recipe:recipes.keep,primary:'keepVsBase',risk:risk.key,
    selectedBy:'46b4394875d55bb9b330a887e7a9f6d95760e2d10f25bd9847b2a859ed693db5'}
  const key=digest(plan),dir=join(home,'confirm',key)
  return {plan,key,dir,m:risk.m}
}
if(!isMainThread&&workerData===tag){
  const M=native(),weights=parent(),{plan,key,dir,m}=setup()
  installKnownForts(M)
  const mask=observer(M)
  batch(url,tag,null,({i,seat,verify,rerun})=>{
    const map=plan.maps.find(t=>t.i===i),file=path(dir,map,seat,arm)
    const play=()=>fight(M,mask,weights,m,map,seat,recipes.keep)
    if(!existsSync(file)){
      assert.ok(!verify)
      const request=digest([key,i,map.terrain,seat,arm]),one=play(),receipt=check(M,map,one,seat)
      compress(file,{request,one,receipt,link:digest([request,one,receipt])})
    }
    const {one,link,receipt}=verified(dir,key,map,seat,arm)
    assert.deepEqual(check(M,map,one,seat),receipt)
    if(rerun)assert.equal(digest(one),digest(play()))
    const b=verified(src,origin,map,null,'base')
    assert.deepEqual(check(M,map,b.one,null),b.receipt)
    assert.equal(b.one.data.combat,one.data.combat)
    const {index,players,config}=map
    return {i,index,seat,players,fog:config.fog,richness:config.richness,links:{base:b.link,keep:link},
      results:{base:terminal(b.one.data,seat),keep:terminal(one.data,seat)}}
  })
}
export async function confirm(verify=false,rerun=false){
  const {plan,key,dir}=setup()
  const closed=verify||rerun||existsSync(join(dir,'summary.json')),release=closed?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,closed)
    const jobs=plan.maps.flatMap(({i,seats})=>seats.map(seat=>({i,seat,verify:closed,rerun})))
    assert.equal(jobs.length,216)
    console.log(JSON.stringify({key,n:jobs.length}))
    const rows=await batch(url,tag,jobs,null,Number(process.env.CAIRN_THREADS||4))
    const summary={key,hash:digest(rows),...report(rows,['base','keep'])}
    for(const [k,v] of Object.entries({rows,summary}))write(dir,k,v,closed)
    console.log(JSON.stringify({key,all:summary.all,group:Object.values(summary.byPlayers).map(t=>t.pairs.keepVsBase.net)}))
    return {dir,key,rows,summary}
  }finally{release()}
}
if(isMainThread&&import.meta.main)await confirm(process.argv.includes('--verify'),process.argv.includes('--rerun'))
