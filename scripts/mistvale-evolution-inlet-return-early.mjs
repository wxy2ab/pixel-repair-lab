// Matched ablation. Only the last round for caravan changes. The original
// V13.12 driver can still build or recruit, as it does on every other turn.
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
import {grow,routes} from './mistvale-evolution-tideline-growth.mjs'

const parent='27df77933ddb920905efbc42e164c90cc2dcc77e6417a4114e06f02f50a776ce'
const src=join(home,'../inlet-return-field',parent)
const url=new URL(import.meta.url)
const revision=version([...sources('mistvale-evolution-inlet-return-early.mjs')])
const tag='return-early/'+revision
export const earlyRoute={...routes.caravan,until:4}
export const early=(M,ctx,base,record)=>grow(M,ctx,base,record,earlyRoute)
function readGame(plan,t){
  const {old:{caravan:c},map,seat}=t
  const dir=join(home,'../inlet',c.source,plan[c.source],String(map.index),c.key)
  const {one,link,receipt}=verified(dir,c.key,map,seat,'caravan')
  assert.deepEqual([link,receipt.hash,terminal(one.data,seat)],[c.link,c.result.hash,c.result])
  return one
}
function setup(){
  const p=get(src,'plan'),rows=get(src,'rows'),stamp=get(src,'summary')
  assert.deepEqual([digest(p),digest(rows),p.engine,p.opponent,p.split,p.observer,p.tasks.length],
    [parent,stamp.hash,environment(),opponent,'search','protectedView',16])
  validate(p.tasks.filter(t=>!t.seat).map(t=>t.map),'search')
  const tasks=p.tasks.map((t,j)=>{
    const {map,seat}=t,field=rows[j]
    assert.deepEqual([field.i,field.seat,field.old],[map.i,seat,t.old])
    const ref=readGame(p,t)
    const window=ref.orders[seat].filter(t=>t.round>earlyRoute.until)
    return {...t,field:{link:field.link,result:field.result},window:window.map(t=>t.round)}
  })
  assert.equal(tasks.filter(t=>t.window[0]===5).length,13)
  const plan={revision,parent,fieldHash:stamp.hash,engine:p.engine,opponent,split:p.split,observer:p.observer,
    grid:p.grid,resume:p.resume,route:earlyRoute,reference:routes.caravan,tasks}
  const key=digest(plan),dir=join(home,'../inlet-return-early',key)
  return {dir,key,plan}
}
if(!isMainThread&&workerData===tag){
  const M=native()
  installKnownForts(M)
  const mask=protectedView(M)
  let plan
  await batch(url,tag,null,({dir,key,j,verify,again})=>{
    if(!plan){
      plan=get(dir,'plan')
      assert.deepEqual([digest(plan),plan.revision,plan.split,plan.route],[key,revision,'search',earlyRoute])
    }
    const t=plan.tasks[j],{map,seat,field,old,window}=t,before=readGame(plan,t)
    const {one,link,receipt}=runOne(M,mask,map,seat,'early',dir,key,early,verify,again)
    const d=one.data,result=terminal(d,seat)
    assert.deepEqual([d.combat,d.repairs,receipt.n,receipt.hash],[t.combat,[],d.trace.length,d.hash])
    const prefix=actions=>actions.filter(a=>a.round<=earlyRoute.until)
    assert.deepEqual(one.orders[seat],prefix(before.orders[seat]))
    for(const {offset,round,action} of one.orders[seat])assert.deepEqual(d.trace[offset],[seat,round,action])
    const trace=before.data.trace
    const cut=d.trace.findIndex((a,n)=>JSON.stringify(a)!==JSON.stringify(trace[n]))
    if(cut>=0){
      assert.equal(d.trace[cut][0],seat)
      assert.ok(d.trace[cut][1]>=window[0]&&window[0]>earlyRoute.until)
    }else assert.equal(d.hash,before.data.hash)
    const end=d.trace.at(-1)[1]
    const late=d.trace.filter(([k,r,a])=>k===seat&&r>end-10&&a.kind==='attack').length
    return {i:map.i,index:map.index,seat,key,arm:'early',link,result,old:{...old,field},
      orders:one.orders[seat].length,window,late,out:d.result.outAt[seat],hp:d.result.lordHP[seat],
      divergence:cut<0?null:{offset:cut,round:d.trace[cut][1],prior:trace[cut][2],next:d.trace[cut][2]}}
  })
}
export function compare(rows){
  const n=f=>rows.filter(f).length
  const ref=Object.fromEntries(['base','caravan','foundry','field'].map(k=>{
    const r=t=>t.old[k].result
    return [k,{wins:n(t=>r(t).win),timeouts:n(t=>r(t).timeout),
      changed:n(t=>r(t).hash!==t.result.hash),gained:n(t=>!r(t).win&&t.result.win),lost:n(t=>r(t).win&&!t.result.win)}]
  }))
  return {games:rows.length,wins:n(t=>t.result.win),timeouts:n(t=>t.result.timeout),ref,
    eliminatedAtCap:n(t=>t.result.timeout&&t.out!==null),attackingAtCap:n(t=>t.result.timeout&&t.hp>0&&t.late)}
}
if(import.meta.main&&isMainThread){
  const {plan,key,dir}=setup(),again=process.argv.includes('--rerun')
  const verify=again||process.argv.includes('--verify')||existsSync(join(dir,'summary.json'))
  const release=verify?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,verify)
    console.log(JSON.stringify({key,maps:plan.tasks.filter(t=>!t.seat).map(t=>t.map.i)}))
    const rows=await batch(url,tag,plan.tasks.map((_,j)=>({dir,key,j,verify,again})),null,2)
    const info={key,hash:digest(rows),...compare(rows),commands:rows.reduce((n,t)=>n+t.result.actions,0),
      repairs:0,perMap:Object.fromEntries([...Map.groupBy(rows,t=>t.i)].map(([i,a])=>[i,compare(a)]))}
    write(dir,'rows',rows,verify)
    write(dir,'summary',info,verify)
    console.log(JSON.stringify(info))
  }finally{release()}
}
