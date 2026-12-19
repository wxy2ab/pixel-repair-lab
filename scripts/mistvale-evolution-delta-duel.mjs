// Prospective replication of the unexpected two-player development result.
// Independent dev batches. Reuse the exact frozen model and original arena.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {workerData,isMainThread} from 'node:worker_threads'
import {get} from './mistvale-evolution-pivot-source.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {version,packed,compress,environment} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {native,game,check,control,home as previous} from './mistvale-evolution-delta-control.mjs'
import {home,inspect} from './mistvale-evolution-delta-games.mjs'
import {boards} from './mistvale-evolution-rank-boards.mjs'
import {policy} from './mistvale-evolution-delta-policy.mjs'
import {makeSelect} from './mistvale-evolution-delta-select.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {table} from './mistvale-evolution-toll-archive.mjs'
const url=new URL(import.meta.url)
const revision=version([url.href,...['delta-control','delta-games','delta-select','delta-policy','rank-boards',
  'fork-play','campaign-stats','toll-archive'].map(n=>'mistvale-evolution-'+n+'.mjs')])
const tag='delta-duel/'+revision
const frozen='23a16d12ab175d13f01292c604f8f49c41aa167a3049ae4767201feefa8b0c8f'
const indices=Array.from({length:60},(_,j)=>14655+j)
const protocol={primary:'adaptive vs base; every open leader duel; timeout non-win',
  diagnostics:'R4 fixed with the identical opener vs R5 continuation. Bootstrap by terrain.',
  split:'dev',indices,stream:0,controller:'truce(base)'}
export function setup(){
  const src=join(home,'intensive',frozen)
  const p=get(src,'plan'),model=get(src,'model'),weights=get(src,'weights')
  assert.deepEqual([digest(p),digest(model),digest(weights)],[frozen,p.model,p.weights])
  const prev=get(previous,'manifest'),excluded=get(previous,'excluded')
  assert.equal(prev.history,digest(excluded))
  assert.equal(prev.engine,environment())
  const seen=new Set([...excluded,...prev.maps.map(t=>t.terrain)])
  const seeds=new Set(prev.maps.map(t=>t.config.seed))
  const inputs=[],maps=[]
  for(const index of indices){
    assert.ok(!existsSync(join(home,'../routing/dev/batch-'+index)))
    const b=boards(index,{worker:true})
    inputs.push([index,b.hash])
    for(const t of b.tasks.filter(t=>t.players===2&&!t.seat)){
      const {row}=b.load(t),{config,i,terrain}=row
      assert.equal(row.split,'dev')
      if(config.victory!=='leaders'||config.townLimits?.actions)continue
      assert.ok(!seen.has(terrain)&&!seeds.has(config.seed))
      assert.ok(config.seed>=0x80000000&&config.seed<0xc0000000)
      seen.add(terrain);seeds.add(config.seed)
      maps.push({index,i,terrain,config,players:2,seats:[0,1]})
    }
    assert.equal(maps.filter(t=>t.index===index).length,2)
  }
  const plan={revision,frozen,protocol,inputs,model:p.model,weights:p.weights,maps,
    engine:environment(),parent:digest(prev),exclusion:prev.history}
  const key=digest(plan),dir=join(home,'duels',key)
  return {plan,key,dir,model,weights,maps}
}
if(!isMainThread&&workerData===tag){
  const M=native()
  installKnownForts(M)
  let weights,model
  await batch(url,tag,null,({key,dir,map,verify})=>{
    if(!weights){
      const p=get(dir,'plan')
      weights=get(dir,'weights');model=get(dir,'model')
      assert.deepEqual([digest(weights),digest(model),digest(p),revision],[p.weights,p.model,key,p.revision])
    }
    const play=(seat,k)=>{
      const path=join(dir,'games',[map.i,seat??'both',k].join('-')+'.json.gz'),request=digest([key,map,seat,k])
      const select=k==='fixed'?{...model,continue:null}:model
      const run=()=>game(M,weights,map,seat,seat===null?null:(M,ctx,spec,record)=>
        policy(M,ctx,control(M,ctx,spec),record,makeSelect(select)))
      const fresh=!existsSync(path)
      if(fresh){
        assert.ok(!verify)
        const one=run(),receipt=check(M,map,one,seat)
        compress(path,{request,one,receipt,link:digest([request,one,receipt])})
      }
      const {one,receipt,link,request:r}=packed(path)
      assert.deepEqual([r,link,one.data.terrain],[request,digest([request,one,receipt]),map.terrain])
      if(!fresh)assert.deepEqual(check(M,map,one,seat),receipt)
      if(verify)assert.equal(digest(run()),digest(one))
      return {one,link}
    }
    const {i,index,players,config}=map,base=play(null,'base'),b=base.one.data
    return map.seats.map(seat=>{
      const active=play(seat,'adaptive'),d=active.one.data,plans=inspect(active.one,seat).plans
      const first=plans[0]?.name??'base',choice=plans.at(-1)?.name??'base'
      const fixed=first===choice?active:play(seat,'fixed')
      const offset=b.trace.findIndex(([s,r])=>s===seat&&r>=4)
      for(const g of [active,fixed]){
        assert.equal(b.combat,g.one.data.combat)
        if(offset<0)assert.equal(b.hash,g.one.data.hash)
        else assert.equal(digest(b.trace.slice(0,offset)),digest(g.one.data.trace.slice(0,offset)))
      }
      if(fixed!==active){
        const ref=inspect(fixed.one,seat).plans
        assert.equal(ref[1].prefix,plans[1].prefix)
        assert.equal(plans[1].x.round,5)
        assert.ok(ref.every(t=>t.name===first))
      }
      const all={base,fixed,adaptive:active}
      const results=Object.fromEntries(Object.entries(all).map(([k,g])=>[k,terminal(g.one.data,seat)]))
      const links=Object.fromEntries(Object.entries(all).map(([k,g])=>[k,g.link]))
      const repairs=d.repairs.length+(seat===0?b.repairs.length:0)+(fixed===active?0:fixed.one.data.repairs.length)
      return {i,index,players,seat,first,choice,fog:config.fog,mode:config.mode,links,results,repairs}
    })
  })
}
export async function run(verify=false){
  const {key,dir,model,weights,plan,maps}=setup()
  const closed=verify||existsSync(join(dir,'summary.json')),release=closed?()=>{}:lock(dir)
  try{
    for(const [k,v] of Object.entries({plan,model,weights}))write(dir,k,v,closed)
    console.log(JSON.stringify({key,maps:maps.length,model:plan.model}))
    const jobs=maps.map(map=>({map,dir,key,verify:closed}))
    const rows=(await batch(url,tag,jobs,null,Number(process.env.DELTA_THREADS||4))).flat()
    assert.deepEqual(rows.map(t=>[t.i,t.seat]),maps.flatMap(t=>t.seats.map(s=>[t.i,s])))
    const names=['base','fixed','adaptive']
    const cv=[['batch','map','seat','fog','mode','initial','final',...names.flatMap(a=>[a+'_win',a+'_timeout',a+'_hash'])]]
    for(const t of rows)cv.push([t.index,t.i,t.seat,t.fog,t.mode,t.first,t.choice,...names.flatMap(k=>{
      const r=t.results[k]
      return [+r.win,+r.timeout,r.hash]
    })])
    const summary={key,hash:digest(rows),switched:rows.filter(t=>t.first!==t.choice).length,
      repairs:rows.reduce((s,t)=>s+t.repairs,0),csv:table(dir,'paired',cv,closed),...report(rows,names)}
    write(dir,'rows',rows,closed)
    write(dir,'summary',summary,closed)
    console.log(JSON.stringify({key,switched:summary.switched,repairs:summary.repairs,...summary.all}))
  }finally{release()}
}
if(import.meta.main&&isMainThread)await run(process.argv.includes('--verify'))
