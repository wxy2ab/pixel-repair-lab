import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {isMainThread,workerData} from 'node:worker_threads'
import {get} from './mistvale-evolution-pivot-source.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {native,game,check,control} from './mistvale-evolution-toll-eval-control.mjs'
import {data} from './mistvale-evolution-bay-data.mjs'
import {home} from './mistvale-evolution-delta-games.mjs'
import {metrics} from './mistvale-evolution-delta-hard-observe.mjs'
import {improved} from './mistvale-evolution-harbor-rerank.mjs'
import {table} from './mistvale-evolution-toll-archive.mjs'
import {execute,budget,propose,reason} from './mistvale-evolution-delta-mutate.mjs'

const url=new URL(import.meta.url)
const revision=version([url.href,...['delta-mutate','delta-policy','delta-cover','delta-equip','delta-hard-observe',
  'delta-repeat','delta-final','bay-data','fork-play','toll-eval-control','toll-archive'].map(n=>'mistvale-evolution-'+n+'.mjs')])
const tag='delta-loop/'+revision
const source='8edb872537e0d45781d24e2c3c7192ffe21672c7b3194885fb7f1e79bc022d67'
const id=t=>t.i+'/'+t.seat
export function setup(){
  const base=join(home,'complete',source),p=get(base,'plan'),rows=get(base,'rows'),s=get(base,'summary')
  assert.deepEqual([digest(p),s.key,s.hash],[source,source,digest(rows)])
  const inputs=rows.filter(t=>!t.wins.length).map(({i,index,seat,players,terrain})=>({i,index,seat,players,terrain}))
  assert.equal(digest(inputs.map(id)),s.pending)
  const origin=join(home,'repeat',p.supplement)
  const trials=get(origin,'rows'),o=get(origin,'plan'),weights=get(origin,'weights')
  assert.deepEqual([digest(o),digest(trials),digest(weights)],[p.supplement,p.supplementHash,o.weights])
  const plan={revision,source,inputs,repeat:p.supplement,weights:o.weights,budget,extra:4,split:'search',
    protocol:'Full maps. After first win keep up to four refinements within the paid cap. No dev labels.'}
  const key=digest(plan),dir=join(home,'loop',key)
  return {dir,key,plan,origin,trials,weights}
}
if(!isMainThread&&workerData===tag){
  const M=native()
  installKnownForts(M)
  let weights
  await batch(url,tag,null,({dir,key,t,map,prior,verify})=>{
    const plan=get(dir,'plan'),origin=join(home,'repeat',plan.repeat)
    const parent=get(origin,'plan')
    weights??=get(origin,'weights')
    assert.deepEqual([key,revision,digest(weights),digest(parent)],[digest(plan),plan.revision,plan.weights,plan.repeat])
    const episode=prior.map(({j,link,result})=>{
      const a=packed(join(origin,'games',[t.i,t.seat,j.name].join('-')+'.json.gz'))
      assert.deepEqual([a.link,digest([a.request,a.one,a.receipt]),a.one.data.terrain],[link,link,t.terrain])
      const q=parent.options[j.name]
      const report=metrics(M,map,a.one.data,t.seat,j.name)
      assert.equal(report.hash,result.hash)
      return {q,report,result}
    })
    assert.equal(episode.length,6)
    const paid=[],seen=new Set(episode.map(v=>v.result.hash))
    let best=null,first=null
    for(let n=0;n<plan.budget&&(first===null||n<=first+plan.extra);n++){
      const choice=propose(episode,paid),{q}=choice
      const request=digest([key,map,t,n,choice]),path=join(dir,'games',[t.i,t.seat,n].join('-')+'.json.gz')
      const play=()=>game(M,weights,map,t.seat,(M,ctx,spec,record)=>execute(M,ctx,control(M,ctx,spec),record,q))
      const fresh=!existsSync(path)
      if(fresh){
        assert.ok(!verify)
        const one=play(),receipt=check(M,map,one,t.seat)
        compress(path,{request,one,receipt,link:digest([request,one,receipt])})
      }
      const {one,receipt,link,request:ref}=packed(path)
      assert.deepEqual([request,link,one.data.terrain,one.data.combat],[ref,digest([request,one,receipt]),t.terrain,prior[0].j.combat])
      if(!fresh)assert.deepEqual(check(M,map,one,t.seat),receipt)
      const result=terminal(one.data,t.seat)
      const report=metrics(M,map,one.data,t.seat,'loop-'+n)
      assert.equal(report.hash,result.hash)
      const better=result.win&&(!best||improved(best,result))
      if(result.win){
        assert.equal(digest(play()),digest(one))
        first??=n
        if(better)best=result
      }
      paid.push({...choice,n,report,result,link,better,duplicate:seen.has(result.hash),repairs:one.data.repairs.length})
      seen.add(result.hash)
    }
    const row={...t,first,best,paid}
    write(dir,'seat-'+t.i+'-'+t.seat,row,verify)
    return row
  })
}
export async function run(verify=false){
  const {dir,key,plan,trials}=setup()
  const closed=verify||existsSync(join(dir,'summary.json')),release=closed?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,closed)
    const cache=new Map(),jobs=plan.inputs.map(t=>{
      if(!cache.has(t.index))cache.set(t.index,data(t.index))
      const map=cache.get(t.index).maps.find(m=>m.i===t.i)
      assert.equal(map.terrain,t.terrain)
      return {dir,key,t,map,prior:trials.filter(v=>id(v.j)===id(t)),verify:closed}
    })
    console.log(JSON.stringify({key,n:jobs.length,budget}))
    const rows=await batch(url,tag,jobs,null,Number(process.env.DELTA_THREADS||5))
    assert.deepEqual(rows.map(id),plan.inputs.map(id))
    const pending=rows.filter(t=>!t.best).map(id)
    const csv=[['batch','map','seat','attempt','reason','parent','exploring','collision','opener','start','first','next','delay',
      'contact','kills','alive','won','timeout','rounds','losses','improved','duplicate_in_loop','hash','link']]
    for(const t of rows)for(const u of t.paid){
      const {q,report:r,result:v}=u
      csv.push([t.index,t.i,t.seat,u.n+1,u.mode,u.source,+u.explore,+u.collision,q.arm,q.start,q.first,q.next,q.delay,
        reason(r),r.kills,r.alive,+v.win,+v.timeout,v.rounds,v.losses,+u.better,+u.duplicate,v.hash,u.link])
    }
    const paid=rows.flatMap(t=>t.paid)
    const summary={key,hash:digest(rows),pending:digest(pending),n:paid.length,
      wins:paid.filter(t=>t.result.win).length,repairs:paid.reduce((n,t)=>n+t.repairs,0),
      added:rows.filter(t=>t.best).map(id),csv:table(dir,'trials',csv,closed)}
    for(const [k,v] of Object.entries({rows,pending,summary}))write(dir,k,v,closed)
    console.log(JSON.stringify(summary))
  }finally{release()}
}
if(import.meta.main&&isMainThread)await run(process.argv.includes('--verify'))
