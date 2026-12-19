// Secondary matched experiments. They follow the V13.12 benchmark;
// neither comparison was used to pick the benchmark's original candidate.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {isMainThread,workerData} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {version,compress} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {native,check,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {home,get,parent,path,verified} from './mistvale-evolution-cairn-arena.mjs'
import {observer} from './mistvale-evolution-cairn-public.mjs'
import {recipes} from './mistvale-evolution-cairn-blend.mjs'
import {leagueGame,setup} from './mistvale-evolution-cairn-league.mjs'
const url=new URL(import.meta.url),revision=version([...sources('mistvale-evolution-cairn-compare.mjs')])
const tag='compare/'+revision
const options={keep:recipes.keep,fort:{...recipes.watch,...recipes.keep}}
function load(){
  const src=setup(),s=get(src.dir,'summary'),rows=get(src.dir,'rows')
  assert.equal(src.key,'bbcb9c592f3b53896ba81fef0db94454a15e1ba719dda63f47c6f4f52ad66c8e')
  assert.deepEqual([s.key,s.hash],[src.key,digest(rows)])
  const plan={revision,origin:src.key,input:s.hash,split:'dev',type:'secondary',options}
  const key=digest(plan),dir=join(home,'compare',key)
  return {key,dir,plan,rows,src}
}
if(!isMainThread&&workerData===tag){
  const {src,key,dir,rows}=load(),weights=parent(),M=native()
  installKnownForts(M)
  const mask=observer(M)
  batch(url,tag,null,({j,arm,verify,rerun})=>{
    const {i,seat,links}=rows[j],map=src.plan.maps.find(t=>t.i===i)
    const play=()=>leagueGame(M,mask,weights,src.m,map,seat,options[arm])
    const file=path(dir,map,seat,arm)
    if(!existsSync(file)){
      assert.ok(!verify)
      const request=digest([key,i,map.terrain,seat,arm]),one=play(),receipt=check(M,map,one,seat)
      compress(file,{request,one,receipt,link:digest([request,one,receipt])})
    }
    const {one,link,receipt}=verified(dir,key,map,seat,arm)
    assert.deepEqual(check(M,map,one,seat),receipt)
    assert.deepEqual(one.data.repairs,[])
    if(rerun)assert.equal(digest(one),digest(play()))
    const base=verified(src.dir,src.key,map,null,'base')
    assert.equal(base.link,links.base)
    assert.equal(base.one.data.combat,one.data.combat)
    return {j,arm,link,result:terminal(one.data,seat)}
  })
}
export async function compare(verify=false,rerun=false){
  const {key,dir,plan,rows}=load(),arms=Object.keys(options)
  const closed=verify||rerun||existsSync(join(dir,'summary.json')),release=closed?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,closed)
    const jobs=rows.flatMap((_,j)=>arms.map(arm=>({j,arm,verify:closed,rerun})))
    console.log(JSON.stringify({key,n:jobs.length}))
    const games=await batch(url,tag,jobs,null,Number(process.env.CAIRN_THREADS||6))
    for(const {j,arm,result,link} of games){
      rows[j].links[arm]=link
      rows[j].results[arm]=result
    }
    const names=['base','shield',...arms]
    const summary={key,hash:digest(rows),links:digest(games),...report(rows,names)}
    for(const [k,v] of Object.entries({rows,games,summary}))write(dir,k,v,closed)
    console.log(JSON.stringify({key,all:summary.all.arms,group:Object.values(summary.byPlayers).map(t=>names.map(a=>t.arms[a].wins))}))
  }finally{release()}
}
if(isMainThread&&import.meta.main)await compare(process.argv.includes('--verify'),process.argv.includes('--rerun'))
