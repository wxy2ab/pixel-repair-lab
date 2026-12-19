// On completed SEARCH games only, automatically find timeouts in cities
// with a required project. Evaluate every archived opening, including
// original all-loss seats. The live continuation never sees this list.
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
import {stages} from './mistvale-evolution-inlet-polish.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {setup as source} from './mistvale-evolution-inlet-watchtower-scan.mjs'
import {replay} from './mistvale-evolution-inlet-selfplay-replay.mjs'
import {projectOrder} from './mistvale-evolution-inlet-watchtower-project.mjs'
import {closeTown} from './mistvale-evolution-inlet-watchtower-project-town.mjs'
import {domain} from './mistvale-evolution-inlet-flow.mjs'
import {actor} from './mistvale-evolution-inlet-grid.mjs'
import {runOne,validate} from './mistvale-evolution-tideline-base.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
const revision=version([...sources('mistvale-evolution-inlet-watchtower-recover.mjs')])
export const root=join(home,'watchtower-recover',revision)
const eq=assert.deepEqual
export function jobs(){
  const p=source(),old=stages(184,210),maps=[...p.plan.maps,...old.flatMap(s=>s.plan.maps)]
  validate(maps,'search')
  const tasks=[],calls=[]
  let records=0,timeout=0
  function add(m,t,read,config){
    const {i}=m,{seat}=t,empty=Object.values(t.results).every(y=>!y.win)
    assert.ok(Number.isSafeInteger(i)&&m.seats.includes(seat))
    if(t.i!==undefined)eq(t.i,i)
    for(const [arm,before] of Object.entries(t.results)){
      records++
      if(!before.timeout)continue
      timeout++
      if(m.config.mode!=='city'||!m.config.project||m.config.project==='off')continue
      const job={i,seat,arm,before,empty,terrain:m.terrain,link:t.links[arm]}
      assert.ok(job.link&&!before.win)
      tasks.push(job);calls.push({m,read:()=>read(arm),config})
    }
  }
  for(const r of p.plan.rows){
    const m=p.plan.maps.find(m=>m.i===r.i),dir=join(p.src,String(r.i)),t=get(dir,'rows')[r.seat]
    eq(digest(t),r.original)
    add(m,t,k=>verified(dir,r.folder,m,k==='base'?null:r.seat,k),p.config)
  }
  for(const s of old)for(const [j,t] of s.rows.entries()){
    const m=s.plan.maps.find(m=>m.i===t.i)
    add(m,t,k=>artifact(s,j,k),s.plan.config)
  }
  const plan={revision,split:'search',population:digest(maps),maps:maps.length,records,timeout,tasks,
    source:p.key,older:old.map(s=>s.grid),protocol:'All required-project timeouts. No sample selection by map number, final leader health or final enemy count.'}
  return {plan,key:digest(plan),calls}
}
export function stats(rows){
  const unique=a=>new Set(a.map(t=>t.i+'/'+t.seat)).size
  const touched=rows.filter(t=>t.first),rescued=touched.filter(t=>t.after.win)
  return {records:rows.length,distinct:unique(rows),touched:touched.length,affected:unique(touched),
    converted:rescued.length,rescued:unique(rescued),formerlyEmpty:unique(rescued.filter(t=>t.empty)),
    totalOrders:touched.reduce((n,t)=>n+t.after.actions,0)}
}
export function recover(M,mask,key,job,{m,read,config},verify){
  const {arm,before,seat,i}=job,parent=read(),d=parent.one.data
  eq([parent.link,d.hash,d.repairs,terminal(d,seat)],[job.link,before.hash,[],before])
  const first=replay(M,mask,m,d,(k,r,a,start)=>start&&k===seat&&r>=before.rounds-9,(v,prior,offset,k,round)=>{
    const action=projectOrder(M,v)
    if(action)return {offset,round,action,prior}
  })
  if(!first)return {...job,key,first}
  const driver=closeTown(actor(domain(m.config),arm,config))
  const call=(verify,again)=>runOne(M,mask,m,seat,arm,root,key,driver,verify,again)
  const item=call(verify,verify),{data,orders}=item.one
  eq([data.combat,data.repairs,data.terrain],[d.combat,[],m.terrain])
  eq(data.trace.slice(0,first.offset),d.trace.slice(0,first.offset))
  const changes=orders[seat].filter(t=>t.stage==='command/watchtower-project')
  eq([changes[0].offset,changes[0].action],[first.offset,first.action])
  for(const t of orders[seat])eq(data.trace[t.offset],[seat,t.round,t.action])
  const after=terminal(data,seat)
  if(after.win&&!verify)eq(call(true,true).link,item.link)
  console.log(i,seat,arm,first.round,before.rounds,after.rounds,after.win)
  return {...job,key,first,changes,after,receipt:item.link}
}
export function run(mode){
  assert.ok(['run','verify'].includes(mode))
  const verify=mode==='verify',unlock=verify?()=>{}:lock(root)
  let undo,mask
  try{
    const {plan,key,calls}=jobs(),rows=[]
    save(root,'plan',plan,verify)
    console.log(root,plan.maps,plan.records,plan.timeout,calls.length)
    const M=native()
    undo=installKnownForts(M);mask=protectedView(M)
    for(const [j,job] of plan.tasks.entries()){
      if(!verify&&existsSync(join(root,'STOP')))return
      const result=recover(M,mask,key,job,calls[j],verify)
      save(root,'case-'+j,result,verify)
      rows.push(result)
      if(j%20===19)console.log(j+1,JSON.stringify(stats(rows)))
    }
    save(root,'rows',rows,verify)
    save(root,'summary',{key,hash:digest(rows),stats:stats(rows)},verify)
    console.log(JSON.stringify(stats(rows)))
  }finally{mask?.close();undo?.();unlock()}
}
if(import.meta.main)run(process.argv[2]?.slice(2))
