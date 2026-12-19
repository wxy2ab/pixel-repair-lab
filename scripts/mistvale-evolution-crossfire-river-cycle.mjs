// An independent, content-addressed replay of a stalled River generation.
// Read only sealed training assignments. Never rewrite the original model.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {lock} from './train-mistvale-v13-auto.mjs'
import {read,digest,stagePath} from './mistvale-v13-auto-jobs.mjs'
import {version,root,unpack} from './mistvale-evolution-jobs.mjs'
import {simulation,extendedBatch} from './mistvale-evolution-workers.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {evaluate} from './mistvale-v13-auto-gate.mjs'
import {prepare,verifyGame} from './mistvale-evolution-compass-river-check.mjs'
import {checkRow} from './mistvale-evolution-quota-labels.mjs'
import {river} from './mistvale-evolution-rank-repair-cohort.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {signature} from './mistvale-evolution-river-distinct.mjs'
import {train} from './mistvale-evolution-crossfire-river-learn.mjs'

export const home=join(root,'training/mistvale/evolution/crossfire-river')
const revision=version([import.meta.url,'mistvale-v13-auto-gate.mjs',...['crossfire-river-learn',
  'bastion-river','bastion-river-gate','bastion-river-queue','river-distinct','transfer','fit',
  'support','compass-river-check','quota-labels','quota-source','reactive-fit'].map(k=>'mistvale-evolution-'+k+'.mjs')])
export function select(jobs,perSide){
  assert.ok(Number.isSafeInteger(perSide)&&perSide>=1&&perSide<=64)
  const slots=jobs.filter(j=>j.rival==='champion').toSorted((a,b)=>a.i-b.i)
  const selected=[2,3,4].flatMap(sides=>{
    const g=slots.filter(t=>t.config.sides===sides)
    assert.ok(g.length>=perSide,'Incomplete stratum')
    return g.slice(0,perSide)
  })
  assert.equal(new Set(selected.map(t=>t.i)).size,selected.length)
  assert.equal(new Set(selected.map(t=>t.config.seed)).size,selected.length)
  assert.ok(selected.every(t=>Number.isSafeInteger(t.config.seed)&&t.config.seed>0&&
    t.config.seed<0x80000000&&Number.isInteger(t.seat)&&t.seat>=0&&t.seat<t.config.sides))
  return selected.toSorted((a,b)=>a.i-b.i)
}
function inputs(stage,prior,fit,perSide,seen,terrain){
  const commit=read(join(stagePath(river,stage),'summary.json'))
  assert.equal(commit.stage,stage)
  assert.equal(commit.hashes.prev,prior)
  assert.equal(commit.source,fit.source)
  const p=prepare({stage})
  assert.ok(p.plan&&p.plan.prior===prior)
  assert.deepEqual(p.plan.weights.base,fit.champion)
  assert.equal(p.plan.engine,simulation())
  const chosen=select(p.plan.slots.map(t=>t.job),perSide)
  const rows=chosen.map(job=>{
    const key=digest([p.plan.search,'search',job,undefined,p.plan.budget])
    const r=unpack({key,job,file:p.searchFile(job.i)})
    checkRow(r,job,p.plan.budget)
    assert.equal(traceHash(r.trace),r.root.hash)
    assert.ok(!seen.has(job.config.seed)&&!terrain.has(r.terrain),'Repeated map in forward panels')
    seen.add(job.config.seed);terrain.add(r.terrain)
    const {probe,...task}=job
    return {job:task,key,hash:digest(r),terrain:r.terrain,base:r.root,trace:r.trace}
  })
  return {commit:digest(commit),search:p.plan.search,rows}
}
export function assess(rows){
  const gate=evaluate(rows)
  const changed=rows.filter(r=>r.base.hash!==r.candidate.hash).length
  const net=gate.gained-gate.lost
  const extraTimeouts=gate.candidate.timeouts-gate.base.timeouts
  const slow=gate.candidate.attacksPerTurn<.97*gate.base.attacksPerTurn
  const reason=!changed?'no-command-change':net<0?'win-regression':
    extraTimeouts>0?'more-timeouts':slow?'slower-attacks':!net?'flat':
    gate.scoreDelta<=0?'score-regression':'positive-training-signal'
  return {changed,net,extraTimeouts,slow,reason,gate}
}
export function pick(entries){
  assert.ok(entries.length)
  // Prespecified ranking for a single forward trial, not a promotion.
  return entries.toSorted((a,b)=>b.stats.net-a.stats.net||a.stats.extraTimeouts-b.stats.extraTimeouts||
    Number(a.stats.slow)-Number(b.stats.slow)||b.stats.gate.scoreDelta-a.stats.gate.scoreDelta||
    b.stats.changed-a.stats.changed||a.index-b.index)[0].index
}
export function next(a,b){
  const positive=t=>t.reason==='positive-training-signal'
  if(positive(a)&&positive(b))return 'repeat-on-more-training-maps'
  if(!a.changed||!b.changed)return 'increase-tactical-coverage'
  if(a.net*b.net<0)return 'retrain-for-transfer'
  return 'rotate-tactical-family'
}
function paired(row,job,control){
  const outcome=verifyGame(row,job,control.terrain)
  const trace=control.trace
  let offset=0
  while(offset<row.trace.length&&offset<trace.length&&
    JSON.stringify(row.trace[offset])===JSON.stringify(trace[offset]))offset++
  let first=null
  if(offset<row.trace.length||offset<trace.length){
    assert.equal(trace[offset]?.[0],job.seat)
    assert.deepEqual(row.trace[offset]?.slice(0,2),trace[offset].slice(0,2))
    first={offset,round:trace[offset][1],before:trace[offset][2],after:row.trace[offset][2],
      prefix:traceHash(trace.slice(0,offset))}
  }
  assert.equal(!!first,outcome.hash!==control.base.hash)
  return {i:job.i,terrain:control.terrain,seed:job.config.seed,seat:job.seat,sides:job.config.sides,
    base:control.base,candidate:outcome,first,proof:digest(row)}
}
export async function cycle({stage=31,perSide=4,threads=1,verify=false,progress=()=>{}}={}){
  assert.ok([1,2].includes(threads))
  const fit=train(stage)
  const plan={revision,engine:simulation(),stage,perSide,recipe:'first champion jobs per player count',
    fit:digest(fit),models:fit.models.map(signature)}
  const key=digest(plan),folder=join(home,'cycles',key)
  const done=verify||existsSync(join(folder,'summary.json'))
  const release=done?()=>{}:lock(folder)
  try{
    const record=(name,v)=>write(folder,name,v,done)
    record('plan',plan);record('fit',fit)
    const pool={champion:fit.champion}
    const seeds=new Set(fit.trainingSeeds),terrain=new Set()
    const run=async (n,prior,ids)=>{
      const input=inputs(n,prior,fit,perSide,seeds,terrain)
      const panel={n,prior,models:ids,search:input.search,rows:input.rows.map(({trace,...t})=>t)}
      const id=digest([key,panel]),name='stage-'+n
      record(name+'-panel',panel)
      const tasks=input.rows.flatMap(({job})=>ids.map(i=>({type:'play',job,weights:fit.models[i],
        file:join(folder,'games',n+'-'+job.i+'-'+i+'.json.gz')})))
      const games=await extendedBatch({tasks,pool,source:id,threads,verify:done,progress:(j,k)=>progress(n,j,k)})
      assert.equal(games.length,tasks.length)
      const results=ids.map((index,i)=>{
        const rows=input.rows.map((t,j)=>paired(games[j*ids.length+i],t.job,t))
        const groups=Object.fromEntries([...Map.groupBy(rows,r=>r.sides)].map(([k,g])=>[k,assess(g)]))
        return {index,kind:Object.keys(fit.models[index].heads)[0],stats:assess(rows),groups,rows}
      })
      const result={stage:n,commit:input.commit,id,results}
      record(name+'-results',result)
      return result
    }
    const first=await run(stage+1,fit.commit,fit.models.map((_,i)=>i))
    const selected=pick(first.results)
    const chosen=first.results.find(r=>r.index===selected)
    record('selection',{stage:stage+1,proof:digest(first),selected,model:fit.models[selected]})
    const second=await run(stage+2,first.commit,[selected])
    const tested=second.results[0]
    const compact=t=>({index:t.index,kind:t.kind,...t.stats})
    const summary={key,stage,through:stage+2,reason:fit.reason,duplicates:fit.original.options[0].duplicates,
      screen:first.results.map(compact),selected,forward:compact(tested),action:next(chosen.stats,tested.stats),
      selectionHash:digest(first),forwardHash:digest(second),trainingOnly:true,promotion:false,
      played:first.results.reduce((s,r)=>s+r.rows.length,0)+tested.rows.length}
    record('summary',summary)
    return {key,folder,summary,fit,first,second}
  }finally{release()}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{stage:{type:'string'},perSide:{type:'string'},threads:{type:'string'},
    verify:{type:'boolean'},run:{type:'boolean'}}})
  assert.ok(!!v.run!==!!v.verify,'Choose --run or --verify')
  const {folder,summary}=await cycle({stage:Number(v.stage??31),perSide:Number(v.perSide??4),
    threads:Number(v.threads??1),verify:!!v.verify,progress:(n,j,k)=>console.error(n,j+'/'+k)})
  console.log(JSON.stringify({folder,summary}))
}
