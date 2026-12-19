// Additional full census of every duel leader seat, with a separate
// aggregate for the five very early losses that motivated the design.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {opponent,runOne} from './mistvale-evolution-tideline-base.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {home,digest,get,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {census,original} from './mistvale-evolution-inlet-jetty-source.mjs'
import {plans,surge} from './mistvale-evolution-inlet-jetty-surge.mjs'
const revision=version([...sources('mistvale-evolution-inlet-jetty-sprint.mjs')])
export const root=join(home,'jetty-sprint',revision)
const eq=assert.deepEqual
export function setup(){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const {chain,maps:all,rows}=census()
  const maps=all.filter(m=>m.players===2&&m.config.victory==='leaders')
  const selected=rows.filter(t=>maps.some(m=>m.i===t.i))
  const pilots=selected.filter(t=>t.empty).sort((a,b)=>a.actions-b.actions).slice(0,5)
  eq([maps.length,selected.length,pilots.map(t=>t.i)],[36,72,[7779,7875,8301,7818,7608]])
  const tasks=pilots.concat(selected.filter(t=>!pilots.includes(t)).sort((a,b)=>Number(b.empty)-Number(a.empty)))
  const plan={revision,engine:environment(),opponent,split:'search',plans,maps,tasks,chain,pilot:5}
  return {plan,key:digest(plan)}
}
export function summary(rows){
  const count=f=>rows.filter(f).length
  const won=r=>Object.values(r.results).some(y=>y.win)
  const out={n:rows.length,prior:count(r=>r.results.base.win),empty:count(r=>r.empty),
    rescued:count(r=>r.empty&&won(r)),distinct:rows.reduce((a,r)=>a+new Set(Object.values(r.results).map(y=>y.hash)).size-1,0)}
  for(const k of Object.keys(plans)){
    out[k]={win:count(r=>r.results[k].win),saved:count(r=>!r.results.base.win&&r.results[k].win),
      lost:count(r=>r.results.base.win&&!r.results[k].win),rescue:count(r=>r.empty&&r.results[k].win)}
  }
  return out
}
export async function run(mode){
  const verify=mode==='verify',unlock=verify?()=>{}:lock(root)
  let mask,undo
  try{
    assert.ok(verify||mode==='run')
    const {plan,key}=setup()
    save(root,'plan',plan,verify)
    console.log(root)
    const M=native(),rows=[]
    undo=installKnownForts(M);mask=protectedView(M)
    for(const [j,r] of plan.tasks.entries()){
      const {i,seat,empty}=r,m=plan.maps.find(t=>t.i===i)
      const {saved,t}=original(m,r),results={base:t.results.base},links={base:t.links.base},events={}
      for(const k of Object.keys(plans)){
        if(!verify&&existsSync(join(root,'STOP')))return
        const call=(verify,again)=>runOne(M,mask,m,seat,k,root,key,surge(k),verify,again)
        const {one,link}=call(verify,verify)
        eq([one.data.combat,one.data.repairs],[saved.one.data.combat,[]])
        const y=terminal(one.data,seat)
        if(!verify&&y.win&&!results.base.win)eq(call(true,true).link,link)
        results[k]=y;links[k]=link
        const log=one.orders[seat]
        for(const t of log)eq(one.data.trace[t.offset],[seat,t.round,t.action])
        events[k]={moves:log.length,first:log[0]?.round??null,refresh:log.filter(v=>v.why==='refresh').map(v=>v.round),
          assault:log.filter(v=>v.why==='finish').length}
      }
      const row={key,i,seat,j,empty,terrain:m.terrain,links,results,events}
      save(root,'seat-'+j,row,verify)
      rows.push(row)
      console.log(j,i,seat,Object.keys(results).filter(k=>results[k].win))
      if(j===4)save(root,'pilot',{key,hash:digest(rows),stats:summary(rows)},verify)
    }
    save(root,'rows',rows,verify)
    const rest=rows.filter(t=>!plan.tasks.slice(0,5).some(r=>r.i===t.i))
    save(root,'summary',{key,hash:digest(rows),stats:summary(rows),otherMaps:summary(rest)},verify)
  }finally{mask?.close();undo?.();unlock()}
}
if(import.meta.main)await run(process.argv[2]?.replace(/^--/,''))
