// Incremental, interruptible optimizer. Run ONLY the branch that the
// scheduler requested, under a physical game-command limit. An exhausted
// budget cannot label an unfinished episode as a victory or a defeat.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {packed,compress,version} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {open,play} from './mistvale-v138-ffa.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {adaptiveDriver} from './mistvale-evolution-adaptive-driver.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {check} from './mistvale-evolution-rendezvous-play.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {council} from './mistvale-evolution-council-policy.mjs'
import {home,blocks,setup,input,parent,original} from './mistvale-evolution-council-games.mjs'
import {loadPrevious,first} from './mistvale-evolution-council-cycle.mjs'
import {prospect} from './mistvale-evolution-council-opening.mjs'
import {opening,replay,schedule,tally} from './mistvale-evolution-council-schedule.mjs'

const revision=version([import.meta.url,'mistvale-v138-ffa.mjs',...['council-policy','council-opening',
  'council-cycle','council-schedule','council-games','council-response','adaptive-driver','fork-play',
  'known-forts','rank-cache','runtime','rendezvous-play'].map(n=>'mistvale-evolution-'+n+'.mjs')])
const id=q=>q.i+'-'+q.seat

export function bounded(g,players,n,trace){
  assert.ok(Number.isSafeInteger(n)&&n>0&&trace.length===0)
  const exhausted=Symbol('budget')
  const act=g.act
  g.act=function(a){
    act.call(g,a)
    if(trace.length===n&&g.s.phase==='playing')throw exhausted
  }
  try{return play(g,players,undefined,(v,k,a)=>trace.push([k,v.round,a]))}
  catch(error){if(error!==exhausted)throw error;return null}
  finally{g.act=act}
}
function branch(M,source,intent,alert,n){
  const {proof:{row,pool},env}=source,{config,seat,rival}=row,g=open(config)
  assert.equal(rival,'v1312')
  const uninstall=installKnownForts(M)
  try{
    const terrain=digest(M.mapOf(g.view()).tiles),combat=g.s.rng=g.s.rng>>>0
    assert.equal(row.terrain,terrain)
    const view=g.view,trace=[],events=[],decisions=[]
    g.view=()=>{const v=view();v.config.seed=0;return v}
    const players=config.races.map((_,k)=>{
      const memory={}
      if(k!==seat)return v=>M.v1312Turn(v,{...M.v1312Model,memory})
      const model={memory,weights:pool.champion}
      const ctx={fallback:(v,decide)=>adaptiveDriver(M,M.v1313Turn,v,model,decide),
        notify:t=>events.push({offset:trace.length,...t})}
      return council(M,parent(ctx,env.config.policy),{intent,adopt:true,alert},
        t=>decisions.push({...t,offset:trace.length}))
    })
    const result=bounded(g,players,n,trace)
    return {data:{terrain,combat,trace,events,hash:traceHash(trace),result},decisions}
  }finally{uninstall();g.dispose()}
}
export async function run({verify=false,repeat=false,index=first+1,strategy='learned',percent=25}={}){
  if(repeat)assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  assert.ok(Number.isInteger(index)&&index>first)
  assert.ok(['learned','queue','short'].includes(strategy))
  assert.ok(Number.isInteger(percent)&&percent>0&&percent<=100)
  const prior=loadPrevious(index),intent=prior.policy.intent,db=setup([index])
  const used=new Set(setup(Array.from({length:index-blocks[0]},(_,j)=>j+blocks[0])).plan.sources.flatMap(t=>t.maps))
  assert.ok(db.plan.sources[0].maps.every(m=>!used.has(m)))
  const plan={revision,index,source:db.key,history:prior.key,models:digest(prior),strategy,percent}
  const key=digest(plan),dir=join(home,'pilot',key)
  const sealed=verify||repeat||existsSync(join(dir,'summary.json'))
  const release=sealed?()=>{}:lock(dir)
  const get=input(),M=runtime()
  if(!repeat)installRankCache(M)
  try{
    write(dir,'plan',plan,sealed)
    const tasks=new Map(db.tasks.map(t=>[id(t),t]))
    const starts=db.tasks.map(t=>prospect(M,get(t),t,intent)).filter(Boolean)
    write(dir,'openings',starts,sealed)
    const limit=Math.floor(starts.reduce((n,t)=>n+t.features.parentActions,0)*percent/100)
    console.log(JSON.stringify({dir,n:starts.length,limit}))
    const parents=new Map(),links=[],wins=[]
    const result=await schedule(prior.scheduler,starts,strategy,limit,(q,left)=>{
      const t=tasks.get(id(q)),source=get(t),{base,link}=original(source)
      const {proof}=source,shared=terminal(base,t.seat)
      assert.ok(!shared.win)
      const request=digest([key,q,left,link,digest(proof)])
      const file=join(dir,'games',id(t)+'-'+q.j+'.json.gz')
      if(!existsSync(file)){
        assert.ok(!sealed)
        const output=branch(M,source,intent,q.j===1,left)
        compress(file,{request,output,hash:digest([request,output])})
      }
      const item=packed(file),{output,hash}=item,{data,decisions}=output
      assert.equal(request,item.request)
      assert.equal(hash,digest([request,output]))
      assert.equal(traceHash(data.trace),data.hash)
      assert.equal(data.combat,base.combat)
      assert.equal(data.terrain,base.terrain)
      links.push(hash)
      const actions=data.trace.length
      if(repeat&&(data.result?.winner===q.seat||!data.result||q.j))assert.deepEqual(branch(M,source,intent,q.j===1,left),output)
      if(!data.result){
        assert.equal(actions,left)
        return {actions,finished:false}
      }
      const actual=check({proof,base},data)
      if(actual.win)wins.push({i:q.i,seat:q.seat,j:q.j,hash})
      if(q.j){
        const old=parents.get(id(t))
        assert.ok(old&&!old.win)
        const d=decisions[1]
        assert.ok(d.accepted)
        assert.deepEqual({...d,accepted:false},old.decision)
        assert.equal(traceHash(data.trace.slice(0,d.offset)),old.prefix)
        return {actions,win:actual.win,finished:true}
      }
      const row={i:q.i,seat:q.seat,decisions,results:{shared,staged:actual}}
      assert.deepEqual(opening(row),q)
      const response=replay([row])(q,left)
      if(response.child){
        const d=decisions[1]
        assert.equal(d.accepted,false)
        parents.set(id(t),{decision:d,win:actual.win,prefix:traceHash(data.trace.slice(0,d.offset))})
      }
      if(links.length%10===0)console.log(JSON.stringify({done:links.length,wins:wins.length}))
      return response
    })
    const summary={key,limit,...tally(result),victories:wins,openings:digest(starts),attempts:digest(result),links}
    write(dir,'schedule',result,sealed)
    write(dir,'summary',summary,sealed)
    if(repeat)write(dir,'verified',{key,hash:digest(summary)},false)
    console.log(JSON.stringify({key,limit,...tally(result)}))
    return {dir,summary,result}
  }finally{release()}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{verify:{type:'boolean'},repeat:{type:'boolean'},
    strategy:{type:'string'},index:{type:'string'},percent:{type:'string'}}})
  await run({...v,index:Number(v.index??first+1),percent:Number(v.percent??25)})
}
