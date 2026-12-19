import assert from 'node:assert/strict'
import {join} from 'node:path'
import {isMainThread,workerData} from 'node:worker_threads'
import {batch} from './mistvale-parallel.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {environment,version} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {get,verified} from './mistvale-evolution-cairn-arena.mjs'
import {observer} from './mistvale-evolution-cairn-public.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {home,opponent,runOne} from './mistvale-evolution-tideline-base.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {source} from './mistvale-evolution-inlet-retry-brief.mjs'
import {drive as school,previous as five} from './mistvale-evolution-inlet-retry-school.mjs'
import {drive as brief} from './mistvale-evolution-inlet-retry-brief.mjs'
import {previous as six} from './mistvale-evolution-inlet-retry-town.mjs'
import {metrics} from './mistvale-evolution-delta-hard-observe.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {prefix} from './mistvale-evolution-inlet-finish-origin.mjs'
import {haven as surge} from './mistvale-evolution-inlet-bridge-haven-press-policy.mjs'

const root=join(home,'../inlet-retry'),revision=version([...sources('mistvale-evolution-inlet-bridge-haven-press.mjs')])
const drivers=new Map([...source,[five,brief],[six,school]])
const url=new URL(import.meta.url),tag='bridge/'+revision
const parent='322e9a466b7e1e6e6f5d896f50c3cdecdd4db0c278e6ba6402c00a0ce924faa3'
export const standard={path:'brief-4',guard:[],axis:'keep',steps:1,chase:true,reserve:true,
  hold:true,skew:0,invest:false,team:1,cache:true,limit:10}
export const choices=[{invest:'light'},{close:true}].map((x,i)=>({
  ...standard,steps:0,lane:'last',radius:8,refill:2,mist:false,name:'press-'+(i+1),...x
}))
function setup(){
  const old=join(root,six),p=get(old,'plan'),rows=get(old,'rows')
  assert.deepEqual([digest(p),p.split,p.engine,p.opponent,digest(rows)],[six,'search',environment(),opponent,get(old,'summary').hash])
  const {map,seat,combat}=p.tasks.find(t=>t.map.i===4229&&t.seat===3)
  const paid=rows.find(t=>t.i===map.i&&t.seat===seat).paid
  const entries={}
  for(const path of new Set(choices.map(t=>t.path))){
    const a=paid.find(t=>t.arm.startsWith(path+'-')&&t.report.kills===2)
    const {one,link}=verified(join(root,a.key),a.key,map,seat,a.arm)
    assert.deepEqual([link,one.data.combat,one.data.hash],[a.link,combat,a.report.hash])
    const cut=a.report.own.filter(t=>t.removed)[1].offset+1
    entries[path]={source:a.key,arm:a.arm,link,q:a.q,cut,prefix:digest(one.data.trace.slice(0,cut))}
  }
  const fit=join(home,'../cairn/fit',p.risk),risk=get(fit,'model')
  assert.equal(digest(risk),get(fit,'summary').model)
  const plan={revision,parent,source:six,split:p.split,opponent,engine:p.engine,map,seat,combat,risk:p.risk,entries,choices}
  const key=digest(plan),dir=join(home,'../inlet-bridge-haven-press',key)
  return {key,dir,plan,risk}
}
if(!isMainThread&&workerData===tag){
  const M=native(),{key,dir,plan,risk}=setup()
  installKnownForts(M)
  batch(url,tag,null,({q,legacy,verify})=>{
    const {map,seat,combat}=plan,a=plan.entries[q.path],arm=q.name+(legacy?'-legacy':'')
    assert.deepEqual(q,plan.choices.find(x=>x.name===q.name))
    assert.ok(Array.isArray(q.guard)&&q.steps>=0)
    const drive=(P,ctx,base,note)=>surge(P,ctx,base,sink=>drivers.get(a.source)(P,sink,base,note,risk,a.q),q)
    const mask=legacy?observer(M):protectedView(M)
    try{
      const {one,receipt,link}=runOne(M,mask,map,seat,arm,dir,key,drive,verify,false)
      const d=one.data,result=terminal(d,seat),report=metrics(M,map,d,seat,arm)
      const {one:old}=verified(join(root,a.source),a.source,map,seat,a.arm)
      const common=prefix(old.data.trace,d.trace)
      assert.deepEqual([combat,[],d.hash,receipt.n],[d.combat,d.repairs,receipt.hash,d.trace.length])
      for(const {offset,round,action} of one.orders[seat])assert.deepEqual(d.trace[offset],[seat,round,action])
      const changes=one.orders[seat].filter(t=>['command/finish','command/bridge','command/surge','command/haven'].includes(t.stage))
      const matched=digest(d.trace.slice(0,a.cut))===a.prefix
      const same=legacy?digest(verified(dir,key,map,seat,q.name).one)===digest(one):null
      assert.ok(matched&&common>=a.cut)
      const route=changes.filter(t=>t.stage==='command/haven')
      const acts=route.map(t=>t.action)
      const protections=acts.filter(t=>['order','equip','use'].includes(t.kind)).map(t=>t.item??t.order)
      const move=acts.findLast(t=>t.kind==='move')
      const distance=route.at(-1)?.to, doses=acts.filter(t=>t.kind==='use'&&t.item==='elixir').length
      const reached=d.trace.some(([k,r])=>k===seat&&r>=9)&&(!report.removed||report.removed.round>9)
      const after=report.own.filter(t=>t.offset>=a.cut)
      console.log(arm,q.lane,q.radius,q.mist,distance,move?.x,move?.y,doses,result.win,reached,report.removed?.round,after.map(t=>t.left))
      assert.ok(changes.every(t=>t.offset>=a.cut))
      assert.ok(move&&distance>0)
      if(legacy)assert.ok(same)
      return {i:map.i,index:map.index,seat,key,arm,legacy,q,distance,doses,after,reached,protections,move:move??null,result,report,link,prior:a.link,cut:a.cut,common,matched,same,changes}
    }finally{mask.close()}
  })
}
export async function run(verify=false){
  const {key,dir,plan}=setup()
  write(dir,'plan',plan,verify)
  console.log(key)
  const ref=join(home,'../inlet-bridge-surge-run',parent)
  assert.equal(digest(get(ref,'plan')),parent)
  const previous=get(ref,'summary')
  const seen=new Set()
  assert.equal(previous.key,parent)
  const baseline=join(home,'../inlet/problems/cb2919996b2e028e68bcb8dff3ad442c2f1eab1d67f56cb0ac297f91c38e4631')
  for(const {folder} of get(baseline,'plan').sources){
    if(folder.startsWith('inlet/book'))continue
    const data=get(join(home,'..',folder),'rows').find(t=>t.i===plan.map.i&&t.seat===plan.seat)
    for(const x of data.paid)seen.add(x.result.hash)
  }
  for(const path of ['../inlet-bridge-surge-pass/26c1e0af5b8780143c5ba5029854b46c93a77923589d065878bee82f912d3957','../inlet-bridge-surge-wall/5bec5a2f2c44def688559b8ba356682567ffd9ccebe6b47b7322234a98ef1d8d'])for(const t of get(join(home,path),'rows'))seen.add(t.result.hash)
  const sample=join(home,'../inlet-bridge-haven-run/174ee7606aec3158c8ad5a8bd2dac2062717e64cd98c41e9d322747a6327c3ee')
  const original=get(sample,'rows')
  assert.equal(get(sample,'summary').hash,digest(original))
  for(const t of original)seen.add(t.result.hash)
  const part=xs=>batch(url,tag,xs.map(q=>({q,legacy:false,verify})),null,2)
  const rows=await part(choices)
  const novel=rows.filter(t=>!seen.has(t.result.hash))
  const wins=rows.filter(t=>t.result.win)
  const old=wins.length?await batch(url,tag,wins.slice(0,2).map(({q})=>({q,legacy:true,verify})),null,2):[]
  const summary={key,survived9:rows.filter(t=>t.reached).map(t=>t.arm),novel:new Set(novel.map(t=>t.result.hash)).size,advanced:rows.filter(t=>t.report.own.some(e=>e.offset>=t.cut)).map(t=>t.arm),trials:rows.length,distinct:new Set(rows.map(t=>t.result.hash)).size,
    wins:wins.map(t=>t.arm),legacy:old.map(t=>[t.arm,t.result.win,t.same]),hash:digest(rows),legacyHash:digest(old)}
  write(dir,'rows',rows,verify);write(dir,'legacy',old,verify);write(dir,'summary',summary,verify)
  console.log(summary)
}
if(import.meta.main&&isMainThread)await run(process.argv.includes('--verify'))
