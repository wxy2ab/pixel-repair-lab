// Frozen policy / map / opponent triples. Each target is a single rotated
// seat. Every other side responds from its own live view after a branch.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {isMainThread,workerData} from 'node:worker_threads'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {root,environment,version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {native,game,control,check,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {presets,protect} from './mistvale-evolution-cairn-formation.mjs'

export const home=join(root,'training/mistvale/evolution/cairn')
export const pinned='c37da6a867de7de025992760944b46708aa9171f34f1b43840a475fabf90c05d'
export const get=(dir,k)=>read(join(dir,k+'.json'))
export function parent(){
  const weights=get(join(home,'../delta/panel/755489fa32b45296eda5aab8e589ccb84ae2ae7a125a99a84ab67524cd97a4c1'),'weights')
  assert.equal(digest(weights),pinned)
  return weights
}
const url=new URL(import.meta.url)
const revision=version([...sources('mistvale-evolution-cairn-arena.mjs')])
const tag='cairn/'+revision
export async function sample(first,last){
  const {trainingBoards}=await import('./mistvale-evolution-routing-boards.mjs')
  assert.ok(Number.isInteger(first)&&Number.isInteger(last)&&last>=first&&first>=43&&last<=132)
  const maps=[]
  for(let index=first;index<=last;index++){
    const b=trainingBoards(index,{worker:true})
    for(const t of b.tasks.filter(t=>!t.seat)){
      const {row:{config,i,terrain,split}}=b.load(t)
      assert.ok(split==='search'&&config.seed<0x80000000)
      if(config.townLimits?.actions||config.victory!=='leaders')continue
      maps.push({index,i,terrain,config,players:t.players,seats:config.races.map((_,k)=>k)})
    }
  }
  assert.equal(maps.length,(last-first+1)*6)
  return maps
}
const route=(key,map,seat,arm)=>[key,map.i,map.terrain,seat,arm]
export function path(dir,map,seat,arm){
  return join(dir,'games',[map.i,seat??'all',arm].join('-')+'.json.gz')
}
export function verified(dir,key,map,seat,arm){
  const item=packed(path(dir,map,seat,arm)),{request,one,receipt,link}=item
  assert.equal(digest(route(key,map,seat,arm)),request)
  assert.equal(digest([request,one,receipt]),link)
  assert.equal(one.data.terrain,map.terrain)
  return item
}
if(!isMainThread&&workerData===tag){
  const M=native()
  installKnownForts(M)
  let weight,plan
  await batch(url,tag,null,({key,dir,map,seat,arm,verify,rerun})=>{
    if(!plan){
      plan=get(dir,'plan')
      weight=parent()
      assert.deepEqual([digest(plan),plan.revision,plan.weights],[key,revision,pinned])
    }
    const q=plan.options[arm]
    assert.deepEqual(map,plan.maps.find(t=>t.i===map.i))
    const play=()=>game(M,weight,map,seat,seat===null?null:(M,ctx,spec,record)=>
      protect(M,ctx,control(M,ctx,spec),q,record))
    const file=path(dir,map,seat,arm),fresh=!existsSync(file)
    if(fresh){
      assert.ok(!verify)
      const one=play(),receipt=check(M,map,one,seat),request=digest(route(key,map,seat,arm))
      compress(file,{request,one,receipt,link:digest([request,one,receipt])})
    }
    const {one,link,receipt}=verified(dir,key,map,seat,arm)
    if(!fresh)assert.deepEqual(check(M,map,one,seat),receipt)
    if(rerun)assert.equal(digest(one),digest(play()))
    const commands=seat===null?[]:one.orders[seat].filter(t=>t.stage==='command/cairn')
    const n=kind=>commands.filter(t=>t.action.kind===kind).length
    const d=one.data
    return {i:map.i,seat,arm,link,combat:d.combat,repairs:d.repairs.length,
      count:commands.length,first:commands[0]?.round??null,
      recruit:n('recruit'),skill:n('skill'),move:n('move'),
      result:seat===null?map.seats.map(j=>terminal(d,j)):terminal(d,seat)}
  })
}
export async function run(first,last,opts={}){
  const maps=await sample(first,last)
  const options=opts.options??presets,arms=Object.keys(options)
  assert.ok(!arms.includes('base')&&arms.length>0)
  const plan={revision,engine:environment(),weights:pinned,maps,options,source:'formation',
    split:'search',rule:'All rotated open leader seats. truce(base) on each non-target seat. Timeout counts as non-win.'}
  const key=digest(plan),dir=join(home,'arena',key)
  const closed=opts.verify||existsSync(join(dir,'summary.json')),release=closed?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,closed)
    const tasks=maps.flatMap(map=>[{map,seat:null,arm:'base'},...map.seats.flatMap(seat=>arms.map(arm=>({map,seat,arm})))])
    const jobs=tasks.map(t=>({...t,dir,key,verify:!!closed,rerun:!!opts.rerun}))
    console.log(JSON.stringify({key,n:jobs.length,first,last,arms}))
    const games=await batch(url,tag,jobs,null,Number(process.env.CAIRN_THREADS||5))
    const rows=maps.flatMap(({i,index,players,config,seats})=>{
      const base=games.find(t=>t.i===i&&t.seat===null)
      return seats.map(seat=>{
        const matched=games.filter(t=>t.i===i&&t.seat===seat)
        assert.deepEqual(matched.map(t=>t.arm),arms)
        const results={base:base.result[seat]},links={base:base.link}
        for(const t of matched){
          assert.equal(base.combat,t.combat)
          results[t.arm]=t.result
          links[t.arm]=t.link
        }
        return {i,index,players,seat,fog:config.fog,richness:config.richness,results,links}
      })
    })
    const names=['base',...arms],repairs=games.reduce((n,t)=>n+t.repairs,0)
    const summary={key,hash:digest(rows),links:digest(games),repairs,...report(rows,names)}
    for(const [k,v] of Object.entries({rows,games,summary}))write(dir,k,v,closed)
    console.log(JSON.stringify({key,repairs,all:summary.all.arms,group:Object.values(summary.byPlayers).map(t=>names.map(k=>t.arms[k].wins))}))
    return {key,dir,rows,summary}
  }finally{release()}
}
if(import.meta.main&&isMainThread)await run(+process.argv[2],+process.argv[3],{verify:process.argv.includes('--verify'),rerun:process.argv.includes('--rerun')})
