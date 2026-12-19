// Content-addressed direct play. Confirmation starts a fresh worker with
// the same visibility rules but without the training rank cache.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {isMainThread,workerData} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {open,play} from './mistvale-v138-ffa.mjs'
import {batch} from './mistvale-parallel.mjs'
import {compress,packed,version} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {core,quality} from './mistvale-evolution-campaign-trials.mjs'
import {playRules} from './mistvale-evolution-reactive-play.mjs'
import {adaptiveDriver} from './mistvale-evolution-adaptive-driver.mjs'
import {arms} from './mistvale-evolution-relay-policy.mjs'
import {support} from './mistvale-evolution-routing-buff.mjs'
import {decide,pick} from './mistvale-evolution-portfolio-policy.mjs'

const tag='portfolio-games/'
function setup(){
  const {shared,source}=core()
  const files=['portfolio-games','portfolio-policy','routing-buff','relay-policy','relay-tactics',
    'known-forts','rank-cache'].map(n=>'mistvale-evolution-'+n+'.mjs')
  return {shared,key:digest([source,shared,version(files)])}
}
const file=(folder,job)=>join(folder,'games',digest(job)+'.json.gz')
const object=x=>x&&typeof x==='object'&&!Array.isArray(x)
function ticket(key,{proof,id,spec}){
  assert.ok(typeof id==='string'&&id.length||Number.isSafeInteger(id),'Missing portfolio ID')
  assert.ok(object(proof?.pool?.champion)&&object(proof?.row?.config),'Invalid game proof')
  const {config,seat}=proof.row
  assert.ok(Number.isInteger(seat)&&seat>=0&&seat<config.races.length,'Invalid physical seat')
  assert.ok(object(spec?.program)&&arms.includes(spec.program.base)&&object(spec.patches)&&
    [...Object.values(spec.program),...Object.values(spec.patches)].every(v=>arms.includes(v)),
    'Invalid portfolio policy')
  assert.ok(['off','all','active'].includes(spec.support),'Invalid support mode')
  return {key,input:digest(proof),id,spec}
}

// Exactly the stream-zero playRules setup. The decorator belongs to the
// tested seat alone. Neither the engine nor the opponents are monkey-patched.
function assisted(M,{row,pool},mode,select,observe){
  const {config,seat,rival}=row
  const game=open(config)
  try{
    const combat=game.s.rng=game.s.rng>>>0
    const terrain=digest(M.mapOf(game.view()).tiles)
    const view=game.view
    game.view=()=>{
      const v=view()
      v.config.seed=0
      return v
    }
    const players=config.races.map((_,k)=>{
      const memory={}
      if(k!==seat){
        if(rival==='champion'||rival==='previous')return v=>M.v1313Turn(v,{memory,weights:pool[rival]})
        return v=>M[rival+'Turn'](v,{...M[rival+'Model'],memory})
      }
      const model={memory,weights:{...pool.champion,support:{quiet:mode==='all'}}}
      const previous=(s,p)=>adaptiveDriver(M,M.v1313Turn,s,p,select)
      return v=>support(M,previous,v,model,observe)
    })
    const trace=[]
    const result=play(game,players,undefined,(v,k,a)=>trace.push([k,v.round,a]))
    return {result,win:result.winner===seat,hash:traceHash(trace),combat,terrain,trace}
  }finally{game.dispose()}
}

function simulate(M,shared,proof,spec){
  const events=[],casts=[]
  const select=decide(shared,spec,events)
  function checked(kind,plans,natural=0){
    const choice=select(kind,plans,natural)
    assert.ok(Number.isInteger(choice)&&choice>=0&&choice<plans.length,'Invalid portfolio vote')
    return choice
  }
  const {result,win,hash,combat,terrain,trace}=spec.support==='off'?
    playRules(proof,0,checked):assisted(M,proof,spec.support,checked,t=>casts.push(t))
  return {result,win,hash,combat,terrain,trace,events,casts}
}

function inspect(proof,job,{data,link}){
  assert.equal(digest([job,data]),link,'Changed portfolio trajectory')
  const {id,spec}=job,{seat,config}=proof.row
  const {result,win,hash,combat,terrain,trace,events,casts}=data
  if(proof.row.terrain!==undefined)assert.equal(terrain,proof.row.terrain,'Terrain mismatch')
  assert.equal(traceHash(trace),hash,'Command hash mismatch')
  assert.equal(win,result.winner===seat)
  assert.ok(events.every(e=>e.choice===pick(spec,e)),'Inconsistent portfolio vote')
  if(spec.support==='off')assert.equal(casts.length,0)
  let cursor=0
  for(const {round,quiet,action} of casts){
    assert.ok(action.kind==='skill'&&(!quiet||spec.support==='all'))
    while(cursor<trace.length){
      const [actor,r,a]=trace[cursor]
      if(actor===seat&&r===round&&a.kind==='skill'&&digest(a)===digest(action))break
      cursor++
    }
    assert.ok(cursor++<trace.length,'Cast missing from own commands')
  }
  return {id,spec,program:spec.program,win,link,hash,combat,rounds:result.rounds,
    losses:result.losses[seat],actions:trace.length,timeout:result.reason==='timeout',
    events,...quality(result,trace,seat),casts:casts.length}
}

if(!isMainThread&&workerData?.startsWith?.(tag)){
  const {key,shared}=setup(),M=runtime()
  const replay=workerData===tag+'replay/'+key
  installKnownForts(M)
  if(!replay)installRankCache(M)
  await batch(new URL(import.meta.url),tag+(replay?'replay/':'run/')+key,null,({folder,proof,job,expected})=>{
    assert.deepEqual(ticket(key,{proof,id:job.id,spec:job.spec}),job)
    const data=simulate(M,shared,proof,job.spec)
    const link=digest([job,data])
    if(replay)assert.equal(link,expected,'Independent replay differs for '+job.id)
    else{
      inspect(proof,job,{data,link})
      const path=file(folder,job)
      assert.ok(!existsSync(path),'Unexpected portfolio overwrite')
      compress(path,{data,link})
    }
    return link
  })
}

export async function run(folder,jobs,{threads=5,verify=false,replay=false}={}){
  assert.ok(isMainThread&&Number.isSafeInteger(threads)&&threads>=1&&threads<=16,'Invalid thread count')
  assert.ok(typeof folder==='string'&&folder.length&&Array.isArray(jobs))
  if(!jobs.length)return []
  const {key}=setup()
  const unique=new Map()
  const requested=jobs.map(item=>{
    const job=ticket(key,item),path=file(folder,job)
    if(!unique.has(path))unique.set(path,{folder,proof:item.proof,job})
    return path
  })
  const missing=[...unique].filter(([path])=>!existsSync(path)).map(([,t])=>t)
  if(missing.length){
    assert.ok(!verify&&!replay,'Missing portfolio trajectory')
    await batch(new URL(import.meta.url),tag+'run/'+key,missing,null,threads)
  }
  const results=new Map()
  for(const [path,{proof,job}] of unique)results.set(path,inspect(proof,job,packed(path)))
  if(replay){
    // Validate every archive before scheduling any independent rerun.
    const tasks=[...unique].map(([path,t])=>({...t,expected:results.get(path).link}))
    await batch(new URL(import.meta.url),tag+'replay/'+key,tasks,null,threads)
  }
  return requested.map(path=>results.get(path))
}
