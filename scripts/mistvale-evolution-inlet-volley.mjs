import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {isMainThread,workerData} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {environment,version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {get,verified} from './mistvale-evolution-cairn-arena.mjs'
import {observer} from './mistvale-evolution-cairn-public.mjs'
import {game} from './mistvale-evolution-estuary-series.mjs'
import {home,opponent,runOne} from './mistvale-evolution-tideline-base.mjs'
import {root as parent,id} from './mistvale-evolution-inlet-retry.mjs'
import {drive as brief,source} from './mistvale-evolution-inlet-retry-brief.mjs'
import {drive as school,previous as five} from './mistvale-evolution-inlet-retry-school.mjs'
import {drive as town,previous as six} from './mistvale-evolution-inlet-retry-town.mjs'
import {intervene} from './mistvale-evolution-inlet-exchange.mjs'
import {last} from './mistvale-evolution-inlet-block.mjs'
import {metrics} from './mistvale-evolution-delta-hard-observe.mjs'
import {extend} from './mistvale-evolution-inlet-lineage.mjs'
import {record,saveBook} from './mistvale-evolution-inlet-book.mjs'
const revision=version([...sources('mistvale-evolution-inlet-volley.mjs')])
const url=new URL(import.meta.url),tag='inlet-volley/'+revision
const drivers=new Map([...source,[five,brief],[six,school],[last,town]])
const prior='3b2b8cc636fee4e27f66e0dd894b0ebdb8117f3781bb6456000c1e4a6a2dbc68'
export function candidates(options){
  const ranked=options.filter(t=>!t.duplicate).flatMap(old=>old.report.own.map((event,j)=>({old,event,shots:j+1})))
    .filter(t=>!t.event.removed&&t.event.left>0)
  const value=t=>t.old.report.own.filter(e=>e.removed&&e.offset<t.event.offset).length*45-t.event.left-t.event.round*.15
  ranked.sort((a,b)=>value(b)-value(a))
  const seen=new Set(),out=[]
  for(const z of ranked){
    const {round,left,hp,target,attacker}=z.event,key=[round,left,hp,target,attacker].join('/')
    if(seen.has(key))continue
    seen.add(key);out.push(z)
    if(out.length===3)break
  }
  return out
}
export function setup(){
  const data=extend(),input=join(home,'../inlet-beam',prior)
  const previous=get(input,'plan'),records=get(input,'rows'),hash=digest(records)
  assert.deepEqual([digest(previous),hash,previous.parent],[prior,'28f5887e618aa41ef1ed48e44980aaaf8b2d03a2f798531f953e5afecc3abf60',digest(data.plan)])
  const tasks=[]
  for(const [j,t] of records.entries()){
    const {map,seat,options,combat}=data.tasks[j]
    assert.deepEqual([map.i,seat],[t.i,t.seat])
    if(t.best){
      record(data.rows.find(x=>id(x)===id(t)),data.tasks[j],t.best,'inlet-beam','beam')
      continue
    }
    const seen=[...new Set([...previous.tasks[j].seen,...t.paid.map(a=>a.result.hash)])]
    const menu=[]
    for(const {old,event,shots} of candidates(options)){
      assert.ok(drivers.has(old.key))
      const {one,link}=verified(join(parent,old.key),old.key,map,seat,old.arm)
      assert.deepEqual([link,one.data.combat,terminal(one.data,seat)],[old.link,combat,old.result])
      const cut=event.offset,prefix=digest(one.data.trace.slice(0,cut))
      const [who,round,a]=one.data.trace[cut]
      assert.deepEqual([who,round,a.kind,a.id,a.target],[seat,event.round,'attack',event.attacker,event.target])
      for(const mode of ['force','pair','aim','forge'])menu.push({old,cut,prefix,q:{shots,mode}})
    }
    assert.ok(menu.length>0)
    tasks.push({map,seat,combat,menu,seen})
  }
  data.plan={...data.plan,beam:prior,result:hash}
  const plan={revision,parent:digest(data.plan),risk:data.risk,tasks,split:'search',opponent,engine:environment()}
  const key=digest(plan),dir=join(home,'../inlet-volley',key)
  return {data,plan,key,dir}
}
if(!isMainThread&&workerData===tag){
  const M=native()
  installKnownForts(M)
  const mask=observer(M)
  let plan,risk
  batch(url,tag,null,({j,dir,key,verify})=>{
    if(!plan){
      plan=get(dir,'plan')
      const src=join(home,'../cairn/fit',plan.risk)
      risk=get(src,'model')
      assert.deepEqual([digest(plan),plan.revision,plan.opponent,digest(risk)],[key,revision,opponent,get(src,'summary').model])
    }
    const {map,seat,menu,seen,combat}=plan.tasks[j],{index,i,players}=map
    const known=new Set(seen),paid=[]
    function attempt({old,cut,q,prefix,basedOn}){
      const arm='plan-'+(paid.length+1)+'-'+q.mode
      const driver=(P,ctx,base,note)=>intervene(P,ctx,sink=>drivers.get(old.key)(P,sink,base,note,risk,old.q),q)
      const {one,receipt,link}=runOne(M,mask,map,seat,arm,dir,key,driver,verify,false)
      const d=one.data,result=terminal(d,seat),report=metrics(M,map,d,seat,arm)
      assert.deepEqual([digest(d.trace.slice(0,cut)),d.combat,d.repairs,receipt.n,receipt.hash,report.hash],
        [prefix,combat,[],d.trace.length,d.hash,result.hash])
      const interventions=one.orders[seat].filter(t=>t.stage==='command/exchange')
      for(const {offset,round,action} of one.orders[seat])assert.deepEqual(d.trace[offset],[seat,round,action])
      for(const {offset,round,action} of interventions){
        assert.ok(offset>=cut)
        assert.deepEqual(d.trace[offset],[seat,round,action])
      }
      if(result.win)assert.equal(digest(game(M,mask,map,seat,driver)),digest(one))
      const duplicate=known.has(result.hash)
      known.add(result.hash)
      paid.push({i,index,seat,key,arm,q,link,prior:old.link,basedOn:basedOn??null,cut,prefix,result,report,interventions,
        changed:result.hash!==old.result.hash,duplicate,file:key+'/games/'+[i,seat,arm].join('-')+'.json.gz'})
      return result.win
    }
    for(const entry of menu)attempt(entry)
    return {i,index,seat,players,paid,best:paid.find(a=>a.result.win)??null}
  })
}
export async function search(verify=false){
  const {data,plan,dir,key}=setup()
  const closed=verify||existsSync(join(dir,'summary.json')),done=closed?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,closed)
    const jobs=plan.tasks.map((_,j)=>({key,j,dir,verify:closed}))
    console.log(JSON.stringify({key,n:jobs.length,width:plan.tasks.map(t=>t.menu.length)}))
    const rows=await batch(url,tag,jobs,null,Number(process.env.TIDELINE_THREADS||4))
    const trials=rows.flatMap(t=>t.paid)
    const summary={key,hash:digest(rows),games:trials.length,distinct:trials.filter(t=>!t.duplicate).length,
      changed:trials.filter(t=>t.changed).length,commands:trials.reduce((n,t)=>n+t.result.actions,0),
      events:trials.filter(t=>t.interventions.length).length,timeout:trials.filter(t=>t.result.timeout).length,
      added:rows.filter(t=>t.best).map(id),pending:rows.filter(t=>!t.best).map(id)}
    write(dir,'rows',rows,closed)
    write(dir,'summary',summary,closed)
    console.log(JSON.stringify(summary))
    for(const [j,t] of rows.entries())for(const a of t.paid)if(a.result.win)
      record(data.rows.find(x=>id(x)===id(t)),plan.tasks[j],a,'inlet-volley','volley')
    const book=saveBook({...data,plan:{...data.plan,volley:key,volleyHash:summary.hash}},verify)
    console.log(JSON.stringify(book))
  }finally{done()}
}
if(import.meta.main&&isMainThread)await search(process.argv.includes('--verify'))
