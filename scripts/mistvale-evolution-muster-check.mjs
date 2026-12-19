// Original wins are selected examples. Do not include them in the paired
// estimates. Keep terrain generation, skill rolls and seats fixed, and
// use subsequent combat streams distinct from the old 1..8 witnesses.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {compileFunction} from 'node:vm'
import {parseArgs} from 'node:util'
import {workerData,isMainThread} from 'node:worker_threads'
import {batch} from './mistvale-parallel.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {packed,compress,version} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {match,check} from './mistvale-evolution-rendezvous-play.mjs'
import {open,play} from './mistvale-v138-ffa.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {adaptiveDriver} from './mistvale-evolution-adaptive-driver.mjs'
import {initial} from './mistvale-evolution-duty-tandem-check.mjs'
import {offsetCombat} from './mistvale-evolution-duty-flank-check.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {trials} from './mistvale-evolution-muster-games.mjs'
import {trials as earlier} from './mistvale-evolution-joint-bank-games.mjs'
import {trials as later} from './mistvale-evolution-joint-reach-games.mjs'
import {muster} from './mistvale-evolution-muster-policy.mjs'
import {reach} from './mistvale-evolution-joint-reach.mjs'

const url=new URL(import.meta.url)
const revision=version([url.href,'mistvale-v138-ffa.mjs','mistvale-parallel.mjs',...[
  'duty-tandem-check','duty-flank-check','rendezvous-play','adaptive-driver',
  'muster-policy','muster-field','joint-boost','joint-reach','known-forts'
].map(t=>'mistvale-evolution-'+t+'.mjs')])
const tag='muster-probe/'+revision
const bind=compileFunction('return ('+match.toString()+')',
  ['open','play','digest','assert','adaptiveDriver','traceHash'])
export const combat=(seed,stream)=>offsetCombat(offsetCombat(seed,8),stream-8)

export function choose(records){
  // One first new win per player count in the sealed training order.
  // Also keep the first recovery over the immediate predecessor.
  const fresh=records.filter(t=>t.won&&!t.bank&&!t.reach)
  const selected=[...Map.groupBy(fresh,t=>t.players)].map(([,rows])=>rows[0])
  const rescue=records.find(t=>t.won&&t.bank&&!t.reach)
  if(rescue)selected.push(rescue)
  return selected
}
function inputs(){
  const a=earlier.readTrial('hard','bank'),b=later.readTrial('hard','reach')
  const c=trials.readTrial('hard','muster')
  for(const book of [a,b])assert.deepEqual(book.plan.tasks,c.plan.tasks)
  const records=c.jobs.map((job,j)=>{
    const {id,proof}=job,run=trials.unpack(job)
    const first=earlier.unpack(a.jobs[j]),second=later.unpack(b.jobs[j])
    for(const [book,value] of [[a,first],[b,second],[c,run]]){
      assert.deepEqual(book.rows[j],value.row)
      assert.deepEqual(value.row.results.control,run.row.results.control)
    }
    const {data,row}=run
    for(const e of data.events)if(e.lanes){
      assert.equal(new Set(e.lanes.map(u=>u.id)).size,e.lanes.length)
      assert.equal(new Set(e.lanes.map(u=>u.point)).size,e.lanes.length)
    }
    const winds=data.trace.filter(([k,r,t])=>k===row.seat&&t.kind==='use'&&t.item==='tailwind')
    return {j,id,players:row.players,seat:row.seat,mode:proof.row.config.victory,
      bank:first.row.results.trial.win,reach:second.row.results.trial.win,won:row.results.trial.win,
      sameBank:first.data.hash===data.hash,sameReach:second.data.hash===data.hash,
      branch:data.events[0]?.doctrine??null,pressure:data.events[0]?.pressure??null,
      uses:winds.length,ordered:data.events.filter(e=>e.action.kind==='use'&&e.action.item==='tailwind').length,
      result:row.results.trial,link:row.link}
  })
  const selected=choose(records).map(r=>{
    const job=c.jobs[r.j],proof=job.proof
    const g=open(proof.row.config)
    let origin
    try{origin=initial(g.s)}finally{g.dispose()}
    assert.equal(origin.combat,job.base.combat)
    return {j:r.j,id:r.id,origin,proof:digest(proof),vsReach:r.mode!=='eliminate'}
  })
  const plan={revision,parents:[a,b,c].map(db=>[db.key,db.summary.hash]),records:digest(records),
    selected,streams:[9,10,11]}
  return {plan,records,db:c}
}
function playGame(M,{proof,origin,stream},start){
  const create=config=>{
    const g=open(config)
    try{
      assert.deepEqual(initial(g.s),origin)
      g.s.rng=combat(origin.combat,stream)
      assert.deepEqual(initial(g.s),{...origin,combat:g.s.rng})
      return g
    }catch(e){g.dispose();throw e}
  }
  return bind(create,play,digest,assert,adaptiveDriver,traceHash)(M,proof,start)
}
function verifyPair(job,trial){
  const {proof,stream,origin,id,vsReach}=job
  const {base,candidate}=trial
  assert.deepEqual(base.events,[])
  assert.equal(base.combat,combat(origin.combat,stream))
  assert.equal(base.terrain,proof.row.terrain)
  const ref={proof,base}
  const original=check(ref,base),result=check(ref,candidate)
  assert.equal(!!trial.previous,vsReach)
  const previous=vsReach?check(ref,trial.previous):original
  return {id,stream,combat:base.combat,original,previous,result,
    branch:candidate.events[0]?.doctrine??null}
}
if(workerData===tag){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const M=runtime()
  installKnownForts(M)
  await batch(url,tag,null,job=>{
    const {file,key,proof,vsReach}=job
    assert.equal(digest(proof),job.input)
    assert.ok(!existsSync(file))
    const base=playGame(M,job,c=>v=>c.fallback(v))
    const candidate=playGame(M,job,c=>muster(M,c))
    const previous=vsReach?playGame(M,job,c=>reach(M,c)):null
    const trial={base,candidate,previous}
    const link=digest([key,trial])
    compress(file,{trial,link})
    return link
  })
}
export function describe(rows){
  const count=f=>rows.filter(f).length
  assert.ok(rows.every(t=>t.stream>8))
  assert.equal(new Set(rows.map(t=>t.combat)).size,rows.length)
  return {games:rows.length,base:count(t=>t.original.win),reach:count(t=>t.previous.win),
    wins:count(t=>t.result.win),timeouts:count(t=>t.result.timeout),
    gained:count(t=>!t.previous.win&&t.result.win),lost:count(t=>t.previous.win&&!t.result.win)}
}
export async function run({threads=2,verify=false}={}){
  assert.ok([1,2].includes(threads))
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const {plan,records,db}=inputs(),key=digest(plan)
  const dir=join(db.folder,'sensitivity',key)
  const sealed=verify||existsSync(join(dir,'summary.json')),unlock=sealed?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,sealed)
    write(dir,'records',records,sealed)
    const tasks=plan.selected.flatMap(t=>plan.streams.map(stream=>({
      id:t.id,stream,origin:t.origin,input:t.proof,proof:db.jobs[t.j].proof,vsReach:t.vsReach,
      key:digest([key,t.id,stream]),file:join(dir,'games',t.id+'-'+stream+'.json.gz')
    })))
    const todo=tasks.filter(t=>!existsSync(t.file))
    if(sealed)assert.equal(todo.length,0)
    console.log(JSON.stringify({dir,pending:todo.length,selected:plan.selected.map(t=>t.id)}))
    if(todo.length)await batch(url,tag,todo,null,threads)
    const rows=tasks.map(t=>{
      const {link,trial}=packed(t.file)
      assert.equal(link,digest([t.key,trial]))
      return {...verifyPair(t,trial),link}
    })
    const byMap=Object.fromEntries([...Map.groupBy(rows,t=>t.id)].map(([id,g])=>[id,describe(g)]))
    const list=f=>records.filter(f).map(t=>t.id)
    const summary={key,hash:digest(rows),won:list(t=>t.won),
      new:list(t=>t.won&&!t.bank&&!t.reach),lost:list(t=>!t.won&&(t.bank||t.reach)),byMap,
      scope:'Paired combat sensitivity on selected training recoveries. No unseen maps.'}
    write(dir,'rows',rows,sealed)
    write(dir,'summary',summary,sealed)
    console.log(JSON.stringify(summary))
    return {summary,rows,dir}
  }finally{unlock()}
}
if(import.meta.main&&isMainThread){
  const {values}=parseArgs({options:{threads:{type:'string'},verify:{type:'boolean'}}})
  await run({threads:Number(values.threads??2),verify:values.verify})
}
