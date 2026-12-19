// Replay every archived Shoal choice under the original visibility boundary.
// Only the first disagreement is eligible. The label never enters decide().
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {version} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {decide,action,styles} from './mistvale-evolution-inlet-watchtower-policy.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {census} from './mistvale-evolution-inlet-jetty-source.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {scene} from './mistvale-evolution-inlet-shoal-meter.mjs'
import {pick} from './mistvale-evolution-inlet-shoal-player.mjs'
import {parameters} from './mistvale-evolution-inlet-shoal-release.mjs'
const revision=version([...sources('mistvale-evolution-inlet-watchtower-scan.mjs')])
export const root=join(home,'watchtower-scan',revision)
const eq=assert.deepEqual
export function setup(){
  const {variety,chain,maps,rows}=census(),weights=parameters(),src=join(home,'variety',variety)
  const plan={revision,chain,variety,maps,rows,shoal:digest(weights),split:'search'}
  return {plan,src,weights,config:get(src,'plan').config,key:digest(plan)}
}
export function reference({src,weights},m,r){
  const {seat}=r,d=join(src,String(m.i)),t=get(d,'rows')[seat]
  eq([m.i,t.seat,digest(t)],[r.i,seat,r.original])
  const arm=pick(weights,scene(m.config,seat)),item=verified(d,r.folder,m,arm==='base'?null:seat,arm)
  const {one:{data},link,receipt}=item,y=terminal(data,seat)
  eq([data.hash,data.repairs,link,y],[receipt.hash,[],t.links[arm],t.results[arm]])
  return {data,link,arm,y}
}
export function scan(M,mask,m,seat,data){
  const g=open(m.config)
  try{
    g.s.rng=g.s.rng>>>0
    eq([g.s.rng,digest(M.mapOf(g.view()).tiles)],[data.combat,m.terrain])
    const remnant=new Map()
    let attacks=0,changes=0,first=null
    for(const [offset,[k,r,a]] of data.trace.entries()){
      eq([g.side,g.s.round],[k,r])
      if(remnant.get(k)!==r&&!g.s.units.some(u=>!u.side&&u.type==='leader')){
        g.remnantTurns[k]++
        remnant.set(k,r)
      }
      if(k===seat&&a.kind==='attack'){
        attacks++
        const v=g.view()
        v.config.seed=0
        eq([v.side,v.seat],[0,k])
        const q=mask.wrap(s=>({next:()=>decide(M,s,a)}))(v).next(v)
        if(q){
          changes++
          first??={offset,...q}
        }
      }
      assert.ok(g.act(a))
    }
    eq(g.result(),data.result)
    return {attacks,changes,first}
  }finally{g.dispose()}
}
export function summary(rows){
  const affected=rows.filter(t=>t.first)
  return {seats:rows.length,attacks:rows.reduce((n,t)=>n+t.attacks,0),changes:rows.reduce((n,t)=>n+t.changes,0),
    affected:affected.length,wins:affected.filter(t=>t.y.win).length,
    weapons:affected.filter(t=>styles.some(k=>action(t.first,k)?.target===t.first.prior.target)).length,
    different:affected.filter(t=>t.first.picks.trade!==t.first.picks.protect).length}
}
export function run(mode){
  assert.ok(['run','verify'].includes(mode))
  const verify=mode==='verify',unlock=verify?()=>{}:lock(root)
  let undo,mask
  try{
    const p=setup(),{plan,key}=p,rows=[]
    save(root,'plan',plan,verify)
    console.log(root)
    const M=native()
    undo=installKnownForts(M);mask=protectedView(M)
    for(const [j,m] of plan.maps.entries()){
      if(!verify&&existsSync(join(root,'STOP')))return
      const batch=[]
      for(const r of plan.rows.filter(t=>t.i===m.i)){
        const {seat,i,empty}=r,{data,link,arm,y}=reference(p,m,r)
        const q=scan(M,mask,m,seat,data)
        batch.push({i,seat,empty,link,arm,y,...q})
      }
      rows.push(...batch)
      save(root,'map-'+j,{key,batch},verify)
      if(j%6===5)console.log(j+1,JSON.stringify(summary(rows)))
    }
    save(root,'rows',rows,verify)
    save(root,'summary',{key,hash:digest(rows),stats:summary(rows)},verify)
  }finally{mask?.close();undo?.();unlock()}
}
if(import.meta.main)run(process.argv[2]?.slice(2))
