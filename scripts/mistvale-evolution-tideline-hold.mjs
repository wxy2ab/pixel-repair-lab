// Search data and public play are separated. Old traces are used only
// for prefix checks, provenance and proposing the next full execution.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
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
import {suggestion} from './mistvale-evolution-estuary-rescue.mjs'
import {diagnosis} from './mistvale-evolution-estuary-failures.mjs'
import {metrics} from './mistvale-evolution-delta-hard-observe.mjs'
import {improves} from './mistvale-evolution-estuary-learn.mjs'

export const root=join(home,'../tideline-hold')
export const from='a90d83a848e1ffad1c669a7fecb916a1d7dfb630c43215a4a3b9eed02353d3c4',failures='1a93f970dac2837a2c1f871b1d332ffdba534d8035cef4e711299251ab65c7c4'
const audit='8a9a25be43c3dfbc2a07d918e1fedf92f117a5a0396da5b6d25f47e552d4686b'
const gameDir=join(home,'rescue',from)
const opponent=version(['pairs','growth','weights','policy'].map(k=>'../games/mistvale/v1312-'+k+'.js'))
export const id=t=>t.i+'/'+t.seat
const count=(g,f)=>g.filter(f).length
export function original(){
  const dir=join(gameDir,'budget-8'),issues=join(gameDir,'failures',failures)
  const src=get(gameDir,'plan'),old=get(dir,'rows'),s=get(dir,'summary')
  const proof=get(join(gameDir,'audit',audit),'plan'),f=get(issues,'plan'),rows=get(issues,'rows')
  assert.deepEqual([digest(src),s.key,src.engine,src.split,s.max,digest(old),digest(f),f.source,digest(rows),digest(proof),proof.rows],
    [from,from,environment(),'search',8,s.hash,failures,s.hash,get(issues,'summary').hash,audit,s.hash])
  assert.deepEqual(rows.map(id),old.filter(t=>!t.best).map(id))
  const panel=get(join(home,'bootstrap',src.origin),'plan')
  assert.equal(digest(panel),src.origin)
  for(const [key] of panel.inputs){
    const p=get(join(home,'series',key),'plan')
    assert.deepEqual([digest(p),p.opponent,p.split],[key,opponent,'search'])
  }
  const tasks=rows.filter(t=>t.reason==='after-kill').map(t=>{
    assert.equal(diagnosis(t.attempts),t.reason)
    const g=old.find(r=>id(t)===id(r)),{map,seat,base,seen}=src.tasks[g.idx]
    assert.ok(map.i===t.i&&seat===t.seat&&map.config.seed<0x80000000&&!g.best&&g.paid.length===8)
    const history=t.attempts.map(report=>{
      const a=g.paid[report.n-1]
      assert.deepEqual([a.q,a.result.hash,a.arm],[suggestion(base,g.paid.slice(0,a.n-1)),report.hash,report.name])
      return {...a,report}
    })
    return {i:map.i,index:map.index,players:map.players,map,seat,seen:[...seen,...g.paid.map(t=>t.result.hash)],history}
  })
  assert.deepEqual([tasks.length,new Set(tasks.map(id)).size,rows.length],[48,48,118])
  return {tasks,risk:src.risk,sourceRows:s.hash}
}
export function read(key){
  const dir=join(root,key),p=get(dir,'plan'),s=get(dir,'summary'),rows=get(dir,'rows'),games=get(dir,'games')
  assert.deepEqual([digest(p),p.opponent,p.engine,p.split,p.from,p.failures,s.key,s.rows,s.games],
    [key,opponent,environment(),'search',from,failures,key,digest(rows),digest(games)])
  return {p,s,rows,games}
}
export function inputs(keys,menu){
  const {tasks:all,risk,sourceRows}=original()
  const prior=[],seen=new Map(all.map(t=>[id(t),new Set(t.seen)]))
  let previous=null
  for(const key of keys){
    const {p,s,games,rows}=read(key)
    assert.deepEqual([p.keys,p.parent],[prior,previous?.s.rows??sourceRows])
    prior.push(key)
    for(const a of games){
      assert.equal(a.duplicate,seen.get(id(a)).has(a.result.hash))
      seen.get(id(a)).add(a.result.hash)
    }
    previous={s,rows}
  }
  const tasks=[]
  for(const t of all){
    const row=previous?.rows.find(r=>id(r)===id(t))
    if(row?.best)continue
    const choices=menu(t.history,row?.paid??[])
    assert.equal(choices.length,new Set(choices.map(t=>digest(t))).size)
    const byName=new Map()
    const {i,seat,map}=t
    let combat
    const proposals=choices.map(({n,q})=>{
      const a=t.history.find(g=>g.n===n)
      assert.ok(a.report.kills>0)
      if(!byName.has(n))byName.set(n,verified(gameDir,from,map,seat,a.arm))
      const {one,link}=byName.get(n),d=one.data
      combat??=d.combat
      assert.deepEqual([link,combat,terminal(d,seat),d.repairs],[a.link,d.combat,a.result,[]])
      const lethal=a.report.own.find(t=>t.removed)
      const split=q.after?lethal.offset+1:d.trace.findIndex(([k,r])=>k===seat&&r>=q.start)
      assert.ok(split>=0&&split<=lethal.offset+1)
      return {n,q,original:a.q,link,old:a.result.hash,lethal:lethal.round,split,prefix:digest(d.trace.slice(0,split))}
    })
    tasks.push({map,seat,combat,proposals,seen:[...seen.get(i+'/'+seat)]})
  }
  return {all,tasks,risk,sourceRows,previous}
}
function summarize(key,dir,plan,all,previous,groups,verify){
  const games=groups.flat()
  const rows=all.map(t=>{
    const old=previous?.rows.find(r=>id(r)===id(t))
    const now=games.filter(g=>id(g)===id(t))
    if(old?.best){assert.equal(now.length,0);return old}
    const paid=[...(old?.paid??[]),...now]
    const wins=paid.filter(g=>g.result.win)
    let best=null
    for(const g of wins)if(!best||improves(best.result,g.result))best=g
    return {i:t.i,index:t.index,seat:t.seat,players:t.players,mode:t.map.config.mode,fog:t.map.config.fog,
      oldHashes:t.seen,old:t.history.map(a=>({n:a.n,link:a.link,arm:a.arm,result:a.result})),
      paid,distinct:count(paid,g=>!g.duplicate),first:wins.at(0)?.arm??null,best}
  })
  const pending=rows.filter(t=>!t.best),winners=rows.filter(t=>t.best)
  const stats=g=>({n:g.length,unique:count(g,t=>!t.duplicate),wins:count(g,t=>t.result.win),
    differentWins:count(g,t=>t.result.win&&!t.duplicate),kills:count(g,t=>t.report.kills),
    timeout:count(g,t=>t.result.timeout),survived12:count(g,t=>t.report.alive>=12)})
  const summary={key,keys:plan.keys,rows:digest(rows),games:digest(games),from,failures,
    current:stats(games),total:stats(rows.flatMap(t=>t.paid)),solved:winners.length,
    added:winners.filter(t=>t.best.key===key).map(id),remaining:pending.length,
    commands:games.reduce((s,g)=>s+g.commands,0),checked:games.length,repeat:count(games,t=>t.result.win),
    byPlan:Object.fromEntries([...Map.groupBy(games,t=>t.q.mode)].map(([k,g])=>[k,stats(g)]))}
  const list=[['index','map','seat','players','fog','mode','paid','distinct','best','rounds','losses','hash','link','file']]
  for(const t of rows){
    const b=t.best
    list.push([t.index,t.i,t.seat,t.players,t.fog,t.mode,t.paid.length,t.distinct,b?.arm,
      b?.result.rounds,b?.result.losses,b?.result.hash,b?.link,b?.file])
  }
  for(const [k,v] of Object.entries({rows,games,pending,winners}))write(dir,k,v,verify)
  summary.csv=table(dir,'seats',list,verify)
  write(dir,'summary',summary,verify)
  console.log(JSON.stringify(summary))
}
export async function run({url,main,keys=[],stage,menu,drive,stop=false}){
  const script=url.pathname.split('/').at(-1),revision=version([...sources(script)]),tag='tideline-hold/'+revision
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
      const {map,seat,combat,proposals,seen}=plan.tasks[idx],{index,i,players}=map
      const known=new Set(seen),paid=[]
      for(const [k,job] of proposals.entries()){
        const {q,original,split,prefix}=job
        const arm='hold-'+stage+'-'+(k+1)+'-'+digest(job).slice(0,12),file=path(dir,map,seat,arm)
        const play=()=>game(M,mask,map,seat,(P,ctx,base,record)=>drive(P,ctx,base,record,risk,original,q))
        const fresh=!existsSync(file)
        if(fresh){
          assert.ok(!verify)
          const one=play(),receipt=check(M,map,one,seat),request=digest([key,i,map.terrain,seat,arm])
          compress(file,{request,one,receipt,link:digest([request,one,receipt])})
        }
        const {one,receipt,link}=verified(dir,key,map,seat,arm),d=one.data
        if(!fresh)assert.deepEqual(check(M,map,one,seat),receipt)
        assert.deepEqual([d.combat,d.repairs,digest(d.trace.slice(0,split)),receipt.n,receipt.hash],
          [combat,[],prefix,d.trace.length,d.hash])
        const report=metrics(M,map,d,seat,arm),result=terminal(d,seat)
        if(q.after)assert.ok(report.kills>=1)
        if(result.win){
          assert.equal(digest(play()),digest(one))
          console.log('won',i,seat,q.mode,result.rounds)
        }
        const commands=one.orders[seat].filter(e=>e.offset>=split)
        paid.push({key,index,i,seat,players,arm,q,n:job.n,priorLink:job.link,prefix,split,report,result,link,
          file:key+'/games/'+[i,seat,arm].join('-')+'.json.gz',commands:receipt.n,duplicate:known.has(result.hash),
          events:Object.fromEntries([...Map.groupBy(commands,t=>t.stage)].map(([k,v])=>[k,v.length]))})
        known.add(result.hash)
        if(stop&&result.win)break
      }
      return paid
    })
  }
  if(!main||!isMainThread)return
  const {all,tasks,risk,sourceRows,previous}=inputs(keys,menu)
  const plan={revision,script,stage,keys,stop,parent:previous?.s.rows??sourceRows,
    from,failures,audit,risk,sourceRows,engine:environment(),opponent,split:'search',tasks}
  const key=digest(plan),dir=join(root,key)
  const closed=process.argv.includes('--verify')||existsSync(join(dir,'summary.json')),release=closed?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,closed)
    console.log({key,n:tasks.length,pid:process.pid})
    const jobs=tasks.map((_,idx)=>({idx,dir,key,verify:closed}))
    const groups=await batch(url,tag,jobs,null,2)
    summarize(key,dir,plan,all,previous,groups,closed)
  }finally{release()}
}
