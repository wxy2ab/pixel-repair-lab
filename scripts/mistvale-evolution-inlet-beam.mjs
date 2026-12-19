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
import {block} from './mistvale-evolution-inlet-block-policy.mjs'
import {last} from './mistvale-evolution-inlet-block.mjs'
import {metrics} from './mistvale-evolution-delta-hard-observe.mjs'
import {extend} from './mistvale-evolution-inlet-lineage.mjs'
import {record,saveBook} from './mistvale-evolution-inlet-book.mjs'
import {seeds,windows,proposals,variations} from './mistvale-evolution-inlet-prefix.mjs'
const revision=version([...sources('mistvale-evolution-inlet-beam.mjs')])
const url=new URL(import.meta.url),tag='inlet-beam/'+revision
const drivers=new Map([...source,[five,brief],[six,school],[last,town]])
export function setup(){
  const data=extend()
  const tasks=data.tasks.map(({map,seat,options,defended,seen,combat})=>{
    const oldSeeds=seeds(options,defended[0].prior)
    const starts=oldSeeds.map(old=>{
      assert.ok(drivers.has(old.key))
      const {one,link}=verified(join(parent,old.key),old.key,map,seat,old.arm)
      assert.deepEqual([link,one.data.combat,terminal(one.data,seat)],[old.link,combat,old.result])
      return {old,windows:windows(old,one.data.trace)}
    })
    const menu=proposals(starts)
    assert.ok(menu.length,'No distinct prefix for '+map.i)
    return {map,seat,combat,menu,seen:[...new Set([...seen,...options.concat(defended).map(a=>a.result.hash)])]}
  })
  const plan={revision,parent:digest(data.plan),risk:data.risk,tasks,split:'search',opponent,engine:environment()}
  const key=digest(plan),dir=join(home,'../inlet-beam',key)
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
      const driver=(P,ctx,base,note)=>block(P,ctx,drivers.get(old.key)(P,ctx,base,note,risk,old.q),q)
      const {one,receipt,link}=runOne(M,mask,map,seat,arm,dir,key,driver,verify,false)
      const d=one.data,result=terminal(d,seat),report=metrics(M,map,d,seat,arm)
      assert.deepEqual([digest(d.trace.slice(0,cut)),d.combat,d.repairs,receipt.n,receipt.hash,report.hash],
        [prefix,combat,[],d.trace.length,d.hash,result.hash])
      const interventions=one.orders[seat].filter(t=>t.stage==='command/block')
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
    for(const entry of menu)if(attempt(entry))break
    if(!paid.at(-1).result.win)for(const entry of variations(paid,menu))if(attempt(entry))break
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
      variations:trials.filter(t=>t.basedOn).length,timeout:trials.filter(t=>t.result.timeout).length,
      added:rows.filter(t=>t.best).map(id),pending:rows.filter(t=>!t.best).map(id)}
    write(dir,'rows',rows,closed)
    write(dir,'summary',summary,closed)
    console.log(JSON.stringify(summary))
    for(const [j,t] of rows.entries())if(t.best)
      record(data.rows.find(x=>id(x)===id(t)),plan.tasks[j],t.best,'inlet-beam','beam')
    const book=saveBook({...data,plan:{...data.plan,beam:key,result:summary.hash}},verify)
    console.log(JSON.stringify(book))
  }finally{done()}
}
if(import.meta.main&&isMainThread)await search(process.argv.includes('--verify'))
