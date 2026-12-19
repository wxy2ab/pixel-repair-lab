// Frozen, secondary test on the existing Shoal development panel. Only
// previously unseen *decisions* need new games. Unchanged games retain their
// original hashes. No score on a DEV game enters the gate or a training row.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {version} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {get,home,save,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {runOne,validate} from './mistvale-evolution-tideline-base.mjs'
import {setup as source} from './mistvale-evolution-inlet-shoal-match.mjs'
import {root as training} from './mistvale-evolution-inlet-ferry-seed-trial.mjs'
import {propose,seed,trust} from './mistvale-evolution-inlet-ferry-seed.mjs'
import {setup} from './mistvale-evolution-inlet-ferry-panel.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
const revision=version([...sources('mistvale-evolution-inlet-ferry-match.mjs')])
export const root=join(home,'ferry-match',revision)
const eq=assert.deepEqual
export function freeze(){
  const history=get(training,'rows'),seal=get(training,'summary'),inputs=setup()
  eq([digest(history),history.length,digest(inputs)],[seal.rows,168,get(training,'plan').panel])
  const dev=source(),{maps}=dev.config
  validate(maps,'dev')
  const seen=new Set(inputs.maps.map(m=>m.terrain))
  const decisions=maps.map(m=>{
    assert.ok(!seen.has(m.terrain))
    const name=propose(m.config)
    return m.seats.map(k=>name!=='base'&&trust(history,name,k)?name:null)
  })
  const plan={revision,split:'dev',dev:dev.key,training:digest(seal),decisions,
    primary:'Gated vs V13.12 on every duel seat of the existing sealed 360-map Shoal panel.',
    other:'Combined vs Shoal on every duel seat. All other seats are exact shared controls. No promotion.'}
  return {plan,dev}
}
export function run(mode){
  const verify=mode!=='run'
  assert.ok(['run','verify','audit'].includes(mode))
  const {plan,dev}=freeze(),key=digest(plan),unlock=verify?()=>{}:lock(root)
  let mask,undo
  try{
    console.log(root)
    save(root,'plan',plan,verify)
    const {dir,config}=dev
    save(dir,'plan',config,true)
    const previous=get(dir,'rows'),seal=get(dir,'summary')
    eq([seal.key,seal.hash],[dev.key,digest(previous)])
    const M=native(),rows=[],changes=[]
    undo=installKnownForts(M)
    mask=protectedView(M)
    let n=0
    for(const [j,map] of config.maps.entries()){
      if(!verify&&existsSync(join(root,'STOP')))return
      const original=previous.slice(n,n+map.seats.length)
      eq(get(dir,'done-'+j),{key:dev.key,j,hash:digest(original)})
      for(const k of map.seats){
        const ref=previous[n++],name=plan.decisions[j][k]
        eq([ref.i,ref.seat,ref.players,ref.routes],[map.i,k,map.players,config.routes[j][k]])
        const results={...ref.results},routes={...ref.routes},links={...ref.links}
        let item
        if(name){
          eq(propose(map.config),name)
          item=runOne(M,mask,map,k,name,root,key,seed,verify,mode==='verify')
          eq(item.one.data.combat,ref.combat)
          changes.push({j,k,name,link:item.link})
          console.log('completed',changes.length)
        }
        for(const [tag,fallback] of [['gated','base'],['combined','shoal']]){
          results[tag]=item?terminal(item.one.data,k):results[fallback]
          routes[tag]=name??routes[fallback]
          links[tag]=item?.link??links[fallback]
        }
        rows.push({...ref,results,routes,links})
      }
    }
    eq(n,1080)
    const names=config.names.concat('gated','combined')
    const duels=rows.filter(r=>r.players===2)
    eq(duels.length,240)
    const summary={key,hash:digest(rows),changes,duels:report(duels,names),...report(rows,names)}
    save(root,'rows',rows,verify)
    save(root,'summary',summary,verify)
    console.log('sealed',n)
  }finally{mask?.close();undo?.();unlock()}
}
if(import.meta.main)run(process.argv[2]?.replace(/^--/,''))
