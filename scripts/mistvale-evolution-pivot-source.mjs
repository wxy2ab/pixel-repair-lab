// Locate one decision boundary from the same public views a player sees.
// Only regenerate command effects. Original orders are never policy inputs.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {readdirSync,existsSync} from 'node:fs'
import {isMainThread,workerData} from 'node:worker_threads'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version,root,packed} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {batch} from './mistvale-parallel.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {input} from './mistvale-evolution-council-games.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {tracker} from './mistvale-evolution-pivot-window.mjs'

export const home=join(root,'training/mistvale/evolution/pivot')
const cycles=join(home,'../detach/cycle')
export const revision=version([import.meta.url,'mistvale-v138-ffa.mjs',...['pivot-window','detach-cycle','council-games',
  'known-forts','maneuver-intent','rendezvous-sight','fork-play'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='pivot-source/'+revision,url=new URL(import.meta.url)
export const get=(dir,k)=>read(join(dir,k+'.json'))
export function baseline(t,src){
  const {cycle,k,i,seat,source,link}=t
  const {request,game,link:key}=packed(join(cycles,cycle,k,i+'-'+seat+'.json.gz'))
  assert.equal(request,digest([cycle,src.proof,src.env.config.policy,k]))
  assert.equal(link,key)
  assert.equal(link,digest([request,game]))
  assert.deepEqual(source,terminal(game.data,seat))
  assert.equal(game.data.terrain,t.terrain)
  return game
}
function locate(M,src,intent,t){
  const {data}=baseline(t,src)
  const {seat,players}=t
  if(players===2)return null
  const g=open(src.proof.row.config),observer=tracker(M,intent)
  try{
    assert.equal(g.s.rng=g.s.rng>>>0,data.combat)
    let last,afterHit=false
    for(const [j,[k,r,a]] of data.trace.entries()){
      assert.equal(g.side,k)
      assert.equal(g.s.round,r)
      if(k===seat){
        const attack=a.kind==='attack'||a.kind==='skill'
        if(last!==r||attack||afterHit){
          const v=g.view()
          v.config.seed=0
          if(last!==r){
            const state=observer.inspect(v)
            if(state)return {offset:j,hash:digest(data.trace.slice(0,j)),state}
            last=r
          }
          observer.watch.before(v)
          observer.watch.after(v,a)
        }
        afterHit=attack
      }
      assert.ok(g.act(a))
    }
    assert.deepEqual(g.result(),data.result)
    return null
  }finally{g.dispose()}
}
if(!isMainThread&&workerData===tag){
  const M=runtime(),fetch=input(),intent=frozen().model.x
  installKnownForts(M)
  await batch(url,tag,null,t=>({...t,point:locate(M,fetch(t),intent,t)}))
}
export function design(index,k='staged'){
  assert.ok(Number.isSafeInteger(index)&&index>=33)
  assert.ok(['staged','pressure','flank'].includes(k))
  const reference=get(join(cycles,'22f85717143cf8ff4a90cac8fea3e8b994b4b20d24716a4727988392858a08b1'),'plan')
  const candidates=readdirSync(cycles).filter(key=>{
    const path=join(cycles,key)
    if(!existsSync(join(path,'summary.json')))return false
    const p=get(path,'plan')
    return p.index===index&&p.revision===reference.revision
  })
  assert.equal(candidates.length,1,'Expected one completed generation '+index)
  const cycle=candidates[0],path=join(cycles,cycle),summary=get(path,'summary'),records=get(path,'rows')
  assert.equal(summary.key,cycle)
  assert.equal(cycle,digest(get(path,'plan')))
  assert.equal(digest(records),summary.hash)
  const tasks=records.map(({i,index,seat,players,terrain,results,links})=>{
    const route=players===2&&k==='flank'?'pressure':k
    return {cycle,index,i,seat,players,terrain,k:route,source:results[route],link:links[route]}
  })
  assert.equal(tasks.length,54)
  const plan={index,k,cycle,revision,receipt:digest(summary),tasks}
  const key=digest(plan),dir=join(home,'windows',key)
  return {dir,plan,key,tasks}
}
export function source(index,k){
  const db=design(index,k),{dir,key,plan,tasks}=db,summary=get(dir,'summary'),rows=get(dir,'rows')
  assert.deepEqual(get(dir,'plan'),plan)
  assert.equal(summary.key,key)
  assert.equal(summary.hash,digest(rows))
  assert.deepEqual(rows.map(({point,...t})=>t),tasks)
  return {...db,summary,rows}
}
export async function run(index,k,verify,threads){
  const {dir,plan,key,tasks}=design(index,k)
  const release=verify?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,verify)
    const rows=await batch(url,tag,tasks,null,threads)
    const observed=rows.filter(t=>t.point)
    const summary={key,hash:digest(rows),index,k,eligible:observed.length,won:observed.filter(t=>t.source.win).length,
      byUs:observed.filter(t=>t.point.state.change.byUs).length,focus:observed.filter(t=>t.point.state.aims.length).length}
    write(dir,'rows',rows,verify)
    write(dir,'summary',summary,verify)
    console.log(JSON.stringify(summary))
  }finally{release()}
}
if(isMainThread&&import.meta.main)for(const n of process.argv[2].split(',').map(Number))
  await run(n,process.argv[3]??'staged',process.argv.includes('--verify'),Number(process.env.PIVOT_WORKERS||3))
