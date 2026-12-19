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
import {advance} from './mistvale-evolution-inlet-column.mjs'
import {last} from './mistvale-evolution-inlet-block.mjs'
import {metrics} from './mistvale-evolution-delta-hard-observe.mjs'
import {setup as marching} from './mistvale-evolution-inlet-march.mjs'
import {intervene} from './mistvale-evolution-inlet-exchange.mjs'
import {record,saveBook} from './mistvale-evolution-inlet-book.mjs'
const revision=version([...sources('mistvale-evolution-inlet-combine.mjs')])
const url=new URL(import.meta.url),tag='inlet-combine/'+revision
const drivers=new Map([...source,[five,brief],[six,school],[last,town]])
const prior='02fa2e7a8ae4b5eb701ba61b87681b3e626232ad39785e023b392977bcc1c06c'
export function combine(paid,menu){
  const ranked=[]
  for(const [k,a] of paid.entries()){
    if(a.duplicate)continue
    const {own}=a.report
    let removed=0
    for(const [j,event] of own.entries()){
      if(event.removed){removed++;continue}
      if(event.offset<=a.cut||event.left<=0)continue
      const score=80*removed-event.left+.2*a.report.alive
      ranked.push({a,m:menu[k],event,shots:j+1,score})
    }
  }
  const seen=new Set(),picks=[]
  for(const t of ranked.sort((a,b)=>b.score-a.score)){
    const e=t.event,id=[e.attacker,e.round,e.target,e.hp,e.left].join('/')
    if(seen.has(id))continue
    seen.add(id)
    picks.push(t)
    if(picks.length===2)break
  }
  return picks
}
export function setup(){
  const {data,plan:input,key,dir}=marching()
  assert.equal(key,prior)
  const previous=get(dir,'rows'),hash=digest(previous)
  assert.equal(hash,'0c7bbab5620e5804581f82fa76ad14ceb7807d6dcbb165ebab3809cbe6302974')
  const tasks=input.tasks.map(({map,seat,combat,seen,menu},j)=>{
    const t=previous[j]
    assert.deepEqual([map.i,seat,t.best],[t.i,t.seat,null])
    const entries=[]
    for(const {a,m,event,shots} of combine(t.paid,menu)){
      const {one,link}=verified(dir,key,map,seat,a.arm)
      assert.deepEqual([link,one.data.combat,terminal(one.data,seat)],[a.link,combat,a.result])
      const cut=event.offset,prefix=digest(one.data.trace.slice(0,cut))
      const [who,round,act]=one.data.trace[cut]
      assert.deepEqual([who,round,act.kind,act.id,act.target],[seat,event.round,'attack',event.attacker,event.target])
      for(const mode of ['pair','aim','forge'])entries.push({old:m.old,cut,prefix,basedOn:a.link,q:{march:m.q,shots,mode}})
    }
    return {map,seat,combat,menu:entries,seen:[...new Set([...seen,...t.paid.map(a=>a.result.hash)])]}
  })
  data.plan={...data.plan,march:prior,marchHash:hash}
  const plan={revision,parent:digest(data.plan),risk:data.risk,tasks,split:'search',opponent,engine:environment()}
  const branch=digest(plan)
  return {data,plan,key:branch,dir:join(home,'../inlet-combine',branch)}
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
      const driver=(P,ctx,base,note)=>intervene(P,ctx,sink=>advance(P,sink,base,
        drivers.get(old.key)(P,sink,base,note,risk,old.q),q.march),q)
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
      record(data.rows.find(x=>id(x)===id(t)),plan.tasks[j],a,'inlet-combine','combine')
    const book=saveBook({...data,plan:{...data.plan,combine:key,combineHash:summary.hash}},verify)
    console.log(JSON.stringify(book))
  }finally{done()}
}
if(import.meta.main&&isMainThread)await search(process.argv.includes('--verify'))
