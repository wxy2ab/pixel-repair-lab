// Predetermined map order. No winner, timeout or policy score is used
// for inclusion. New controller plays a whole game from its first turn.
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
import {returnToField} from './mistvale-evolution-inlet-return-policy.mjs'

const grid='16b94b6b769269c156ca6c7008a7355114702db885c569a9b41642aa581ef2da'
const resume='b099869d62ba98fbe3e2b254e38195374271059443bffc87e019f0c1815163e0'
const root=join(home,'../inlet/grid',grid),dest=join(home,'../inlet-return-field')
const revision=version([...sources('mistvale-evolution-inlet-return-field.mjs')])
const url=new URL(import.meta.url),tag='return-field/'+revision
const references=['base','caravan','foundry']
const count=(rows,f)=>rows.filter(f).length
export function pick(maps){
  return maps.filter(({config:c})=>c.sides===4&&c.victory==='leaders'&&c.townLimits?.actions&&c.mode==='war')
    .sort((a,b)=>a.i-b.i)[0]
}
function setup(){
  const tasks=[],stages=[],history=[]
  for(const index of [184,185,186,187,188,189]){
    const stamp=get(root,'batch-'+index),k=stamp.grid,dir=join(root,String(index),k)
    const plan=get(dir,'plan')
    assert.deepEqual([digest(plan),plan.index,plan.config.split,plan.config.engine,plan.config.opponent],
      [k,index,'search',environment(),opponent])
    const map=pick(plan.maps)
    assert.ok(map&&map.index===index)
    const data=get(dir,'rows')
    assert.equal(digest(data),stamp.hash)
    stages.push(stamp)
    history.push(...data.filter(t=>t.group.includes('/limited/')))
    if(index>187)continue
    for(const seat of map.seats){
      const j=data.findIndex(t=>t.i===map.i&&t.seat===seat)
      const {group,results,links,combat}=data[j]
      assert.equal(group,'leaders/limited/4')
      const old={}
      for(const arm of references){
        const item=plan.tasks[j].items.find(t=>t.arm===arm)
        assert.equal(item.from,arm)
        const key=item.link?plan.stamp.key:k
        const folder=item.link?join(home,'../inlet/resume',resume,String(index),key):dir
        const {link,receipt,one}=verified(folder,key,map,arm==='base'?null:seat,arm)
        const d=one.data
        assert.deepEqual([d.combat,d.repairs,receipt.hash,receipt.n,link,terminal(d,seat)],
          [combat,[],d.hash,d.trace.length,links[arm],results[arm]])
        old[arm]={key,source:item.link?'resume':'grid',link,result:results[arm]}
      }
      tasks.push({map,seat,combat,old})
    }
  }
  assert.deepEqual([history.length,tasks.length],[432,16])
  validate(tasks.filter(t=>!t.seat).map(t=>t.map),'search')
  const diagnosis=Object.fromEntries(['base','guild','line','caravan','foundry'].map(a=>[a,{
    wins:count(history,t=>t.results[a].win),timeout:count(history,t=>t.results[a].timeout)}]))
  const plan={revision,grid,resume,stages,diagnosis,split:'search',engine:environment(),opponent,observer:'protectedView',
    rule:'Lowest map id among limited four-player leaders war boards in each batch 184 through 187. All seats.',tasks}
  const key=digest(plan),dir=join(dest,key)
  return {plan,key,dir}
}
if(!isMainThread&&workerData===tag){
  const M=native()
  installKnownForts(M)
  const mask=protectedView(M)
  let plan
  await batch(url,tag,null,({key,dir,j,verify,again})=>{
    if(!plan){
      plan=get(dir,'plan')
      assert.deepEqual([digest(plan),plan.revision,plan.split],[key,revision,'search'])
    }
    const {map,seat,combat,old}=plan.tasks[j]
    const {one,link,receipt}=runOne(M,mask,map,seat,'return',dir,key,returnToField,verify,again)
    const d=one.data,result=terminal(d,seat)
    assert.deepEqual([d.combat,d.repairs,receipt.n,receipt.hash],[combat,[],d.trace.length,d.hash])
    const changes=one.orders[seat]
    for(const {offset,round,action} of changes)assert.deepEqual(d.trace[offset],[seat,round,action])
    const ref=old.caravan
    const folder=ref.source==='grid'?root:join(home,'../inlet/resume',resume)
    const before=verified(join(folder,String(map.index),ref.key),ref.key,map,seat,'caravan').one.data.trace
    const cut=d.trace.findIndex((step,n)=>JSON.stringify(step)!==JSON.stringify(before[n]))
    if(cut>=0)assert.equal(d.trace[cut][0],seat)
    else assert.equal(d.hash,ref.result.hash)
    const exit=one.observations.find(t=>t.value.stage==='return'&&t.value.mode!=='invest')?.value??null
    return {i:map.i,index:map.index,seat,key,arm:'return',link,result,old,exit,
      orders:changes.length,sale:changes.some(t=>t.action.op==='sell'&&t.mode==='invest'),
      recruits:changes.filter(t=>t.action.kind==='recruit').map(t=>t.action.type),
      divergence:cut<0?null:{offset:cut,round:d.trace[cut][1],prior:before[cut][2],next:d.trace[cut][2]}}
  })
}
export function summary(rows){
  const ref=Object.fromEntries(references.map(arm=>{
    const r=t=>t.old[arm].result
    return [arm,{wins:count(rows,t=>r(t).win),timeouts:count(rows,t=>r(t).timeout),
      changed:count(rows,t=>t.result.hash!==r(t).hash),gained:count(rows,t=>!r(t).win&&t.result.win),
      lost:count(rows,t=>r(t).win&&!t.result.win)}]
  }))
  return {games:rows.length,wins:count(rows,t=>t.result.win),timeouts:count(rows,t=>t.result.timeout),
    hires:count(rows,t=>t.recruits.length),sales:count(rows,t=>t.sale),ref}
}
if(import.meta.main&&isMainThread){
  const {plan,key,dir}=setup(),again=process.argv.includes('--rerun')
  const verify=again||process.argv.includes('--verify')||existsSync(join(dir,'summary.json'))
  const release=verify?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,verify)
    console.log(JSON.stringify({key,maps:plan.tasks.filter(t=>!t.seat).map(t=>t.map.i)}))
    const rows=await batch(url,tag,plan.tasks.map((_,j)=>({dir,key,j,verify,again})),null,2)
    const info={key,hash:digest(rows),...summary(rows),commands:rows.reduce((n,t)=>n+t.result.actions,0),
      repairs:0,perMap:Object.fromEntries([...Map.groupBy(rows,t=>t.i)].map(([i,a])=>[i,summary(a)]))}
    write(dir,'rows',rows,verify)
    write(dir,'summary',info,verify)
    console.log(JSON.stringify(info))
  }finally{release()}
}
