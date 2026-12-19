// Append-only re-search. All old traces are for planning, duplicate
// detection and auditing. The policies receive only a masked live board.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync,readFileSync} from 'node:fs'
import {isMainThread,workerData} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {table} from './mistvale-evolution-toll-archive.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {observer} from './mistvale-evolution-cairn-public.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {get,verified} from './mistvale-evolution-cairn-arena.mjs'
import {game} from './mistvale-evolution-estuary-series.mjs'
import {home,opponent,runOne} from './mistvale-evolution-tideline-base.mjs'
import {metrics} from './mistvale-evolution-delta-hard-observe.mjs'
import {improves} from './mistvale-evolution-estuary-learn.mjs'

export const book='875fa18eb581b4e3e2878a9ded3fea7547fd1c30f004076580afd6238b017f9e'
export const root=join(home,'../inlet-retry')
export const id=t=>t.i+'/'+t.seat
const count=(g,f)=>g.filter(f).length
export function original(){
  const load=(folder,key,sub='',field='hash')=>{
    const dir=join(root,'..',folder,key),p=get(dir,'plan'),out=join(dir,sub),s=get(out,'summary'),rows=get(out,'rows')
    assert.deepEqual([digest(p),digest(rows)],[key,s[field]])
    if(folder!=='estuary/fifth')assert.deepEqual([p.split,p.engine],['search',environment()])
    return {p,s,rows,dir}
  }
  const {p,s,dir,rows}=load('tideline/book',book)
  const list=rows.filter(t=>!t.won.length),csv=readFileSync(join(dir,'pending.csv'),'utf8')
  assert.deepEqual(csv.trim().split(/\r?\n/).slice(1).map(t=>t.split(',').slice(1,3).join('/')),list.map(id))
  assert.deepEqual([s.pending,list.length,new Set(list.map(id)).size],[43,43,43])
  const prior=load('estuary/rescue',p.rescue,'budget-8'),hold=load('tideline-hold',p.hold,'','rows')
  const hit=load('tideline-hit',p.hit,'budget-8'),pivot=load('tideline/pivot',p.pivot),fifth=load('estuary/fifth',p.fifth)
  const base=get(join(home,'../estuary/bootstrap',prior.p.origin),'plan')
  assert.equal(digest(base),prior.p.origin)
  for(const [key] of base.inputs){
    const series=get(join(home,'../estuary/series',key),'plan')
    assert.deepEqual([digest(series),series.opponent,series.split],[key,opponent,'search'])
  }
  const tasks=list.map(t=>{
    const match=a=>id(a)===id(t)
    const {map,seat,seen}=prior.p.tasks[prior.rows.find(match).idx]
    assert.ok(map.config.seed>0&&map.config.seed<0x80000000&&map.index>=100&&map.index<=129)
    assert.deepEqual([map.i,seat,map.index,map.players],[t.i,t.seat,t.index,t.players])
    const old=prior.rows.find(match).paid,anchor=verified(prior.dir,p.rescue,map,seat,old[0].arm)
    assert.deepEqual([anchor.link,terminal(anchor.one.data,seat)],[old[0].link,old[0].result])
    const past=[...hold.rows,...hit.rows,...pivot.rows].filter(match).flatMap(u=>u.paid)
    const pastHashes=[...seen,...[...old,...past,...fifth.rows.filter(match)].map(a=>a.result.hash)]
    assert.ok(past.length&&past.every(a=>!a.result.win&&a.result.hash===a.report.hash))
    const history=past.map(({q,arm,result,report,link})=>({q,arm,result,report,link}))
    return {map,seat,history,seen:[...new Set(pastHashes)],combat:anchor.one.data.combat,ref:anchor.link}
  })
  return {tasks,risk:prior.p.risk,source:s.hash}
}
export function read(key){
  const dir=join(root,key),p=get(dir,'plan'),s=get(dir,'summary'),rows=get(dir,'rows')
  assert.deepEqual([digest(p),s.key,s.hash,p.book,p.opponent,p.engine,p.split,p.revision],
    [key,key,digest(rows),book,opponent,environment(),'search',version([...sources(p.script)])])
  return {p,s,rows}
}
export function stats(g){
  return {n:g.length,unique:count(g,a=>!a.duplicate),wins:count(g,a=>a.result.win),hits:count(g,a=>a.report.hit),
    kills:count(g,a=>a.report.kills),heroes:count(g,a=>a.hired.length),talents:count(g,a=>a.talents.length),
    bond:count(g,a=>a.bonds.length),wind:count(g,a=>a.wind.length),timeout:count(g,a=>a.result.timeout),
    commands:g.reduce((n,a)=>n+a.result.actions,0)}
}
export async function run({url,main,stage,menu,drive,previous=null,stop=false}){
  const script=url.pathname.split('/').at(-1),revision=version([...sources(script)]),tag='inlet-retry/'+revision
  if(!isMainThread&&workerData===tag){
    const M=native()
    installKnownForts(M)
    const mask=observer(M)
    let plan,risk
    return batch(url,tag,null,({idx,dir,key,verify})=>{
      if(!plan){
        plan=get(dir,'plan')
        const src=join(home,'../cairn/fit',plan.risk)
        risk=get(src,'model')
        assert.deepEqual([digest(plan),plan.revision,digest(risk),plan.opponent],[key,revision,get(src,'summary').model,opponent])
      }
      const {map,seat,combat,options,seen}=plan.tasks[idx],{index,i,players}=map
      const known=new Set(seen),paid=[]
      for(const [k,q] of options.entries()){
        const arm=stage+'-'+(k+1)+'-'+digest(q).slice(0,12)
        const driver=(P,ctx,base,record)=>drive(P,ctx,base,record,risk,q)
        const {one,receipt,link}=runOne(M,mask,map,seat,arm,dir,key,driver,verify,false)
        const d=one.data,report=metrics(M,map,d,seat,arm),result=terminal(d,seat)
        assert.deepEqual([d.combat,d.repairs,receipt.n,receipt.hash,report.hash],[combat,[],d.trace.length,d.hash,result.hash])
        for(const {offset,action,round} of one.orders[seat])assert.deepEqual(d.trace[offset],[seat,round,action])
        if(result.win){
          assert.equal(digest(game(M,mask,map,seat,driver)),digest(one))
          console.log('won',i,seat,q.mode,result.rounds)
        }
        const own=d.trace.filter(([x])=>x===seat)
        const events=(k,f=()=>true)=>own.filter(([,,a])=>a.kind===k&&f(a)).map(([,r,a])=>[r,a])
        const wind=events('use',a=>a.item==='tailwind').map(([r])=>r)
        paid.push({i,seat,index,players,arm,q,report,result,key,link,duplicate:known.has(result.hash),wind,
          hired:events('hireHero'),talents:events('talent'),bonds:events('bond',a=>a.id!==report.lord),
          file:key+'/games/'+[i,seat,arm].join('-')+'.json.gz'})
        known.add(result.hash)
        if(stop&&result.win)break
      }
      return paid
    })
  }
  if(!main||!isMainThread)return
  const {tasks:all,risk,source}=original(),prev=previous?read(previous):null
  const tasks=[]
  for(const [j,t] of all.entries()){
    const old=prev?.rows[j],{map,seat,ref,combat,seen,history}=t
    if(old)assert.equal(id(old),map.i+'/'+seat)
    if(old?.best)continue
    const paid=old?.paid??[],options=menu(history,paid)
    assert.ok(options.length)
    const codes=new Set(paid.map(a=>digest(a.q)))
    for(const q of options){assert.ok(!codes.has(digest(q)));codes.add(digest(q))}
    tasks.push({map,seat,ref,combat,seen:[...new Set([...seen,...paid.map(a=>a.result.hash)])],options})
  }
  const plan={book,previous,source,parent:prev?.s.hash??source,script,revision,engine:environment(),opponent,risk,split:'search',stage,stop,tasks}
  const key=digest(plan),dir=join(root,key)
  const closed=process.argv.includes('--verify')||existsSync(join(dir,'summary.json')),release=closed?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,closed)
    console.log({key,n:tasks.length,pid:process.pid})
    const jobs=tasks.map((_,idx)=>({idx,dir,key,verify:closed}))
    const groups=await batch(url,tag,jobs,null,2)
    const now=groups.flat()
    const rows=all.map(({map:{i,index,players,config},seat},j)=>{
      const prior=prev?.rows[j]
      if(prior?.best)return prior
      const paid=[...(prior?.paid??[]),...now.filter(a=>a.i===i&&a.seat===seat)]
      let best=null
      for(const a of paid)if(a.result.win&&(!best||improves(best.result,a.result)))best=a
      return {i,index,seat,players,fog:config.fog,paid,best}
    })
    const pending=rows.filter(t=>!t.best),winners=rows.filter(t=>t.best)
    const summary={key,book,previous,hash:digest(rows),current:stats(now),total:stats(rows.flatMap(t=>t.paid)),
      added:winners.filter(t=>t.best.key===key).map(id),solved:winners.length,remaining:pending.length,
      byPlan:Object.fromEntries([...Map.groupBy(now,t=>t.q.mode)].map(([k,g])=>[k,stats(g)]))}
    const csv=[['batch','map','seat','players','fog','attempts','unique','arm','rounds','losses','trace','link','file']]
    for(const t of rows){
      const b=t.best
      csv.push([t.index,t.i,t.seat,t.players,t.fog,t.paid.length,stats(t.paid).unique,b?.arm,b?.result.rounds,b?.result.losses,b?.result.hash,b?.link,b?.file])
    }
    summary.csv=table(dir,'seats',csv,closed)
    for(const [k,v] of Object.entries({rows,pending,winners,summary}))write(dir,k,v,closed)
    console.log(JSON.stringify(summary))
  }finally{release()}
}
