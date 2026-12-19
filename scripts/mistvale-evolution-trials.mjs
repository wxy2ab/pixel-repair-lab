// Paired whole-game training experiments. Freeze the policy, opponent and
// map list before starting workers. Development games never enter this set.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {batch} from './mistvale-parallel.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {empty,M} from './mistvale-v13-auto-search.mjs'
import {read,save,digest,stagePath} from './mistvale-v13-auto-jobs.mjs'
import {evaluate} from './mistvale-v13-auto-gate.mjs'
import {root,environment,packed,compress,version,match,archived} from './mistvale-evolution-jobs.mjs'
import {installField} from './mistvale-evolution-field.mjs'

const base=join(root,'training/mistvale/evolution'),river=join(base,'river')
const tag='training-trial/'
const gamePath=(dir,i)=>join(dir,'games',i+'.json.gz')
const sourcePath=(stage,i)=>join(stagePath(river,stage),'search',i+'.json.gz')
const plan={
  orders:{field:{command:{ward:100,charge:125,heal:115,minimumHeal:14,inertia:4,insert:10}}},
  school:{field:{school:{reserve:16}}},
  screen:{screen:{min:2}},
  shield:{screen:{min:1,early:true}},
  academy:{academy:{gems:1,metal:0,force:6}}
}
// Tune only the threshold for inserting an order in front of a planned
// attack. Scale it with the observed shortage of March orders per turn.
export function adjustOrders(prior,{gate,commands}){
  const next=structuredClone(prior)
  const x=next.field.command
  const rate=side=>(commands[side].march??0)/Math.max(1,gate[side].turns)
  const old=rate('base'),live=rate('candidate')
  if(gate.reason==='slower-attacks'&&live<old)
    x.insert=Math.min(100,Math.max(x.insert+1,Math.round(x.insert*old/Math.max(.001,live))))
  return next
}
function calibration(){
  const dir=join(base,'trials','orders-1-64')
  const summary=read(join(dir,'summary.json')),pairs=read(join(dir,'pairs.json'))
  const config=read(join(dir,'config.json'))
  assert.equal(summary.key,digest(config))
  assert.equal(summary.pairs,digest(pairs))
  assert.ok(summary.complete&&config.arm==='orders'&&config.stage===1&&pairs.length===64)
  assert.ok(pairs.every(t=>t.seed>0&&t.seed<0x80000000))
  return {model:adjustOrders(config.model,pairedSummary(pairs)),data:summary.pairs}
}
export function trialModel(arm){
  if(arm==='pace')return calibration().model
  assert.ok(Object.hasOwn(plan,arm),'Unknown training arm')
  return {...empty(),stage:1,...structuredClone(plan[arm])}
}
function source(settings,legacy=false){
  const addons=['trials','field']
  if(settings.model.screen)addons.push('screen')
  if(settings.model.academy)addons.push('academy')
  if(settings.replay)addons.push('prefix')
  if(settings.cache)addons.push('rank-cache')
  return digest([environment(),version([...addons.map(n=>legacy&&['trials','screen'].includes(n)?
    archived('mistvale-evolution-'+n):'mistvale-evolution-'+n+'.mjs'),
    'mistvale-parallel.mjs','mistvale-v13-auto-gate.mjs'])])
}
export function pairedSummary(pairs){
  const changed=pairs.filter(p=>p.candidate.hash!==p.base.hash)
  return {gate:evaluate(pairs),changed:changed.length,
    reused:pairs.reduce((s,p)=>s+p.reused,0),
    bySides:[2,3,4].map(n=>evaluate(pairs.filter(t=>t.sides===n))),
    commands:Object.fromEntries(['base','candidate'].map(side=>{
      const totals={}
      for(const p of pairs)for(const [k,n] of Object.entries(p.calls[side]))totals[k]=(totals[k]??0)+n
      return [side,totals]
    }))}
}
const counts=(trace,seat)=>{
  const n={}
  for(const [k,,a] of trace)if(k===seat){
    const id=a.kind==='order'?a.order:a.kind==='levelHero'?a.method:a.kind
    n[id]=(n[id]??0)+1
  }
  return n
}

if(workerData?.startsWith?.(tag)){
  const {dir,key}=JSON.parse(workerData.slice(tag.length))
  const settings=read(join(dir,'config.json'))
  assert.equal(digest(settings),key)
  assert.equal(settings.source,source(settings))
  const {arm,stage,model,pool,replay,cache}=settings
  installField(M)
  if(model.screen)(await import('./mistvale-evolution-screen.mjs')).installScreen(M)
  if(model.academy)(await import('./mistvale-evolution-academy.mjs')).installAcademy(M)
  if(cache)(await import('./mistvale-evolution-rank-cache.mjs')).installRankCache(M)
  const execute=replay?(await import('./mistvale-evolution-prefix.mjs')).replayMatch:
    ({i,config,seat,rival},pool,model)=>match({i,config,seat,rival},pool,model)
  await batch(new URL(import.meta.url),workerData,null,({i,origin})=>{
    const {row}=packed(sourcePath(stage,i))
    assert.equal(digest(row),origin)
    const trial=execute(row,pool,model)
    const hash=digest(trial)
    compress(gamePath(dir,i),{key,origin,hash,trial})
    return hash
  })
}

export async function trials({arm,stage=1,maps=128,threads=2,verify=false,replay=false,cache=false,jobs}){
  const model=trialModel(arm)
  assert.ok(Number.isInteger(stage)&&stage>0&&stage<=2)
  assert.ok(Number.isInteger(maps)&&maps>=1&&maps<=128)
  assert.ok(Number.isInteger(threads)&&threads>=1&&threads<=16)
  if(jobs!==undefined)assert.ok(Number.isInteger(jobs)&&jobs>0&&!verify)
  const dir=join(base,'trials',arm+'-'+stage+'-'+maps)
  const book=read(join(stagePath(river,stage),'summary.json'))
  assert.equal(book.champion,0)
  const champion=read(join(river,'config.json')).baseline
  assert.deepEqual(champion,empty())
  const previous=stage===1?champion:read(join(stagePath(river,stage-1),'model.json'))
  if(stage>1){
    const prior=read(join(stagePath(river,stage-1),'summary.json'))
    assert.equal(prior.champion,0)
    assert.equal(prior.hashes.model,digest(previous))
    assert.equal(book.hashes.prev,digest(prior))
  }
  const rows=Array.from({length:book.maps},(_,i)=>packed(sourcePath(stage,i)).row)
  assert.equal(digest(rows),book.hashes.search)
  assert.ok(rows.length>=maps)
  const settings={arm,stage,maps,replay,cache,model,pool:{champion,previous},archive:book.hashes.search}
  if(arm==='pace')settings.calibration=calibration().data
  settings.source=source(settings)
  const frozen=join(dir,'config.json')
  if(existsSync(frozen)&&read(frozen).source===source(settings,true)){
    verify=true
    settings.source=source(settings,true)
  }
  const key=digest(settings),pairs=[],hashes=[],tasks=[]
  const unlock=verify?()=>{}:lock(dir)
  function record(name,data){
    const f=join(dir,name)
    if(verify||existsSync(f))assert.equal(digest(read(f)),digest(data),'Changed '+f)
    else save(f,data)
  }
  function inspect({i,origin}){
    const data=packed(gamePath(dir,i)),r=rows[i]
    const {trial:t,hash}=data
    assert.equal(data.key,key)
    assert.equal(data.origin,origin)
    assert.equal(hash,digest(t))
    for(const k of ['i','terrain','seat','config','rival'])assert.deepEqual(t[k],r[k])
    assert.equal(t.trace.length,t.result.commands.reduce((n,x)=>n+x,0))
    assert.equal(t.outcome.hash,digest(t.trace.map(entry=>JSON.stringify(entry)+'\n').join('')))
    assert.equal(t.outcome.win,t.result.winner===t.seat)
    pairs[i]={i,seed:t.config.seed,seat:t.seat,sides:t.config.sides,base:r.root,candidate:t.outcome,
      reused:t.reused??0,calls:{base:counts(r.trace,t.seat),candidate:counts(t.trace,t.seat)}}
    return hashes[i]=hash
  }
  try{
    record('config.json',settings)
    record('model.json',model)
    for(let i=0;i<maps;i++){
      const r=rows[i]
      assert.ok(r.i===i&&r.config.seed>0&&r.config.seed<0x80000000)
      const task={i,origin:digest(r)}
      if(existsSync(gamePath(dir,i)))inspect(task)
      else tasks.push(task)
    }
    if(tasks.length){
      assert.ok(!verify&&!existsSync(join(dir,'summary.json')),'Missing trial')
      const pending=tasks.slice(0,jobs??tasks.length)
      const results=await batch(new URL(import.meta.url),tag+JSON.stringify({dir,key}),pending,null,threads)
      for(const [j,t] of pending.entries())assert.equal(inspect(t),results[j])
      if(pending.length<tasks.length)return {complete:false,done:maps-tasks.length+pending.length,maps}
    }
    const summary={complete:true,arm,stage,maps,key,...pairedSummary(pairs),games:digest(hashes),pairs:digest(pairs)}
    record('pairs.json',pairs)
    record('summary.json',summary)
    return summary
  }finally{unlock()}
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{arm:{type:'string'},stage:{type:'string'},maps:{type:'string'},
    threads:{type:'string'},verify:{type:'boolean'},replay:{type:'boolean'},cache:{type:'boolean'},jobs:{type:'string'}}})
  for(const k of ['stage','maps','threads','jobs'])if(v[k]!==undefined)v[k]=Number(v[k])
  const result=await trials(v)
  console.log(JSON.stringify(result,null,2))
}
