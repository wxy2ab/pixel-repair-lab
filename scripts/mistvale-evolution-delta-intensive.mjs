// Pre-specified mechanism probe. Force an active opener even if the
// predicted gain is negative. This is separate from the primary dev run.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {workerData,isMainThread} from 'node:worker_threads'
import {get} from './mistvale-evolution-pivot-source.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {native,game,check,load,control,setup as bank,sealed} from './mistvale-evolution-delta-control.mjs'
import {home,inspect} from './mistvale-evolution-delta-games.mjs'
import {policy} from './mistvale-evolution-delta-policy.mjs'
import {makeSelect} from './mistvale-evolution-delta-select.mjs'
import {book} from './mistvale-evolution-delta-train.mjs'
import {fit,recipes} from './mistvale-evolution-delta-fit.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {table} from './mistvale-evolution-toll-archive.mjs'
const url=new URL(import.meta.url)
const revision=version([url.href,...['delta-control','delta-train','delta-games','delta-select','delta-policy','delta-fit',
  'fork-play','campaign-stats','toll-archive'].map(n=>'mistvale-evolution-'+n+'.mjs')])
const tag='delta-active/'+revision
const labels=['base','fixed','adaptive']
const file=(dir,i,seat,k)=>join(dir,'games',[i,seat,k].join('-')+'.json.gz')
export function setup(){
  const train=book(63),db=bank('open')
  const recipe=recipes.find(q=>q.name==='wide')
  const model={...fit(train.rows,recipe,64),floor:-10,threshold:0}
  assert.equal(db.plan.weights,train.plan.weights)
  const exclusion=new Set(db.maps.map(m=>m.terrain))
  assert.ok(train.rows.every(r=>!exclusion.has(r.terrain)))
  const plan={revision,bank:db.key,train:train.key,weights:db.plan.weights,model:digest(model),
    split:'dev',recipe,protocol:'Diagnostic. Compare frozen R4 to R5 continuation with no advantage thresholds. Same unaffected games reused only for identical choices.'}
  const key=digest(plan),dir=join(home,'intensive',key)
  return {key,dir,model,plan,db}
}
if(!isMainThread&&workerData===tag){
  const M=native()
  installKnownForts(M)
  let weights,model
  await batch(url,tag,null,({key,dir,map,seat,verify})=>{
    if(!weights){
      const plan=get(dir,'plan')
      weights=get(dir,'weights');model=get(dir,'model')
      assert.deepEqual([digest(weights),digest(model),digest(plan),revision],[plan.weights,plan.model,key,plan.revision])
    }
    function play(k){
      const path=file(dir,map.i,seat,k),request=digest([key,map,seat,k])
      const format=k==='fixed'?{...model,continue:null}:model
      const playOne=()=>game(M,weights,map,seat,(M,ctx,spec,record)=>
        policy(M,ctx,control(M,ctx,spec),record,makeSelect(format)))
      const fresh=!existsSync(path)
      if(fresh){
        assert.ok(!verify)
        const one=playOne(),receipt=check(M,map,one,seat)
        compress(path,{request,one,receipt,link:digest([request,one,receipt])})
      }
      const {one,receipt,link,request:r}=packed(path)
      assert.deepEqual([r,link],[request,digest([request,one,receipt])])
      if(!fresh)assert.deepEqual(check(M,map,one,seat),receipt)
      if(verify)assert.equal(digest(playOne()),digest(one))
      return {one,link,plans:inspect(one,seat).plans}
    }
    const live=play('adaptive'),fixedSelect=makeSelect({...model,continue:null})
    const same=live.plans.every(t=>fixedSelect(t.x)===t.name)
    const fixed=same?live:play('fixed')
    if(same&&verify){
      const baseline=game(M,weights,map,seat,(M,ctx,spec,record)=>
        policy(M,ctx,control(M,ctx,spec),record,makeSelect({...model,continue:null})))
      assert.equal(digest(fixed.one),digest(baseline))
    }
    const prior=live.plans[0]?.name??'base',choice=live.plans.at(-1)?.name??'base'
    assert.equal(prior===choice,same)
    if(!same){
      assert.ok(fixed.plans.every(t=>t.name===prior))
      assert.equal(live.plans[1].x.round,5)
      assert.equal(live.plans[1].prefix,fixed.plans[1].prefix)
      assert.deepEqual(live.plans[1].x,fixed.plans[1].x)
    }
    return {i:map.i,seat,prior,choice,same,fixed:fixed.link,adaptive:live.link}
  })
}
export async function run(verify=false){
  const {key,dir,plan,model,db}=setup()
  const closed=verify||existsSync(join(dir,'entries.json')),release=closed?()=>{}:lock(dir)
  try{
    for(const [k,v] of Object.entries({plan,model,weights:db.weights}))write(dir,k,v,closed)
    const jobs=db.maps.flatMap(map=>map.seats.map(seat=>({dir,key,map,seat,verify:closed})))
    console.log(JSON.stringify({key,n:jobs.length}))
    const entries=await batch(url,tag,jobs,null,Number(process.env.DELTA_THREADS||3))
    write(dir,'entries',entries,closed)
    console.log(JSON.stringify({key,entries:digest(entries)}))
  }finally{release()}
}
export function compare(verify=false){
  const {key,dir,plan,db}=setup(),entries=get(dir,'entries')
  assert.deepEqual(get(dir,'plan'),plan)
  const stamp=sealed(db).seal
  const rows=[]
  for(const map of db.maps){
    const c=load(db,map),b=c.game.data
    const {i,index,players}=map
    for(const seat of map.seats){
      const t=entries[rows.length]
      assert.deepEqual([t.i,t.seat],[i,seat])
      const results={base:terminal(b,seat)},repairs={}
      for(const k of ['fixed','adaptive']){
        const mode=t.same?'adaptive':k
        const {request,one,receipt,link}=packed(file(dir,i,seat,mode))
        assert.deepEqual([request,link,t[k]],[digest([key,map,seat,mode]),digest([request,one,receipt]),link])
        assert.deepEqual([one.data.combat,one.data.terrain],[b.combat,b.terrain])
        const start=b.trace.findIndex(([s,r])=>s===seat&&r>=4)
        if(start<0)assert.equal(one.data.hash,b.hash)
        else assert.equal(digest(one.data.trace.slice(0,start)),digest(b.trace.slice(0,start)))
        results[k]=terminal(one.data,seat)
        repairs[k]=one.data.repairs.filter(t=>t.seat===seat).length
      }
      rows.push({...t,index,players,results,repairs})
    }
  }
  assert.equal(rows.length,216)
  const cv=[['batch','map','seat','players','initial','final',...labels.flatMap(a=>[a+'_win',a+'_timeout',a+'_hash'])]]
  for(const r of rows)cv.push([r.index,r.i,r.seat,r.players,r.prior,r.choice,...labels.flatMap(k=>{
    const t=r.results[k]
    return [+t.win,+t.timeout,t.hash]
  })])
  const summary={key,stamp,entries:digest(entries),hash:digest(rows),switched:rows.filter(t=>!t.same).length,
    repairs:rows.reduce((n,t)=>n+t.repairs.adaptive+(t.same?0:t.repairs.fixed),0),
    csv:table(dir,'paired',cv,verify),...report(rows,labels)}
  for(const [k,v] of Object.entries({rows,summary}))write(dir,k,v,verify)
  console.log(JSON.stringify({key,switched:summary.switched,repairs:summary.repairs,
    arms:summary.all.arms,change:summary.all.pairs.adaptiveVsFixed}))
  return {dir,summary,rows}
}
if(import.meta.main&&isMainThread){
  const verify=process.argv.includes('--verify')
  if(process.argv[2]==='compare')compare(verify)
  else await run(verify)
}
