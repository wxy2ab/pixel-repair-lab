// Stream zero is the previously selected hard-map witness. Only fresh
// paired streams count towards the combat sensitivity estimate.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {isDeepStrictEqual,parseArgs} from 'node:util'
import {compileFunction} from 'node:vm'
import {isMainThread,workerData} from 'node:worker_threads'
import {batch} from './mistvale-parallel.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {open,play} from './mistvale-v138-ffa.mjs'
import {match,check} from './mistvale-evolution-rendezvous-play.mjs'
import {adaptiveDriver} from './mistvale-evolution-adaptive-driver.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {teamModel} from './mistvale-evolution-rendezvous-front-fit.mjs'
import {firstDuty} from './mistvale-evolution-duty-first.mjs'
import {tandem} from './mistvale-evolution-duty-tandem.mjs'
import {trials} from './mistvale-evolution-duty-tandem-games.mjs'
import {trials as before} from './mistvale-evolution-duty-first-games.mjs'
import {offsetCombat} from './mistvale-evolution-duty-flank-check.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'

const id='6-36',url=new URL(import.meta.url)
const revision=version([url.href,'mistvale-evolution-duty-flank-check.mjs','mistvale-evolution-duty-first.mjs',
  'mistvale-evolution-duty-tandem.mjs','mistvale-evolution-rendezvous-play.mjs','mistvale-v138-ffa.mjs',
  'mistvale-evolution-adaptive-driver.mjs','mistvale-evolution-known-forts.mjs','mistvale-parallel.mjs'])
const tag='tandem-check/'+revision
export const dir=join(trials.dir,'sensitivity',id,revision)

// ffaId is a process-local lookup key. s.seed remains in the fingerprint
// because the game uses it for skill rolls separately from combat RNG.
export function initial(s){
  const {ffaId,rng,...fixed}=s
  return {combat:rng>>>0,skill:s.seed,board:digest(fixed)}
}
const bind=compileFunction('return ('+match.toString()+')',
  ['open','play','digest','assert','adaptiveDriver','traceHash'])
function simulate(M,proof,model,stream,reference,policy){
  const setup=config=>{
    const g=open(config)
    try{
      assert.deepEqual(initial(g.s),reference)
      g.s.rng=offsetCombat(reference.combat,stream)
      assert.deepEqual(initial(g.s),{...reference,combat:g.s.rng})
      return g
    }catch(e){g.dispose();throw e}
  }
  const playMatch=bind(setup,play,digest,assert,adaptiveDriver,traceHash)
  return playMatch(M,proof,c=>policy(M,{...c,fallback:v=>c.fallback(v,()=>0)},model))
}
if(workerData===tag){
  const M=runtime(),{model,seal}=teamModel()
  installKnownForts(M)
  await batch(url,tag,null,({proof,stream,key,file,reference,expected})=>{
    assert.deepEqual(seal,expected)
    assert.ok(stream>0&&!existsSync(file))
    const pair=[firstDuty,tandem].map(policy=>simulate(M,proof,model,stream,reference,policy))
    const link=digest([key,pair])
    compress(file,{pair,link})
    return link
  })
}

export function branch([a,b],seat){
  const event=b.events.find(e=>e.stage==='tandemRear')
  let offset=0
  while(offset<Math.min(a.trace.length,b.trace.length)&&
    isDeepStrictEqual(a.trace[offset],b.trace[offset]))offset++
  if(a.trace.length===offset&&b.trace.length===offset){
    assert.deepEqual(a.result,b.result)
    return null
  }
  assert.ok(event&&event.offset<=offset,'Divergence before the secondary line')
  const [side,round,first]=a.trace[offset],t=b.trace[offset]
  assert.equal(side,seat)
  assert.deepEqual(t.slice(0,2),[seat,round])
  assert.deepEqual(b.trace[event.offset],[seat,event.round,event.action])
  return {offset,round,first,tandem:t[2],prefix:traceHash(a.trace.slice(0,offset))}
}
export function validate(proof,reference,pair,stream){
  const [a,b]=pair
  for(const game of pair){
    assert.equal(game.combat,offsetCombat(reference.combat,stream),'Mismatched combat stream')
    assert.equal(game.terrain,proof.row.terrain)
    assert.equal(game.hash,traceHash(game.trace))
  }
  const base={proof,base:a}
  const first=check(base,a),tandem=check(base,b)
  const change=branch(pair,proof.row.seat)
  const shield=b.events.find(e=>e.stage==='tandemGuard')
  return {stream,combat:a.combat,first,tandem,change,shield:shield?{
    round:shield.round,offset:shield.offset,action:shield.action}:null}
}
export function contrast(rows){
  const witness=rows.find(t=>t.stream===0)
  assert.ok(witness?.change&&witness.shield)
  assert.equal(new Set(rows.map(t=>t.stream)).size,rows.length)
  assert.equal(new Set(rows.map(t=>t.combat)).size,rows.length)
  const selection=rows.filter(t=>t.stream>0)
  const count=f=>selection.filter(f).length
  return {pairs:selection.length,first:count(t=>t.first.win),tandem:count(t=>t.tandem.win),
    gained:count(t=>!t.first.win&&t.tandem.win),lost:count(t=>t.first.win&&!t.tandem.win),
    both:count(t=>t.first.win&&t.tandem.win),neither:count(t=>!t.first.win&&!t.tandem.win),
    changed:count(t=>t.change),shield:count(t=>t.shield),
    sameRound:count(t=>t.change?.round===witness.change.round),
    sameActions:count(t=>t.change?.round===witness.change.round&&
      isDeepStrictEqual(t.change.first,witness.change.first)&&isDeepStrictEqual(t.change.tandem,witness.change.tandem)),
    sameBranch:count(t=>isDeepStrictEqual(t.change,witness.change)),
    sameFollow:count(t=>isDeepStrictEqual(t.change,witness.change)&&isDeepStrictEqual(t.shield,witness.shield))}
}

export async function run({threads=2,verify=false}={}){
  assert.ok(Number.isSafeInteger(threads)&&threads>=1&&threads<=2)
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const a=before.readTrial('hard','first'),b=trials.readTrial('hard','tandem')
  const job=b.jobs.find(t=>t.id===id),j=job.j,proof=job.proof
  assert.deepEqual(a.plan.tasks,b.plan.tasks)
  assert.deepEqual(a.jobs[j].proof,proof)
  assert.deepEqual(a.plan.model,b.plan.model)
  assert.deepEqual(b.plan.model,teamModel().seal)
  const original=[before.unpack(a.jobs[j]),trials.unpack(job)]
  assert.deepEqual(original.map(r=>r.row),[a.rows[j],b.rows[j]])
  assert.ok(!a.rows[j].results.trial.win&&b.rows[j].results.trial.win)
  const g=open(proof.row.config)
  let reference
  try{reference=initial(g.s)}finally{g.dispose()}
  assert.equal(reference.combat,job.base.combat)
  const streams=Array.from({length:9},(_,i)=>i)
  const plan={revision,id,proof:digest(proof),seat:proof.row.seat,terrain:proof.row.terrain,reference,
    streams,policies:['first','tandem'],model:a.plan.model,parents:[a.key,b.key],links:original.map(r=>r.row.link)}
  const hash=digest(plan),locked=verify||existsSync(join(dir,'summary.json'))
  const unlock=locked?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,locked)
    const tasks=streams.map(stream=>({stream,file:join(dir,'games',stream+'.json.gz'),
      key:digest([hash,stream]),proof,reference,expected:plan.model}))
    const todo=tasks.slice(1).filter(t=>!existsSync(t.file))
    if(locked)assert.equal(todo.length,0)
    const pair=original.map(t=>t.data)
    if(!locked&&!existsSync(tasks[0].file))
      compress(tasks[0].file,{pair,link:digest([tasks[0].key,pair])})
    if(todo.length)await batch(url,tag,todo,null,threads)
    const rows=tasks.map(({file,key,stream})=>{
      const game=packed(file)
      assert.equal(game.link,digest([key,game.pair]))
      if(!stream)assert.deepEqual(game.pair,pair)
      return {...validate(proof,reference,game.pair,stream),link:game.link}
    })
    const summary={plan:hash,hash:digest(rows),selected:rows[0],shifted:contrast(rows)}
    write(dir,'rows',rows,locked)
    write(dir,'summary',summary,locked)
    return {dir,summary,rows}
  }finally{unlock()}
}
if(import.meta.main&&isMainThread){
  const {values:v}=parseArgs({options:{verify:{type:'boolean'},threads:{type:'string'}}})
  const {dir,summary}=await run({verify:v.verify,threads:Number(v.threads??2)})
  console.log(JSON.stringify({dir,summary}))
}
