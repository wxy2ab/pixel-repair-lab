// Additional offline search for the seats for which every fixed execution
// was unsuccessful. Its results never alter either matched benchmark.
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import assert from 'node:assert/strict'
import {isMainThread,workerData} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,environment,compress} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {table} from './mistvale-evolution-toll-archive.mjs'
import {native,check,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {observer} from './mistvale-evolution-cairn-public.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {get,path,verified} from './mistvale-evolution-cairn-arena.mjs'
import {home,game} from './mistvale-evolution-estuary-series.mjs'
import {execute} from './mistvale-evolution-delta-mutate.mjs'
import {shelter,responses} from './mistvale-evolution-cairn-shelter.mjs'
import {rebuild,repairs} from './mistvale-evolution-cairn-rebuild.mjs'
import {monitor} from './mistvale-evolution-estuary-force.mjs'
import {mobilize} from './mistvale-evolution-estuary-scout.mjs'
import {styles} from './mistvale-evolution-estuary-contact.mjs'
import {setup as archive} from './mistvale-evolution-estuary-rescue.mjs'


const url=new URL(import.meta.url),revision=version([...sources('mistvale-evolution-estuary-fifth.mjs')])
const tag='fifth/'+revision
const names=['original','inexpensive','shooter','durable']
// Keep the same purchased opening and continuation. Only alter the first
// investment at round five and let the original turn resume immediately.
function strategy(M,ctx,base,record,risk,q){
  const aim=monitor(M,ctx,base,record,{...styles.contact.strike,minimum:q.minimum,keep:q.keep})
  const assault=execute(M,ctx,aim,record,q.build)
  const move=q.march?mobilize(M,ctx,assault,record,q.march):assault
  const cover=shelter(M,ctx,move,risk,responses[q.guard],record)
  return rebuild(M,ctx,v=>v.round>=q.at?cover(v):move(v),record,repairs[q.rebuild])
}

export function invest(M,ctx,base,role){
  if(role==='original')return base
  return live=>{
    if(live.round!==5)return base(live)
    let hired=false,n=0,driver
    const buy=v=>{
      const s=M.v4Visible(v)
      if(!M.recruitCells(v).length)return
      if(!M.economy.has(s,0,'hall'))return M.v11Orders.build(s,'hall',1,1,0)
      const menu=M.heroOffers(v).filter(t=>!t.hired&&t.cell)
      const offers=menu.map(t=>{
        const r=M.baseRank(M.twilightUnit(s,{type:t.type,side:0}))
        const power=Math.max(...r.attacks.map(a=>a.strikes*a.damage))
        const cost=Object.entries(t.cost).reduce((v,[k,n])=>v+n*(k==='gold'?1:M.economy.prices(s,k).buy),0)
        const score=role==='inexpensive'?-cost:role==='shooter'?24*r.reach+power-.1*cost:r.hp+3*r.heal-.15*cost
        return {...t,score}
      }).sort((a,b)=>b.score-a.score)
      for(const t of offers){
        const a={kind:'hireHero',hero:t.id}
        if(!t.reason)return a
        const trade=M.v11Orders.pay(s,a,t.cost,0)
        if(trade?.kind==='economy')return trade
      }
    }
    return {next(v=live){
      if(!driver&&!hired&&n++<24){
        const a=buy(v)
        if(a){
          hired=a.kind==='hireHero'
          ctx.notify({stage:'fifth',action:a,role,round:v.round})
          return a
        }
      }
      driver??=base(v)
      return driver.next(v)
    }}
  }
}
function setup(){
  const old=archive(),rows=get(join(old.dir,'budget-4'),'rows'),s=get(join(old.dir,'budget-4'),'summary')
  assert.equal(digest(rows),s.hash)
  const tasks=[]
  for(const p of [2,3,4]){
    const used=new Set()
    for(const t of rows.filter(t=>t.players===p)){
      if(used.size>=4||used.has(t.i))continue
      tasks.push({idx:t.idx,group:'first'});used.add(t.i)
    }
  }
  for(const i of [3950,4342]){
    const t=rows.find(t=>t.i===i&&t.seat===0)
    if(!tasks.some(e=>e.idx===t.idx))tasks.push({idx:t.idx,group:'example'})
  }
  const jobs=tasks.map(({idx,group})=>{
    const t=rows[idx],prior=t.paid.find(a=>a.q.tempo==='cover')
    return {group,idx,map:old.plan.tasks[idx].map,seat:t.seat,prior}
  })
  const plan={revision,source:old.key,hash:s.hash,names,split:'search',jobs}
  const key=digest(plan),dir=join(home,'fifth',key)
  return {old,plan,key,dir}
}
if(!isMainThread&&workerData===tag){
  const {old,plan,key,dir}=setup(),M=native()
  installKnownForts(M)
  const mask=observer(M)
  batch(url,tag,null,({j,role,verify})=>{
    const {idx,group,map,seat,prior}=plan.jobs[j]
    const earlier=verified(old.dir,old.key,map,seat,prior.arm)
    assert.equal(earlier.link,prior.link)
    const prefix=earlier.one.data.trace
    const k=prefix.findIndex(([side,r])=>side===seat&&r===5)
    const start=()=>game(M,mask,map,seat,(P,ctx,base,record)=>
      invest(P,ctx,strategy(P,ctx,base,record,old.risk,prior.q),role))
    const file=path(dir,map,seat,role)
    if(!existsSync(file)){
      assert.ok(!verify)
      const request=digest([key,map.i,map.terrain,seat,role]),one=start(),receipt=check(M,map,one,seat)
      compress(file,{request,one,receipt,link:digest([request,one,receipt])})
    }
    const {one,link,receipt}=verified(dir,key,map,seat,role),d=one.data
    assert.deepEqual(check(M,map,one,seat),receipt)
    assert.equal(d.combat,earlier.one.data.combat)
    assert.deepEqual(d.trace.slice(0,k<0?undefined:k),prefix.slice(0,k<0?undefined:k))
    if(role==='original'||k<0)assert.equal(d.hash,earlier.one.data.hash)
    if(verify)assert.equal(digest(start()),digest(one))
    const changed=one.orders[seat].filter(e=>e.stage==='command/fifth')
    const hired=changed.find(t=>t.action.kind==='hireHero')?.action.hero??null
    const actions=d.trace.filter(([s,r])=>s===seat&&r===5).map(t=>t[2])
    return {idx,group,i:map.i,seat,players:map.players,role,prefix:k,link,hired,changed:changed.length,
      actions,match:d.hash===earlier.one.data.hash,result:terminal(d,seat)}
  })
}
export async function run(verify=false){
  const {key,dir,plan}=setup(),closed=verify||existsSync(join(dir,'summary.json')),release=closed?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,closed)
    const jobs=plan.jobs.flatMap((_,j)=>names.map(role=>({j,role,verify:closed})))
    const rows=await batch(url,tag,jobs,null,Number(process.env.ESTUARY_THREADS||4))
    const csv=[['map','seat','sample','role','prefix','changed','hero','round5Recruits','won','rounds','losses','hash']]
    for(const t of rows)csv.push([t.i,t.seat,t.group,t.role,t.prefix,+!t.match,t.hired??'',
      t.actions.filter(a=>a.kind==='recruit').map(a=>a.type).join('+'),+t.result.win,t.result.rounds,t.result.losses,t.result.hash])
    const stats=Object.fromEntries(names.map(k=>{
      const t=rows.filter(t=>t.group==='first'&&t.role===k)
      return [k,{n:t.length,won:t.filter(t=>t.result.win).length,hired:t.filter(t=>t.hired).length,
        changed:t.filter(t=>!t.match).length}]
    }))
    const summary={key,hash:digest(rows),n:rows.length,stats,csv:table(dir,'fifth',csv,closed)}
    write(dir,'rows',rows,closed)
    write(dir,'summary',summary,closed)
    console.log(JSON.stringify(summary))
  }finally{release()}
}
if(import.meta.main&&isMainThread)await run(process.argv.includes('--verify'))
