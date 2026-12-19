// Prospective four-block development replication. No tuning or promotion.
// Each job contains a physical seat, not an independent map. A controller
// receives neither the task nor a reference action or terminal label.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {isMainThread,workerData} from 'node:worker_threads'
import {parseArgs} from 'node:util'
import {digest,read,fingerprint} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {home,candidate,opponent,panel,indices,rules,revision as mapsRevision} from './mistvale-evolution-beacon-retest-maps.mjs'
import {inspect,control} from './mistvale-evolution-beacon-control.mjs'
import {match,replay,protocol} from './mistvale-evolution-beacon-orders.mjs'
import {staged} from './mistvale-evolution-maneuver-stage.mjs'
import {beacon,act} from './mistvale-evolution-beacon-policy.mjs'
import {available} from './mistvale-evolution-compass-muster-games.mjs'
import {files,validate} from './mistvale-evolution-beacon-data.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'

const url=new URL(import.meta.url),fast=new URL('./mistvale-evolution-beacon-retest-fast.mjs',url)
const revision=version([url.href,fast.href,'mistvale-parallel.mjs','mistvale-v138-ffa.mjs',
  ...[...files,'beacon-orders','beacon-control','beacon-cycle','beacon-data','beacon-retest-maps',
    'campaign-stats','maneuver-intent-fit','guardrail-games','challenger-games','compass-muster-games',
    'adaptive-driver','runtime','rank-cache','known-forts'].map(t=>'mistvale-evolution-'+t+'.mjs')])
export const manifest='b95265b5754c424999d025aa5d6866218f58a4b00d045b3327e1ba1ca0f64cd9'
const tag='beacon-retest/'+revision+'/'
const file=(db,t,native=false)=>join(db.dir,native?'native':'games',t.i+'-'+t.seat+(native?'.json':'.json.gz'))

export function design(){
  const schedule=read(join(home,'manifest.json'))
  assert.equal(digest(schedule),manifest)
  assert.equal(schedule.revision,mapsRevision)
  assert.equal(schedule.engine,fingerprint())
  assert.equal(schedule.candidate,candidate)
  assert.equal(schedule.opponent,opponent)
  assert.deepEqual(schedule.indices,indices)
  assert.equal(schedule.maps.length,144)
  assert.equal(new Set(schedule.maps.map(t=>t.terrain)).size,144)
  const {model,policy,used}=rules()
  assert.equal(digest(model),schedule.model)
  assert.ok(schedule.maps.every(t=>!used.includes(t.terrain)))
  const blocks=indices.map(i=>panel(i)),maps=new Map(schedule.maps.map(t=>[t.i,t]))
  assert.deepEqual(blocks.map(b=>b.hash),schedule.boards)
  const tasks=blocks.flatMap(({index,tasks})=>tasks.map(t=>({index,...t})))
  assert.equal(tasks.length,432)
  assert.equal(new Set(tasks.map(t=>t.i+'/'+t.seat)).size,tasks.length)
  const plan={revision,manifest,candidate,opponent,protocol,model:schedule.model,indices,stream:0,
    primary:['staged','beacon'],tasks,mode:'both',
    reuse:'Only when no non-contact deploy command for a seen primary team exists in the staged log',
    native:'Replay every physical game. Recompute both controllers on every window including refusals, any correction, and one inactive seat per block and player count.'}
  const key=digest(plan),dir=join(home,key)
  function proof(t){
    const m=maps.get(t.i)
    assert.equal(m.index,t.index)
    const p=blocks.find(b=>b.index===m.index).load(t)
    assert.deepEqual([p.row.config.seed,p.row.terrain,p.row.seat,p.row.config.sides],
      [m.seed,m.terrain,t.seat,t.players])
    return p
  }
  return {dir,key,plan,tasks,model,policy,proof}
}
function play(M,db,proof,kind){
  const log=[],calls=[]
  const data=match(M,proof,db.policy,ctx=>{
    const local={notify:ctx.notify,fallback:control(ctx)}
    return kind==='staged'?staged(M,local,db.model.intent,'both',log):
      beacon(M,local,db.model,d=>calls.push(d))
  })
  assert.ok(calls.length<=1)
  return {data,log,choice:calls[0]??null}
}
export function pivot(model,seat,base,after,choice){
  if(!choice){
    assert.deepEqual(after,base)
    return null
  }
  const {x,round,prior,action,accepted}=choice
  assert.equal(accepted,act(model.rule,x))
  assert.equal(prior.kind,'move')
  assert.equal(action.kind,'move')
  assert.equal(prior.id,action.id)
  assert.ok(prior.x!==action.x||prior.y!==action.y)
  const at=base.events.findIndex(e=>e.round===round&&e.stage==='deploy'&&e.action.id===prior.id)
  assert.ok(at>=0)
  const {offset}=base.events[at]
  assert.deepEqual(base.trace[offset],[seat,round,prior])
  assert.deepEqual(base.events[at].action,prior)
  const decision={...choice,offset}
  if(accepted){
    assert.deepEqual(after.events.slice(0,at),base.events.slice(0,at))
    assert.deepEqual(after.events[at],{...base.events[at],stage:'muster',action})
    validate(base,after,seat,decision)
  }else assert.deepEqual(after,base)
  return decision
}
export function readGame(db,t){
  const proof=db.proof(t),{base,log,game,choice,link}=packed(file(db,t))
  assert.equal(link,digest([db.key,t,proof,base,log,game,choice]))
  assert.deepEqual(log.flatMap(r=>r.commands.map(e=>({...e,round:r.round}))),
    base.events.map(({offset,...e})=>e))
  assert.ok(!base.events.some(e=>e.stage==='muster'))
  assert.equal(!!game,available(log))
  if(!game)assert.equal(choice,null)
  const after=game??base,decision=pivot(db.model,t.seat,base,after,choice)
  const results={staged:inspect(proof,base),beacon:inspect(proof,after)}
  const repairs=(base.replans?.length??0)+(game?.replans?.length??0)
  const {config,terrain}=proof.row
  const row={...t,terrain,fog:config.fog,rule:config.victory,link,played:!!game,decision,repairs,results}
  return {proof,base,game,log,choice,row}
}
function simulate(M,db,t){
  const proof=db.proof(t)
  const {data:base,log}=play(M,db,proof,'staged')
  // Before the first rally, both drivers implement the same staged commands.
  // A first change requires a logged deployment on the observed team's side.
  const {data:game,choice}=available(log)?play(M,db,proof,'beacon'):{data:null,choice:null}
  const link=digest([db.key,t,proof,base,log,game,choice])
  assert.ok(!existsSync(file(db,t)))
  compress(file(db,t),{base,log,game,choice,link})
  assert.equal(readGame(db,t).row.link,link)
  return link
}
export function sample(rows){
  const groups=new Set()
  return rows.map(r=>{
    if(r.decision||r.repairs)return true
    assert.deepEqual(r.results.staged,r.results.beacon)
    const k=r.index+'/'+r.players
    if(groups.has(k))return false
    groups.add(k)
    return true
  })
}
function confirm(M,db,{t,repeat}){
  const {proof,base,game,choice,log,row}=readGame(db,t)
  const a=replay(M,proof,base),b=game?replay(M,proof,game):null
  if(repeat){
    const original=play(M,db,proof,'staged'),selected=play(M,db,proof,'beacon')
    assert.deepEqual(original.data,base)
    assert.equal(digest(original.log),digest(log))
    assert.deepEqual(selected.data,game??base)
    assert.deepEqual(selected.choice,choice)
  }
  const receipt={key:db.key,t,link:row.link,repeat,a,b}
  write(join(db.dir,'native'),t.i+'-'+t.seat,{receipt,hash:digest(receipt)})
  return receipt.link
}

function checkNative(db,{t,repeat},row){
  const {receipt,hash}=read(file(db,t,true))
  assert.equal(hash,digest(receipt))
  const {a,b}=receipt
  assert.deepEqual(receipt,{key:db.key,t,link:row.link,repeat,a,b})
  assert.equal(a.n,row.results.staged.actions)
  assert.equal(!!b,row.played)
  if(b)assert.equal(b.n,row.results.beacon.actions)
  assert.equal(a.repairs+(b?.repairs??0),row.repairs)
  for(const counts of [a,b].filter(Boolean))assert.ok(Number.isInteger(counts.orders)&&counts.orders>=0&&counts.orders<=counts.n)
  return hash
}
if(workerData?.startsWith?.(tag)){
  const db=design(),native=workerData===tag+db.key+'/native'
  if(!native)assert.equal(workerData,tag+db.key+'/paired')
  const M=runtime()
  installKnownForts(M)
  if(!native)installRankCache(M)
  await batch(url,workerData,null,item=>native?confirm(M,db,item):simulate(M,db,item))
}
function announce(phase,n){
  console.log(new Date().toISOString(),phase,n)
}
export function totals(key,rows){
  const stats=rs=>report(rs,['staged','beacon'])
  const n=fn=>rows.filter(fn).length
  const summary={key,hash:digest(rows),all:stats(rows),
    played:n(t=>t.played),reused:n(t=>!t.played),windows:n(t=>t.decision),
    accepted:n(t=>t.decision?.accepted),corrected:n(t=>t.repairs),
    leaders:stats(rows.filter(t=>t.rule==='leaders')),
    eliminate:stats(rows.filter(t=>t.rule==='eliminate')),
    byBlock:Object.fromEntries(indices.map(k=>[k,stats(rows.filter(t=>t.index===k))]))}
  assert.equal(summary.all.all.games,432)
  assert.equal(summary.all.all.maps,144)
  assert.equal(summary.all.all.pairs.beaconVsStaged.changed,summary.accepted)
  return summary
}
export async function run({verify=false,threads=2,planOnly=false,repeat=false}={}){
  assert.ok(Number.isInteger(threads)&&threads>=1&&threads<=2)
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const db=design(),{dir,key,tasks}=db
  const sealed=verify||repeat||existsSync(join(dir,'verified.json'))
  const release=sealed?()=>{}:lock(dir)
  try{
    write(dir,'plan',db.plan,sealed)
    write(dir,'model',{shared:db.policy,gate:true,beacon:db.model},sealed)
    console.log(JSON.stringify({dir,key,manifest,candidate,threads,n:tasks.length,pid:process.pid}))
    if(planOnly)return {dir,key}
    const todo=tasks.filter(t=>!existsSync(file(db,t))).sort((a,b)=>b.players-a.players)
    if(sealed)assert.equal(todo.length,0)
    announce('paired',todo.length)
    if(todo.length)await batch(fast,tag+key+'/paired',todo,null,threads)
    const rows=tasks.map(t=>readGame(db,t).row),rerun=sample(rows)
    const native=tasks.map((t,i)=>({t,repeat:rerun[i]}))
    const pending=native.filter(({t})=>!existsSync(file(db,t,true)))
    if(sealed)assert.equal(pending.length,0)
    const jobs=(repeat?[...native]:pending).sort((a,b)=>+b.repeat-+a.repeat||b.t.players-a.t.players)
    announce('native',jobs.length)
    if(jobs.length)await batch(url,tag+key+'/native',jobs,null,threads)
    const links=native.map((item,i)=>checkNative(db,item,rows[i]))
    const summary=totals(key,rows)
    const receipt={key,hash:digest(summary),games:tasks.length+summary.played,
      repeated:2*rerun.filter(Boolean).length,pairs:rows.length,links:digest(links)}
    write(dir,'rows',rows,sealed)
    write(dir,'summary',summary,sealed)
    write(dir,'verified',receipt,sealed)
    announce('verified',JSON.stringify(receipt))
    return {dir,receipt,summary}
  }finally{release()}
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{threads:{type:'string'},verify:{type:'boolean'},planOnly:{type:'boolean'},repeat:{type:'boolean'}}})
  await run({...v,threads:Number(v.threads??2)})
}
