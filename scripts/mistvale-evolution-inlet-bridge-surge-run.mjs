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
import {surge} from './mistvale-evolution-inlet-bridge-surge-policy.mjs'

const root=join(home,'../inlet-retry'),revision=version([...sources('mistvale-evolution-inlet-bridge-surge-run.mjs')])
const drivers=new Map([...source,[five,brief],[six,school]])
const url=new URL(import.meta.url),tag='bridge/'+revision
const parent='54735f5530880472b6bf95f404bce31d0a082ec3c2fa1e1f7c22a86db587107f'
export const standard={path:'school',guard:['ward','cloak','mist'],axis:'keep',steps:1,chase:true,reserve:true,
  hold:true,skew:0,invest:false,team:1,cache:false,limit:10}
export const choices=[
  {cache:true},{},{cache:true,skew:2},{guard:['cloak','mist'],cache:true},
  {team:2},{limit:2,invest:'light'},{path:'capital',limit:3,cache:true},{path:'capital',team:2,limit:3,invest:'force'}
].map((t,i)=>({...standard,...t,name:'surge-'+(i+1)}))
function setup(){
  const old=join(root,six),p=get(old,'plan'),rows=get(old,'rows')
  assert.deepEqual([digest(p),p.split,p.engine,p.opponent,digest(rows)],[six,'search',environment(),opponent,get(old,'summary').hash])
  const {map,seat,combat}=p.tasks.find(t=>t.map.i===3680&&t.seat===3)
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
  const key=digest(plan),dir=join(home,'../inlet-bridge-surge-run',key)
  return {key,dir,plan,risk}
}
if(!isMainThread&&workerData===tag){
  const M=native(),{key,dir,plan,risk}=setup()
  installKnownForts(M)
  batch(url,tag,null,({q,legacy,verify})=>{
    const {map,seat,combat}=plan,a=plan.entries[q.path],arm=q.name+(legacy?'-legacy':'')
    assert.deepEqual(q,plan.choices.find(x=>x.name===q.name))
    assert.ok(Array.isArray(q.guard)&&q.guard.includes('cloak'))
    const drive=(P,ctx,base,note)=>surge(P,ctx,base,sink=>drivers.get(a.source)(P,sink,base,note,risk,a.q),q)
    const mask=legacy?observer(M):protectedView(M)
    try{
      const {one,receipt,link}=runOne(M,mask,map,seat,arm,dir,key,drive,verify,false)
      const d=one.data,result=terminal(d,seat),report=metrics(M,map,d,seat,arm)
      const {one:old}=verified(join(root,a.source),a.source,map,seat,a.arm)
      const common=prefix(old.data.trace,d.trace)
      assert.deepEqual([combat,[],d.hash,receipt.n],[d.combat,d.repairs,receipt.hash,d.trace.length])
      for(const {offset,round,action} of one.orders[seat])assert.deepEqual(d.trace[offset],[seat,round,action])
      const changes=one.orders[seat].filter(t=>['command/finish','command/bridge','command/surge'].includes(t.stage))
      const matched=digest(d.trace.slice(0,a.cut))===a.prefix
      const same=legacy?digest(verified(dir,key,map,seat,q.name).one)===digest(one):null
      assert.ok(matched&&common>=a.cut)
      const acts=changes.filter(t=>t.stage==='command/bridge').map(t=>t.action)
      const protections=acts.filter(t=>['order','equip','use'].includes(t.kind)).map(t=>t.item??t.order)
      const move=acts.find(t=>t.kind==='move')
      console.log(arm,q.path,q.skew,protections,result.win,result.rounds,report.own.filter(t=>t.offset>=a.cut).map(t=>t.left))
      assert.ok(protections.includes('cloak'))
      assert.ok(move)
      return {i:map.i,seat,key,arm,legacy,q,protections,move,result,report,link,prior:a.link,cut:a.cut,common,matched,same,changes}
    }finally{mask.close()}
  })
}
export async function run(verify=false){
  const {key,dir,plan}=setup()
  write(dir,'plan',plan,verify)
  console.log(key)
  const ref=join(home,'../inlet-bridge-audit',parent)
  assert.equal(digest(get(ref,'plan')),parent)
  const previous=get(ref,'summary')
  const seen=new Set([...previous.historical,...previous.cases].map(t=>t.trace))
  for(const a of get(join(home,'../inlet-bridge-stack/afd92a0ab34e24a7a32800c0a59cedc6c8b54d1ec38cd8c9a08df2d9db9a4a1e'),'rows'))seen.add(a.result.hash)
  const part=xs=>batch(url,tag,xs.map(q=>({q,legacy:false,verify})),null,2)
  const rows=await part(choices)
  const novel=rows.filter(t=>!seen.has(t.result.hash))
  const wins=rows.filter(t=>t.result.win)
  const old=wins.length?await batch(url,tag,wins.map(({q})=>({q,legacy:true,verify})),null,2):[]
  const summary={key,novel:new Set(novel.map(t=>t.result.hash)).size,advanced:rows.filter(t=>t.report.own.some(e=>e.offset>=t.cut)).map(t=>t.arm),trials:rows.length,distinct:new Set(rows.map(t=>t.result.hash)).size,
    wins:wins.map(t=>t.arm),legacy:old.map(t=>[t.arm,t.result.win,t.same]),hash:digest(rows),legacyHash:digest(old)}
  write(dir,'rows',rows,verify);write(dir,'legacy',old,verify);write(dir,'summary',summary,verify)
  console.log(summary)
}
if(import.meta.main&&isMainThread)await run(process.argv.includes('--verify'))
