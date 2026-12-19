// Run a fixed command budget from completed staged games, without
// loading counterfactual labels or requiring exhaustive alternatives.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {adaptiveDriver} from './mistvale-evolution-adaptive-driver.mjs'
import {bounded} from './mistvale-evolution-council-pilot.mjs'
import {input,parent} from './mistvale-evolution-council-games.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {check} from './mistvale-evolution-rendezvous-play.mjs'
import {circuit} from './mistvale-evolution-circuit-policy.mjs'
import {rules,proposal as contact,boundary} from './mistvale-evolution-circuit-games.mjs'
import {compass} from './mistvale-evolution-compass-policy.mjs'
import {home,dependencies,setup,original,proposal as rear,prefix} from './mistvale-evolution-compass-games.mjs'
import {frozen,name,context,optimize,replay,load} from './mistvale-evolution-compass-repertoire.mjs'

const revision=version([import.meta.url,'mistvale-v138-ffa.mjs',...[...dependencies,'compass-games',
  'compass-repertoire','circuit-policy','circuit-games','council-games','council-pilot',
  'adaptive-driver'].map(n=>'mistvale-evolution-'+n+'.mjs')])

function play(M,{proof,env},model,arm,n){
  const {row,pool}=proof,{config,seat}=row,g=open(config),undo=installKnownForts(M)
  try{
    const terrain=digest(M.mapOf(g.view()).tiles),combat=g.s.rng=g.s.rng>>>0
    const trace=[],events=[],view=g.view
    g.view=()=>{const v=view();v.config.seed=0;return v}
    const players=config.races.map((_,k)=>{
      const memory={}
      if(k!==seat)return v=>M.v1312Turn(v,{...M.v1312Model,memory})
      const weights={memory,weights:pool.champion}
      const ctx=parent({fallback:(v,f)=>adaptiveDriver(M,M.v1313Turn,v,weights,f),
        notify:t=>events.push({offset:trace.length,...t})},env.config.policy)
      return arm==='safer'?circuit(M,ctx,model):compass(M,ctx,{intent:model.intent,rule:arm})
    })
    const result=bounded(g,players,n,trace)
    return {terrain,combat,trace,events,hash:traceHash(trace),result}
  }finally{undo();g.dispose()}
}
export function validate({proof},base,data,decision,arm,left){
  assert.equal(data.terrain,base.terrain)
  assert.equal(data.combat,base.combat)
  assert.equal(traceHash(data.trace),data.hash)
  const {seat}=proof.row,actions=data.trace.length
  if(actions<=decision.offset){
    assert.equal(data.result,null)
    assert.equal(data.hash,traceHash(base.trace.slice(0,actions)))
  }else if(arm==='safer')boundary(base,data,decision,seat)
  else prefix(base,data,seat,decision)
  if(!data.result){
    assert.equal(actions,left)
    return {actions,finished:false,win:false}
  }
  const result=check({proof,base},data)
  return {actions,finished:true,win:result.win}
}
export async function withRanking(engine,enabled,work){
  const cache=enabled?installRankCache(engine):null
  try{return await work()}
  finally{cache?.uninstall()}
}
export async function run({index=11,mode='adaptive',budget=25000,verify=false,repeat=false,compare=false}={}){
  const M=runtime()
  return withRanking(M,!repeat,()=>trial(M,{index,mode,budget,verify,repeat,compare}))
}
async function trial(M,{index,mode,budget,verify,repeat,compare}){
  if(repeat)assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const prior=frozen(index-1),db=setup(index),{model,maps}=rules(index)
  assert.ok(db.plan.maps.every(k=>!prior.maps.includes(k)&&!maps.includes(k)))
  const plan={revision,index,prior:prior.key,base:db.key,rule:digest(model),mode,budget}
  const key=digest(plan),dir=join(home,'pilot',key)
  const sealed=verify||repeat||existsSync(join(dir,'summary.json'))
  const release=sealed?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,sealed)
    const get=input(),tasks=new Map(),starts=[]
    for(const task of db.tasks){
      const {t,r}=task
      if(r.results.staged.win)continue
      const source=get(t),base=original(task,source),{proof}=source
      const a=contact(M,proof,base,model),b=rear(M,proof,base)
      const start=context(r,packed(t.file).log,a,b)
      if(!start)continue
      starts.push(start)
      tasks.set(name(r),{task,safer:a,march:b,group:b})
    }
    write(dir,'openings',starts,sealed)
    console.log(JSON.stringify({dir,openings:starts.length,budget,stalled:prior.model.stalled}))
    const links=[]
    const result=await optimize(starts,prior.model,mode,budget,({id,arm},left)=>{
      const item=tasks.get(id),{task}=item,source=get(task.t),base=original(task,source)
      const file=join(dir,'games',id.replace('/','-')+'-'+arm+'.json.gz')
      const request=digest([key,id,arm,left,task.key,item[arm]])
      if(!existsSync(file)){
        assert.ok(!sealed)
        const data=play(M,source,model,arm,left)
        compress(file,{request,data,link:digest([request,data])})
      }
      const saved=packed(file)
      assert.equal(saved.request,request)
      assert.equal(saved.link,digest([request,saved.data]))
      if(repeat)assert.deepEqual(play(M,source,model,arm,left),saved.data)
      links.push(saved.link)
      return validate(source,base,saved.data,item[arm],arm,left)
    })
    const {log,...stats}=result
    const summary={key,...stats,victories:log.filter(t=>t.win).map(t=>[t.id,t.arm]),
      openings:digest(starts),links,hash:digest(result)}
    write(dir,'schedule',result,sealed)
    write(dir,'summary',summary,sealed)
    if(compare){
      const {rows,source}=load(index)
      assert.deepEqual(starts,rows.map(t=>t.start).filter(Boolean))
      assert.deepEqual(result,await optimize(starts,prior.model,mode,budget,replay(rows)))
      for(const {id,arm,finished} of log)if(finished){
        const file=join(dir,'games',id.replace('/','-')+'-'+arm+'.json.gz')
        assert.equal(packed(file).data.hash,rows.find(t=>t.start?.id===id).results[arm].hash)
      }
      write(dir,'comparison',{source,key,summary:digest(summary)})
    }
    if(repeat)write(dir,'verified',{key,summary:digest(summary)})
    console.log(JSON.stringify({key,...stats,victories:summary.victories}))
    return {dir,summary}
  }finally{release()}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{index:{type:'string'},mode:{type:'string'},budget:{type:'string'},
    verify:{type:'boolean'},repeat:{type:'boolean'},compare:{type:'boolean'}}})
  await run({...v,index:Number(v.index??11),budget:Number(v.budget??25000)})
}
