// A single extra search branch on uncovered seats. This panel is outcome
// selected and must never enter the prospective win-rate denominator.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {isMainThread,workerData} from 'node:worker_threads'
import {batch} from './mistvale-parallel.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {environment,version} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {get,verified} from './mistvale-evolution-cairn-arena.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {home,opponent,runOne,validate} from './mistvale-evolution-tideline-base.mjs'
import {early,earlyRoute} from './mistvale-evolution-inlet-return-early.mjs'

const grid='16b94b6b769269c156ca6c7008a7355114702db885c569a9b41642aa581ef2da'
const resume='b099869d62ba98fbe3e2b254e38195374271059443bffc87e019f0c1815163e0'
const origin=join(home,'../inlet/grid',grid)
const groups=['eliminate/limited/4','leaders/limited/3']
const revision=version([...sources('mistvale-evolution-inlet-return-rescue.mjs')])
const tag='return-rescue/'+revision,url=new URL(import.meta.url)
export function first(rows,group){
  return rows.filter(t=>t.group===group&&Object.keys(t.results).length>0&&
    Object.values(t.results).every(r=>r.win===false)).sort((a,b)=>a.i-b.i||a.seat-b.seat)[0]
}
function original(t,arm){
  const {map,seat,combat,old}=t,c=old[arm]
  const dir=join(home,'../inlet',c.source,c.source==='grid'?grid:resume,String(map.index),c.key)
  const {one,receipt,link}=verified(dir,c.key,map,arm==='base'?null:seat,arm)
  const d=one.data
  assert.deepEqual([terminal(d,seat),d.combat,d.repairs,link,receipt.hash,receipt.n],
    [c.result,combat,[],c.link,d.hash,d.trace.length])
  return one
}
function setup(){
  const tasks=[],stages=[]
  for(let index=184;index<=191;index++){
    const b=get(origin,'batch-'+index),dir=join(origin,String(index),b.grid)
    const p=get(dir,'plan'),rows=get(dir,'rows')
    assert.deepEqual([digest(p),digest(rows),p.index,p.parent,p.config.split,p.config.engine,p.config.opponent],
      [b.grid,b.hash,index,resume,'search',environment(),opponent])
    stages.push(b)
    for(const group of groups){
      const row=first(rows,group)
      if(!row)continue
      const map=p.maps.find(m=>m.i===row.i)
      const {seat,results,links,combat}=row,old={}
      assert.deepEqual([map.index,map.config.victory,!!map.config.townLimits?.actions,map.players],
        [index,group.split('/')[0],true,group==='eliminate/limited/4'?4:3])
      const items=p.tasks[rows.indexOf(row)].items
      assert.deepEqual(Object.keys(results).sort(),['base','caravan','foundry','guild','line'])
      for(const arm of Object.keys(results)){
        const item=items.find(a=>a.arm===arm)
        assert.equal(item.from,arm)
        old[arm]={source:item.link?'resume':'grid',key:item.link?p.stamp.key:b.grid,
          link:links[arm],result:results[arm]}
      }
      tasks.push({group,map,seat,combat,old})
    }
  }
  validate(tasks.map(t=>t.map),'search')
  assert.ok(tasks.length>0&&tasks.length<=16)
  const plan={revision,split:'search',engine:environment(),opponent,observer:'protectedView',
    selection:'First (map,seat) with no grid victory in each group and batch. One attempt per seat.',
    useForWinRate:false,groups,grid,resume,stages,route:earlyRoute,tasks}
  const key=digest(plan),dir=join(home,'../inlet-return-rescue',key)
  return {dir,key,plan}
}
if(!isMainThread&&workerData===tag){
  const M=native()
  installKnownForts(M)
  const mask=protectedView(M)
  let plan
  await batch(url,tag,null,({dir,key,j,verify})=>{
    if(!plan){
      plan=get(dir,'plan')
      assert.deepEqual([digest(plan),plan.revision,plan.route,plan.split],[key,revision,earlyRoute,'search'])
    }
    const t=plan.tasks[j],{map,seat,combat,group,old}=t
    const refs=Object.fromEntries(Object.keys(old).map(k=>[k,original(t,k)])),before=refs.caravan
    const {one,link,receipt}=runOne(M,mask,map,seat,'early',dir,key,early,verify,false)
    const d=one.data,result=terminal(d,seat)
    assert.deepEqual([d.combat,d.repairs,receipt.hash,receipt.n],[combat,[],d.hash,d.trace.length])
    const prefix=before.orders[seat].filter(t=>t.round<=earlyRoute.until)
    assert.deepEqual(one.orders[seat],prefix)
    const trace=before.data.trace
    const cut=d.trace.findIndex((a,n)=>JSON.stringify(a)!==JSON.stringify(trace[n]))
    if(cut>=0){
      assert.equal(d.trace[cut][0],seat)
      assert.ok(d.trace[cut][1]>earlyRoute.until)
    }else assert.equal(d.hash,before.data.hash)
    const same=Object.keys(refs).filter(k=>refs[k].data.hash===d.hash)
    for(const k of same)assert.deepEqual(d.trace,refs[k].data.trace)
    if(result.win)assert.equal(same.length,0)
    return {i:map.i,index:map.index,group,seat,key,arm:'early',link,result,combat,same,
      uniqueBefore:new Set(Object.values(old).map(c=>c.result.hash)).size,
      post4:before.orders[seat].filter(t=>t.round>earlyRoute.until).length,
      divergence:cut<0?null:{offset:cut,round:d.trace[cut][1],prior:trace[cut][2],next:d.trace[cut][2]}}
  })
}
export function counts(rows){
  const n=f=>rows.filter(f).length
  return {attempts:rows.length,solved:n(t=>t.result.win),changed:n(t=>t.divergence!==null),
    novel:n(t=>!t.same.length),noLateOrders:n(t=>!t.post4),timeout:n(t=>t.result.timeout)}
}
if(import.meta.main&&isMainThread){
  const {dir,key,plan}=setup()
  const verify=process.argv.includes('--verify')||existsSync(join(dir,'summary.json'))
  const release=verify?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,verify)
    console.log(JSON.stringify({key,seats:plan.tasks.map(t=>t.map.i+'/'+t.seat)}))
    const rows=await batch(url,tag,plan.tasks.map((_,j)=>({j,key,dir,verify})),null,2)
    const solved=rows.filter(t=>t.result.win),pending=rows.filter(t=>!t.result.win)
    const summary={key,hash:digest(rows),useForWinRate:false,...counts(rows),repairs:0,
      commands:rows.reduce((n,t)=>n+t.result.actions,0),newSeats:solved.map(t=>t.i+'/'+t.seat),
      groups:Object.fromEntries(groups.map(k=>[k,counts(rows.filter(t=>t.group===k))]))}
    for(const [k,v] of Object.entries({rows,solved,pending,summary}))write(dir,k,v,verify)
    console.log(JSON.stringify(summary))
  }finally{release()}
}
