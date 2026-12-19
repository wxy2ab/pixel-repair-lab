// One extra synchronized lead-turn comparison on the 14 unresolved
// seats. Keep the earlier 90-game experiment, including the one win.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {isMainThread,workerData} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {observer} from './mistvale-evolution-cairn-public.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {get,verified} from './mistvale-evolution-cairn-arena.mjs'
import {game} from './mistvale-evolution-estuary-series.mjs'
import {home,opponent,runOne} from './mistvale-evolution-tideline-base.mjs'
import {metrics} from './mistvale-evolution-delta-hard-observe.mjs'
import {root as parent,id} from './mistvale-evolution-inlet-retry.mjs'
import {drive as brief,source} from './mistvale-evolution-inlet-retry-brief.mjs'
import {drive as school,previous as five} from './mistvale-evolution-inlet-retry-school.mjs'
import {drive as town,previous as six} from './mistvale-evolution-inlet-retry-town.mjs'
import {block} from './mistvale-evolution-inlet-block-policy.mjs'
import {root,setup,last,summarize} from './mistvale-evolution-inlet-block.mjs'
const url=new URL(import.meta.url),revision=version([...sources('mistvale-evolution-inlet-block-early.mjs')])
const prior='bfc23ac17260f60bf253b2dbcf0380cac903550a2b13636d5c303aab32793e6b',tag='inlet-block-early/'+revision
const drivers=new Map([...source,[five,brief],[six,school],[last,town]])
function inputs(){
  const src=setup(),before=get(src.dir,'rows'),summary=get(src.dir,'summary'),tasks=[]
  assert.deepEqual([src.key,digest(before),summary.n],[prior,summary.hash,90])
  for(const [j,t] of before.entries()){
    const {map,seat,old,pivot,combat,seen}=src.plan.tasks[j]
    assert.deepEqual([map.i,seat,t.paid.length,old.link],[t.i,t.seat,6,t.old.link])
    const base=verified(join(parent,old.key),old.key,map,seat,old.arm).one.data
    for(const a of t.paid){
      const item=verified(src.dir,prior,map,seat,a.arm)
      assert.deepEqual([item.link,item.receipt.hash,item.one.data.combat,item.one.data.trace.slice(0,pivot.n),terminal(item.one.data,seat)],
        [a.link,a.result.hash,combat,base.trace.slice(0,pivot.n),a.result])
    }
    if(t.best)continue
    const pivotRound=base.trace[pivot.n][1]
    const at=Math.max(1,pivotRound-1)
    const cut=base.trace.findIndex(([k,r])=>k===seat&&r===at)
    assert.ok(cut>=0&&cut<pivot.n)
    const q={at,mode:'escort',shots:0}
    tasks.push({map,seat,old,q,cut,combat,prefix:digest(base.trace.slice(0,cut)),seen:[...new Set([...seen,...t.paid.map(a=>a.result.hash)])]})
  }
  assert.equal(tasks.length,14)
  const plan={prior,source:summary.hash,revision,engine:environment(),risk:src.plan.risk,opponent,split:'search',tasks}
  const key=digest(plan),dir=join(root,'early',key)
  return {dir,key,plan,before}
}
if(!isMainThread&&workerData===tag){
  const M=native()
  installKnownForts(M)
  const mask=observer(M)
  let plan,risk
  await batch(url,tag,null,({idx,dir,key,verify})=>{
    if(!plan){
      plan=get(dir,'plan')
      const src=join(home,'../cairn/fit',plan.risk)
      risk=get(src,'model')
      assert.deepEqual([digest(plan),plan.revision,digest(risk),plan.opponent],[key,revision,get(src,'summary').model,opponent])
    }
    const {map,seat,old,q,cut,prefix,combat,seen}=plan.tasks[idx],{i,index,players}=map,arm='escort-early'
    const driver=(P,ctx,base,record)=>block(P,ctx,drivers.get(old.key)(P,ctx,base,record,risk,old.q),q)
    const {one,receipt,link}=runOne(M,mask,map,seat,arm,dir,key,driver,verify,false)
    const d=one.data,report=metrics(M,map,d,seat,arm),result=terminal(d,seat)
    assert.deepEqual([d.combat,digest(d.trace.slice(0,cut)),d.repairs,receipt.n,receipt.hash,report.hash],
      [combat,prefix,[],d.trace.length,d.hash,result.hash])
    const interventions=one.orders[seat].filter(t=>t.stage==='command/block')
    for(const {offset,round,action} of interventions)assert.deepEqual(d.trace[offset],[seat,round,action])
    if(result.win)assert.equal(digest(game(M,mask,map,seat,driver)),digest(one))
    return {key,index,i,players,seat,arm,q,link,prior:old.link,report,result,prefix,cut,
      duplicate:seen.includes(result.hash),changed:result.hash!==old.result.hash,interventions,
      file:'early/'+key+'/games/'+[i,seat,arm].join('-')+'.json.gz'}
  })
}
if(import.meta.main&&isMainThread){
  const {dir,key,plan,before}=inputs()
  const closed=process.argv.includes('--verify')||existsSync(join(dir,'summary.json')),release=closed?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,closed)
    console.log({key,n:plan.tasks.length})
    const games=await batch(url,tag,plan.tasks.map((_,idx)=>({idx,dir,key,verify:closed})),null,3)
    const rows=before.map(t=>{
      if(t.best)return t
      const a=games.find(g=>id(g)===id(t))
      return {...t,paid:[...t.paid,a],best:a.result.win?a:null}
    })
    const winners=rows.filter(t=>t.best),pending=rows.filter(t=>!t.best)
    const subset=rows.filter(t=>t.paid.length===7)
    const measure=f=>summarize(subset.map(t=>({...t,paid:t.paid.filter(f)})))
    const summary={key,prior,hash:digest(rows),...summarize(rows),early:measure(a=>a.key===key),late:measure(a=>a.arm==='guard-escort'),
      solved:winners.length,added:winners.filter(t=>t.best.key===key).map(id),pending:pending.map(id),repairs:0}
    for(const [k,v] of Object.entries({rows,winners,pending,summary}))write(dir,k,v,closed)
    console.log(JSON.stringify(summary))
  }finally{release()}
}
