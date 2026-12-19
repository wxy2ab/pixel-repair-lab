// Freeze the first pair before playing branches. The only difference
// between the two new arms is whether a post-attack guard can intervene.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {isMainThread,workerData} from 'node:worker_threads'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {empty} from './mistvale-v13-auto-search.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {open,play} from './mistvale-v138-ffa.mjs'
import {batch} from './mistvale-parallel.mjs'
import {version,root,packed,compress} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {core} from './mistvale-evolution-campaign-trials.mjs'
import {selectPolicy} from './mistvale-evolution-campaign-gate.mjs'
import {shared} from './mistvale-evolution-reactive-format.mjs'
import {adaptiveDriver} from './mistvale-evolution-adaptive-driver.mjs'
import {files} from './mistvale-evolution-beacon-data.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {frozen} from './mistvale-evolution-beacon-cycle.mjs'
import {setup as current,proofOf,inspect,opponent} from './mistvale-evolution-beacon-harvest.mjs'
import {original,setup as earlier} from './mistvale-evolution-compass-games.mjs'
import {parent,input} from './mistvale-evolution-council-games.mjs'
import {match} from './mistvale-evolution-rendezvous-play.mjs'
import {windowOf,sentry} from './mistvale-evolution-sentry-policy.mjs'

export const home=join(root,'training/mistvale/evolution/sentry')
export const revision=version([import.meta.url,'mistvale-v138-ffa.mjs','mistvale-v13-auto-search.mjs',
  '../games/mistvale/engine.js',...[...files,'sentry-policy','beacon-data','beacon-orders','beacon-harvest',
    'beacon-cycle','campaign-trials','campaign-gate','reactive-format','routing-boards'].map(n=>'mistvale-evolution-'+n+'.mjs')])
const url=new URL(import.meta.url),tag='sentry/'+revision+'/'
const cache=new Map()
export function setup(index){
  if(cache.has(index))return cache.get(index)
  assert.ok(Number.isSafeInteger(index)&&index>=8&&index<=16)
  const fresh=index>=14,src=fresh?current(index):earlier(index),get=input()
  const {model:{intent}}=frozen(6),policy=core().shared
  assert.equal(digest(policy),opponent)
  if(fresh){
    const summary=read(join(src.dir,'summary.json'))
    assert.equal(summary.key,src.key)
    assert.equal(read(join(src.dir,'verified.json')).hash,digest(summary))
  }
  const tasks=src.tasks.map((task,j)=>{
    const {i,seat,players}=fresh?task:task.t
    return {index,j,i,seat,players,key:task.key}
  })
  const plan={revision,index,source:src.key,split:'search',opponent:fresh?opponent:'v1312',intent:digest(intent),tasks}
  const key=digest(plan),dir=join(home,'lab',key)
  function load(t){
    assert.deepEqual(t,tasks[t.j])
    const task=src.tasks[t.j]
    let proof,base
    if(fresh){
      proof=proofOf(src.source,task)
      const record=packed(task.file)
      inspect(task,proof,record)
      base=record.base
    }else{
      const old=get(task.t)
      assert.equal(digest(old.env.config.policy),opponent)
      proof=old.proof
      base=original(task,old)
    }
    assert.equal(proof.row.split,'search')
    assert.equal(proof.row.seat,t.seat)
    assert.equal(proof.row.i,t.i)
    assert.equal(proof.row.terrain,base.terrain)
    assert.equal(proof.row.rival,fresh?'shared':'v1312')
    return {proof,base}
  }
  const db={tasks,plan,load,dir,key,intent,policy}
  cache.set(index,db)
  return db
}
export function scan(M,{proof,base}){
  const events=new Map(base.events.filter(e=>e.stage==='exchange').map(e=>[e.offset,e]))
  if(!events.size)return null
  const g=open(proof.row.config),inspect=windowOf(M)
  try{
    assert.equal(g.s.rng=g.s.rng>>>0,base.combat)
    assert.equal(digest(M.mapOf(g.view()).tiles),base.terrain)
    let orphan=false
    for(const [offset,[seat,round,a]] of base.trace.entries()){
      assert.equal(g.side,seat)
      assert.equal(g.s.round,round)
      if(!orphan&&!g.s.units.some(u=>!u.side&&u.type==='leader')){
        g.remnantTurns[seat]++
        orphan=true
      }
      const e=events.get(offset)
      if(e){
        assert.equal(seat,proof.row.seat)
        assert.deepEqual(e.action,a)
        const v=g.view()
        v.config.seed=0
        const pick=inspect(v,e)
        if(pick)return {offset,round,pick}
        events.delete(offset)
        if(!events.size)return null
      }
      assert.ok(g.act(a))
      if(a.kind==='end'||seat!==g.side)orphan=false
    }
    throw Error('Unmatched exchange')
  }finally{g.dispose()}
}
// Same player and opponent wrappers as the Shared training parent.
function againstShared(M,{row},policy,start,repairs){
  const {seat,config}=row,g=open(config)
  try{
    const combat=g.s.rng=g.s.rng>>>0
    const terrain=digest(M.mapOf(g.view()).tiles)
    const trace=[],events=[],view=g.view
    g.view=()=>{const v=view();v.config.seed=0;return v}
    const players=config.races.map((_,k)=>{
      const model={memory:{},weights:empty()}
      const base=(v,rule=()=>0)=>adaptiveDriver(M,M.v1313Turn,v,model,rule)
      if(k===seat)return start({fallback:base,notify:t=>events.push({offset:trace.length,...t})})
      const select=selectPolicy({gate:true},shared(policy))
      const fallback=v=>base(v,select)
      return checked(M,{fallback},fallback,t=>repairs.push({...t,seat:k,offset:trace.length}))
    })
    const result=play(g,players,undefined,(v,k,a)=>trace.push([k,v.round,a]))
    return {terrain,combat,trace,events,hash:traceHash(trace),result}
  }finally{g.dispose()}
}
export function branch(M,db,proof,mode){
  const repairs=[],calls=[]
  const start=ctx=>{
    const team=parent(ctx,db.policy)
    return checked(M,team,sentry(M,team,db.intent,()=>mode,t=>calls.push(t)),t=>repairs.push({...t,seat:proof.row.seat}))
  }
  const data=proof.row.rival==='shared'?againstShared(M,proof,db.policy,start,repairs):match(M,proof,start)
  return {calls,repairs,data}
}
export function validate({base,proof},decision,mode,game){
  const {data,calls,repairs}=game,{seat}=proof.row
  const {offset,round,pick}=decision
  assert.equal(data.combat,base.combat)
  assert.equal(data.terrain,base.terrain)
  assert.equal(digest(data.trace.slice(0,offset)),digest(base.trace.slice(0,offset)))
  assert.deepEqual(calls,[{round,pick,mode}])
  assert.deepEqual(base.trace[offset],[seat,round,pick.prior])
  assert.deepEqual(data.trace[offset],[seat,round,pick.fire])
  const shot=offset+Number(pick.fire.kind==='move')
  assert.deepEqual(data.trace[shot],[seat,round,pick.attack])
  const actions=data.events.filter(e=>e.stage==='cover')
  assert.ok(actions.length<=1)
  if(actions.length){
    assert.notEqual(mode,'solo')
    assert.equal(actions[0].offset,shot+1)
    assert.deepEqual(data.trace[shot+1],[seat,round,pick.guard])
  }
  for(const t of data.events)assert.deepEqual(data.trace[t.offset],[seat,t.round,t.action])
  const score=terminal(data,seat)
  assert.ok(!(score.win&&score.timeout))
  return {score,cover:!!actions.length,repairs:repairs.length}
}
const path=(db,t,name)=>join(db.dir,name,t.i+'-'+t.seat+'.json.gz')
export function receipt(db,t,name){
  const {value,key,hash}=packed(path(db,t,name))
  assert.equal(key,digest([db.key,t,name]))
  assert.equal(hash,digest([key,value]))
  return {hash,value}
}
const planned=(pick,mode)=>!!pick&&(mode!=='solo'||!!pick.x.changed)
function processOne(M,t,name,repeat){
  const db=setup(t.index),src=db.load(t)
  const key=digest([db.key,t,name])
  let value
  if(name==='scan')value=scan(M,src)
  else{
    const d=receipt(db,t,'scan').value
    assert.ok(planned(d?.pick,name))
    value=branch(M,db,src.proof,name)
    validate(src,d,name,value)
  }
  const hash=digest([key,value])
  if(repeat)assert.equal(hash,receipt(db,t,name).hash)
  else{
    const file=path(db,t,name)
    assert.ok(!existsSync(file))
    compress(file,{key,value,hash})
  }
  return hash
}
if(workerData?.startsWith?.(tag)){
  const M=runtime(),repeat=workerData===tag+'native'
  installKnownForts(M)
  if(!repeat)installRankCache(M)
  await batch(url,workerData,null,({t,name})=>processOne(M,t,name,repeat))
}
export function stats(rows){
  const n=f=>rows.filter(f).length
  const compare=(a,b)=>({
    wins:n(t=>t[a].win),gained:n(t=>t[a].win&&!t[b].win),lost:n(t=>!t[a].win&&t[b].win),
    changed:n(t=>t[a].hash!==t[b].hash),timeouts:n(t=>t[a].timeout)
  })
  return {n:rows.length,opportunities:n(t=>t.decision),moved:n(t=>t.decision?.pick.x.changed),
    cover:n(t=>t.cover),repairs:n(t=>t.repairs),base:n(t=>t.base.win),
    solo:compare('solo','base'),joint:compare('joint','base'),vsSolo:compare('joint','solo'),
    unique:n(t=>t.joint.win&&!t.base.win&&!t.solo.win)}
}
export function readRow(db,t){
  const src=db.load(t),base=terminal(src.base,t.seat),{terrain}=src.base
  const {value:decision,hash}=receipt(db,t,'scan'),links={scan:hash}
  const row={...t,terrain,rule:src.proof.row.config.victory,base,decision,links,cover:false,repairs:0}
  for(const mode of ['joint','solo']){
    if(!planned(decision?.pick,mode)){row[mode]=base;continue}
    const game=receipt(db,t,mode)
    links[mode]=game.hash
    const {score,cover,repairs}=validate(src,decision,mode,game.value)
    row[mode]=score
    row.repairs+=repairs
    row.cover||=cover
    if(mode==='solo'){
      const a=receipt(db,t,'joint').value.data.trace,b=game.value.data.trace
      const n=decision.offset+1+Number(decision.pick.fire.kind==='move')
      assert.deepEqual(a.slice(0,n),b.slice(0,n))
      if(!row.cover)assert.equal(row.joint.hash,score.hash)
    }else if(!cover&&!decision.pick.x.changed)assert.equal(score.hash,base.hash)
  }
  return row
}
export function selected(rows){
  const jobs=[]
  for(const r of rows){
    if(!r.decision)continue
    const {index,j,i,seat,players,key}=r,t={index,j,i,seat,players,key}
    if(r.joint.win!==r.base.win||r.solo.win!==r.base.win||r.repairs||!jobs.length){
      for(const name of Object.keys(r.links))jobs.push({t,name})
    }
  }
  return jobs
}
export async function run(index,{threads=2,verify=false,repeat=false,scanOnly=false}={}){
  assert.ok(Number.isInteger(threads)&&threads>=1&&threads<=3)
  if(repeat)assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const db=setup(index),{dir,key,tasks,plan}=db
  const sealed=verify||repeat||existsSync(join(dir,'summary.json'))
  const release=sealed?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,sealed)
    console.log(JSON.stringify({key,index,dir,repeat,verify}))
    const execute=async jobs=>{
      const pending=jobs.filter(({t,name})=>!existsSync(path(db,t,name)))
      if(sealed)assert.equal(pending.length,0)
      if(pending.length)await batch(url,tag+'main',pending,null,threads)
    }
    await execute(tasks.map(t=>({t,name:'scan'})))
    const options=tasks.map(t=>receipt(db,t,'scan'))
    write(dir,'windows',{key,hash:digest(options)},sealed)
    const jobs=tasks.flatMap((t,j)=>['joint','solo'].filter(k=>planned(options[j].value?.pick,k)).map(name=>({t,name})))
    console.log(JSON.stringify({index,windows:options.filter(t=>t.value).length,games:jobs.length}))
    if(scanOnly)return
    await execute(jobs)
    const rows=tasks.map(t=>readRow(db,t)),maps=new Set(rows.map(r=>r.terrain))
    assert.equal(maps.size,36)
    assert.equal(rows.length,108)
    const summary={key,hash:digest(rows),all:stats(rows),
      sizes:[2,3,4].map(k=>stats(rows.filter(r=>r.players===k)))}
    write(dir,'rows',rows,sealed)
    write(dir,'summary',summary,sealed)
    const audit=selected(rows),links=audit.map(({t,name})=>rows[t.j].links[name])
    if(repeat)assert.deepEqual(await batch(url,tag+'native',audit,null,threads),links)
    if(verify||repeat)write(dir,'verified',{key,source:digest(summary),audit,links},verify)
    console.log(JSON.stringify({index,audit:audit.length,...summary.all}))
    return summary
  }finally{release()}
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{indices:{type:'string'},threads:{type:'string'},repeat:{type:'boolean'},
    verify:{type:'boolean'},scanOnly:{type:'boolean'}}})
  for(const k of (v.indices??'10').split(','))await run(Number(k),{...v,threads:Number(v.threads??2)})
}
