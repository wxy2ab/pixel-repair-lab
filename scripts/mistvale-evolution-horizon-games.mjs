// Every branch starts from the opening and runs every player to terminal.
// A read-only replay detects programs that would never replace an action.
// Those programs inherit the control outcome, including losses and timeouts.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {workerData,isMainThread} from 'node:worker_threads'
import {open,play} from './mistvale-v138-ffa.mjs'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {root,version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {source,scan} from './mistvale-evolution-fork-source.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {opening,proposal,horizonTurn,situation} from './mistvale-evolution-horizon-policy.mjs'

export const arms=['line','hire','hold','support','growth','reserve','escort']
const tag='horizon-games/'
export const revision=version([import.meta.url,...['horizon-policy','horizon-spend','horizon-position',
  'adaptive-driver','observe-budget','observe-space','fork-hero','fork-formation','fork-source',
  'fork-play','known-forts','rank-cache'].map(k=>'mistvale-evolution-'+k+'.mjs')])
export const home=join(root,'training/mistvale/evolution/horizon',revision)
export function setup(worker=false){
  const sources=[0,1].map(j=>source('search-'+j,{worker}))
  const tasks=sources.flatMap(s=>s.tasks)
  assert.equal(tasks.length,216)
  const plan={revision,sources:sources.map(s=>s.key),arms,tasks}
  function get(task){return sources[Math.floor(task.i/36)].load(task)}
  return {get,plan,key:digest(plan)}
}

export function probe(M,record){
  const offers={}
  let first=null
  scan(record,({round,offset,action,view})=>{
    if(!view.units.some(u=>u.type==='leader'&&!u.side&&u.hp>0))return
    if(!first){
      if(!opening(M,view,action))return
      first={round,offset,original:action,x:situation(M,view)}
    }
    for(const arm of arms){
      if(offers[arm])continue
      const p=proposal(M,view,action,arm,0)
      if(p)offers[arm]={round,offset,original:action,...p}
    }
  },['economy','hireHero','move','recruit'])
  return {first,offers}
}

export function direct(M,{row,pool},gate,stream=0){
  const {config,seat,rival}=row
  assert.equal(rival,'v1312')
  const game=open(config)
  try{
    const combat=game.s.rng=(game.s.rng+Math.imul(stream,0x9e3779b9))>>>0
    const terrain=digest(M.mapOf(game.view()).tiles)
    assert.equal(terrain,row.terrain)
    const view=game.view
    game.view=()=>{const v=view();v.config.seed=0;return v}
    const trace=[],events=[]
    const players=config.races.map((_,k)=>{
      const memory={}
      if(k!==seat)return v=>M.v1312Turn(v,{...M.v1312Model,memory})
      const model={memory,weights:pool.champion}
      return v=>horizonTurn(M,M.v1313Turn,v,model,gate,e=>events.push({offset:trace.length,...e}))
    })
    const result=play(game,players,undefined,(v,k,a)=>trace.push([k,v.round,a]))
    return {combat,terrain,events,trace,hash:traceHash(trace),result}
  }finally{game.dispose()}
}

export function validate(base,seat,arm,{first,offers},data){
  assert.equal(data.terrain,base.terrain)
  assert.equal(data.combat,base.combat)
  const [opening,...changes]=data.events
  if(first)assert.deepEqual(opening,{kind:'plan',arm,...first})
  else assert.equal(opening,undefined)
  const firstChange=offers[arm]
  if(firstChange){
    assert.deepEqual(changes[0],{kind:'edit',arm,...firstChange})
    const j=firstChange.offset
    assert.equal(traceHash(base.trace.slice(0,j)),traceHash(data.trace.slice(0,j)))
    assert.deepEqual(base.trace[j],[seat,firstChange.round,firstChange.original])
  }else{
    assert.equal(changes.length,0)
    assert.equal(data.hash,base.hash)
    assert.deepEqual(data.result,base.result)
  }
  assert.ok(changes.length<=3)
  for(const [i,t] of changes.entries()){
    assert.equal(t.arm,arm)
    assert.equal(t.kind,'edit')
    assert.ok(!i||changes[i-1].round<t.round&&changes[i-1].offset<t.offset)
    assert.ok(t.round-changes[0].round<5)
    assert.notDeepEqual(t.original,t.action)
    assert.deepEqual(data.trace[t.offset],[seat,t.round,t.action])
  }
  return {...terminal(data,seat),changes}
}

function trial(env,M,task,locked,replay){
  const record=env.get(task),{base,proof}=record
  const observed=probe(M,record)
  const original=terminal(base,task.seat),results={}
  for(const arm of arms){
    const run=()=>direct(M,proof,{version:4,tree:{arm}})
    if(!observed.offers[arm]){
      if(replay)validate(base,task.seat,arm,observed,run())
      results[arm]={...original,changes:[]}
      continue
    }
    const input=digest([env.key,task,base.hash,arm])
    const file=join(home,'games',input+'.json.gz')
    if(!existsSync(file)){
      assert.ok(!locked&&!replay,'Missing game in sealed rotation')
      const data=run()
      validate(base,task.seat,arm,observed,data)
      compress(file,{data,link:digest([input,data])})
    }
    const {data,link}=packed(file)
    assert.equal(link,digest([input,data]))
    if(replay)assert.equal(link,digest([input,run()]))
    results[arm]={...validate(base,task.seat,arm,observed,data),input,link}
  }
  return {id:'train-'+task.i,...task,terrain:base.terrain,original,first:observed.first,results}
}

if(workerData?.startsWith?.(tag)){
  const [,key,replay]=workerData.split('/')
  const M=runtime(),env=setup(true)
  assert.equal(env.key,key)
  installKnownForts(M)
  if(!Number(replay))installRankCache(M)
  await batch(new URL(import.meta.url),workerData,null,({task,locked})=>
    trial(env,M,task,locked,!!Number(replay)))
}

export function block(j,env){
  const record=read(join(home,'block-'+j+'.json'))
  assert.equal(record.key,env.key)
  assert.equal(record.j,j)
  assert.equal(record.hash,digest(record.rows))
  assert.deepEqual(record.rows.map(({i,seat,players})=>({i,seat,players})),env.plan.tasks.slice(9*j,9*j+9))
  return record
}

export async function panel({start=0,count=24,threads=5,verify=false,replay=false}={}){
  assert.ok([start,count,threads].every(Number.isSafeInteger)&&start>=0&&count>=1&&
    start+count<=24&&threads>=1&&threads<=16)
  const env=setup(),release=verify||replay?()=>{}:lock(home)
  try{
    write(home,'plan',env.plan,verify||replay)
    console.log(JSON.stringify({home,key:env.key}))
    for(let j=start;j<start+count;j++){
      const tasks=env.plan.tasks.slice(9*j,9*j+9)
      const name='block-'+j,locked=verify||replay||existsSync(join(home,name+'.json'))
      if(locked&&!verify&&!replay){block(j,env);continue}
      const jobs=tasks.map(task=>({task,locked})).toSorted((a,b)=>b.task.players-a.task.players)
      const out=await batch(new URL(import.meta.url),tag+env.key+'/'+Number(replay),jobs,null,threads)
      const rows=tasks.map(t=>out.find(r=>r.i===t.i&&r.seat===t.seat))
      const record={j,key:env.key,rows,hash:digest(rows)}
      write(home,name,record,locked)
      const pieces=arms.map(a=>rows.map(r=>r.results[a]))
      console.log(JSON.stringify({j,base:rows.filter(t=>t.original.win).length,
        any:rows.filter(r=>r.original.win||arms.some(a=>r.results[a].win)).length,
        games:pieces.flat().filter(t=>t.changes.length).length,
        wins:Object.fromEntries(arms.map((a,i)=>[a,pieces[i].filter(t=>t.win).length]))}))
    }
  }finally{release()}
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{start:{type:'string'},count:{type:'string'},threads:{type:'string'},
    verify:{type:'boolean'},replay:{type:'boolean'}}})
  for(const k of ['start','count','threads'])if(k in v)v[k]=Number(v[k])
  await panel(v)
}
