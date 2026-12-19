// Forward contest only. Read the live deployment when the official
// search stage exists. Never acquire River's lock or write to its paths.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {extendedBatch} from './mistvale-evolution-workers.mjs'
import {search} from './mistvale-evolution-search.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {assignments,prepared,forward} from './mistvale-evolution-quota-source.mjs'
import {frozen} from './mistvale-evolution-quota-fit.mjs'
import {checkRow,comparison} from './mistvale-evolution-quota-labels.mjs'

export function options(args){
  const {values:v}=parseArgs({args,options:{candidate:{type:'string'},threads:{type:'string'},
    run:{type:'boolean'},status:{type:'boolean'},verify:{type:'boolean'},repeat:{type:'boolean'}}})
  assert.match(v.candidate??'',/^[a-f0-9]{64}$/,'Use --candidate with the frozen quota key')
  const flags=['run','status','verify','repeat'].filter(k=>v[k])
  assert.ok(flags.length<=1,'Choose one operation')
  const threads=Number(v.threads??1)
  assert.ok(Number.isInteger(threads)&&threads>=1&&threads<=2)
  return {candidate:v.candidate,mode:flags[0]??'status',threads}
}
export function design(fit,opening){
  assert.ok(opening,'Stage 26 has not opened')
  const {env,model,key,maps}=fit,{pool:base,request}=opening
  const jobs=assignments(env.config,forward).filter(t=>t.probe)
  assert.equal(jobs.length,Math.ceil(env.config.maps/4))
  assert.equal(new Set(jobs.map(t=>t.config.seed)).size,jobs.length)
  assert.ok(jobs.every(t=>!maps.seeds.includes(t.config.seed)))
  const pool={...base,challenger:model}
  assert.ok(pool.planner&&pool.champion&&pool.previous)
  const plan={parent:key,forward,request,model:digest(model),baseline:digest(base.planner),
    active:base.planner.stage,budget:env.config.budget,pool:digest(pool),jobs}
  const source=digest(plan)
  const dir=join(fit.dir,'search-'+forward,source)
  const tasks=jobs.map(job=>({type:'search',budget:plan.budget,job,file:join(dir,'games',job.i+'.json.gz')}))
  return {dir,source,plan,pool,tasks}
}
export function assess(design,maps,rows){
  const {source,tasks,plan}=design
  assert.equal(rows.length,tasks.length)
  const seen=new Set(maps.terrains)
  const ids=rows.map((row,j)=>{
    const t=tasks[j]
    assert.ok(t.job.probe&&row.probe)
    checkRow(row,t.job,t.budget)
    assert.ok(!seen.has(row.terrain),'Repeated board')
    seen.add(row.terrain)
    return [row.i,digest(row)]
  })
  const {outcomes,gate,arms}=comparison(rows,plan.budget)
  const changed=outcomes.filter(t=>t.base.hash!==t.candidate.hash)
  const won=outcomes.filter(t=>!t.base.win&&t.candidate.win).map(t=>t.i)
  const lost=outcomes.filter(t=>t.base.win&&!t.candidate.win).map(t=>t.i)
  assert.equal(won.length,gate.gained)
  assert.equal(lost.length,gate.lost)
  const summary={source,parent:plan.parent,stage:forward,profile:'search',ids,hash:digest(outcomes),
    active:plan.active,paired:rows.length,changed:changed.length,arms,gate,won,lost,published:false}
  return {summary,outcomes}
}
export async function trial({candidate,mode='status',threads=1}){
  assert.ok(['run','status','verify','repeat'].includes(mode))
  assert.ok(Number.isInteger(threads)&&threads>=1&&threads<=2)
  const fit=frozen(candidate),opening=prepared(fit.env)
  if(!opening){
    assert.equal(mode,'status','Stage 26 not yet available. No contest started')
    return {candidate,stage:forward,state:'waiting-for-official-stage',started:false}
  }
  const db=design(fit,opening)
  const {plan,source,tasks,pool,dir}=db
  const sealed=existsSync(join(dir,'summary.json'))
  if(mode==='status')return {candidate,stage:forward,dir,source,
    state:sealed?'sealed':'ready',completed:tasks.filter(t=>existsSync(t.file)).length,total:tasks.length}
  const verify=mode!=='run'||sealed
  assert.ok(!verify||sealed,'No sealed contest to verify')
  const release=verify?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,verify)
    const rows=await extendedBatch({tasks,pool,source,threads,verify})
    const {summary,outcomes}=assess(db,fit.maps,rows)
    write(dir,'outcomes',outcomes,verify)
    write(dir,'summary',summary,verify)
    if(mode==='repeat'){
      assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
      runtime()
      // Repeat both matched arms, including every discarded branch.
      for(const [j,t]of tasks.entries()){
        const fresh=search(t.job,pool,t.budget)
        assert.equal(digest(fresh),digest(rows[j]),'Non-identical unaided replay on '+t.job.i)
      }
      write(dir,'repeat',{source,hash:digest(summary),pairs:rows.length},existsSync(join(dir,'repeat.json')))
    }
    return {dir,summary}
  }finally{release()}
}
if(import.meta.main)console.log(JSON.stringify(await trial(options(process.argv.slice(2)))))
