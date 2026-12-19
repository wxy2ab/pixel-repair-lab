// Prequential order: freeze from previous receipts, expose the new training
// roots, commit assignments, finish all labels, then update the next model.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {version,unpack} from './mistvale-evolution-jobs.mjs'
import {digest,read,stagePath} from './mistvale-v13-auto-jobs.mjs'
import {river} from './mistvale-evolution-rank-repair-cohort.mjs'
import {prepare} from './mistvale-evolution-compass-river-check.mjs'
import {checkRow} from './mistvale-evolution-quota-labels.mjs'
import {census} from './mistvale-evolution-river-refresh-scan.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {get} from './mistvale-evolution-truce-fit-source.mjs'
import {simulation} from './mistvale-evolution-workers.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {ledger} from './mistvale-evolution-bastion-river.mjs'
import {home,info} from './mistvale-evolution-ledger-river-source.mjs'
import {initial,queue,play,code} from './mistvale-evolution-ledger-river-play.mjs'
import {variant} from './mistvale-evolution-ledger-river-policy.mjs'
import {warm,fit,schedule,compare,feedback} from './mistvale-evolution-ledger-river-learn.mjs'

const revision=version([import.meta.url,...['ledger-river-learn','ledger-river-play','ledger-river-source','ledger-river-policy',
  'bastion-river','compass-river-check','quota-labels','rank-repair-cohort','crossfire-river-cycle'].map(k=>'mistvale-evolution-'+k+'.mjs')])
export const sealed=n=>existsSync(join(stagePath(river,n),'summary.json'))
export function context(){
  const d=initial(),prior=ledger(36)
  assert.deepEqual(prior.champion,{schema:1,stage:0,heads:{}})
  const config={revision,engine:simulation(),code,tip:prior.tip,source:prior.source,origin:d.summary,
    scope:'only sealed champion training roots; every seat assignment, all player counts',
    trainingOnly:true,promotion:false}
  const key=digest(config),folder=join(home,'cycles',key)
  return {config,key,folder,history:[warm(d)],retired:[],tip:prior.tip,previous:key}
}
export function panel(stage,prior,source){
  assert.ok(sealed(stage))
  const db=prepare({stage}),commit=get(stagePath(river,stage),'summary')
  assert.equal(db.plan.engine,simulation())
  assert.equal(db.plan.source,source)
  assert.equal(db.plan.prior,prior)
  assert.equal(commit.hashes.prev,prior)
  assert.equal(commit.source,source)
  assert.deepEqual(db.pool.champion,{schema:1,stage:0,heads:{}},'New champion needs a fresh calibration')
  const controls=db.plan.slots.map(({job})=>{
    assert.ok(job.rival==='champion'&&job.config.seed>0&&job.config.seed<0x80000000)
    const key=digest([db.plan.search,'search',job,undefined,db.plan.budget])
    const row=unpack({key,job,file:db.searchFile(job.i)})
    checkRow(row,job,db.plan.budget)
    const {probe,...slot}=job
    return {id:stage+'-'+job.i,stage,job:slot,row}
  })
  assert.equal(controls.length,db.status.boards)
  return {controls,tip:digest(commit),search:db.plan.search}
}
export function independent(history,rows){
  const seeds=new Set(),terrains=new Set()
  for(const r of [...history.flatMap(t=>t.rows),...rows]){
    assert.ok(!seeds.has(r.seed)&&!terrains.has(r.terrain),'Duplicate map')
    seeds.add(r.seed);terrains.add(r.terrain)
  }
}
function fold(state,summary,training){
  assert.equal(summary.previous,state.previous)
  assert.equal(summary.training,digest(training))
  state.history.push(training)
  state.retired.push(...summary.retired)
  state.tip=summary.tip
  state.previous=digest(summary)
}
function scan(folder,controls,model,verify){
  const dir=join(folder,'roots')
  return controls.map(c=>{
    // Resume interrupted scans from per-map receipts. A full --verify
    // reconstructs every legal menu and checks its compressed evidence.
    const path=join(dir,c.id+'.json')
    if(!verify&&existsSync(path)){
      const {row,hash}=read(path)
      assert.equal(row.input,digest(c.row))
      assert.equal(hash,digest(row))
      return row
    }
    const nodes=census(c.row),row={...info(c,nodes),labels:{}}
    variant(row.sides,row.events,model.weights,model.routes,nodes)
    write(dir,c.id,{row,hash:digest(row)},verify)
    return row
  })
}
export async function step(state,{threads=2,verify=false,progress}={}){
  const stage=state.history.at(-1).stage+1
  assert.ok(sealed(stage))
  const folder=stagePath(state.folder,stage),done=existsSync(join(folder,'summary.json'))
  const frozen=fit(state.history,state.retired)
  const forecast={stage,previous:state.previous,tip:state.tip,frozen}
  write(folder,'forecast',forecast,verify||done)
  if(done&&!verify){
    const summary=get(folder,'summary'),training=get(folder,'training')
    assert.equal(summary.forecast,digest(forecast))
    assert.equal(summary.tip,digest(get(stagePath(river,stage),'summary')))
    assert.equal(summary.plan,digest(get(folder,'plan')))
    assert.equal(summary.played,digest(get(folder,'played')))
    assert.equal(summary.comparison,digest(get(folder,'comparison')))
    fold(state,summary,training)
    assert.deepEqual(get(folder,'next'),fit(state.history,state.retired))
    return summary
  }
  const {controls,tip,search}=panel(stage,state.tip,state.config.source)
  const rows=scan(folder,controls,frozen,verify)
  independent(state.history,rows)
  const selection=schedule(rows,frozen)
  const jobs=queue(rows,selection.requests)
  const plan={forecast:digest(forecast),inputs:digest(rows),tip,search,selection,jobs}
  const source=digest(plan)
  write(folder,'plan',plan,verify)
  const played=await play({rows,controls,jobs,folder,source,verify,threads,progress})
  const training={stage,rows,assigned:selection.assigned}
  const result=compare(rows,frozen.routes),retired=feedback(frozen,result)
  const next=fit([...state.history,training],[...state.retired,...retired])
  const summary={stage,previous:state.previous,tip,forecast:plan.forecast,plan:source,
    training:digest(training),played:digest(played),comparison:digest(result),retired,
    roots:rows.length,labels:played.length,routes:frozen.routes,all:result.all,
    next:digest(next),nextRoutes:next.routes,trainingOnly:true,promotion:false}
  for(const [name,data] of Object.entries({played,training,comparison:result,next,summary}))write(folder,name,data,verify)
  fold(state,summary,training)
  return summary
}
export async function run({through=37,verify=false,threads=2,progress}={}){
  assert.ok(Number.isInteger(through)&&through>=37&&through<5000&&[1,2].includes(threads))
  const state=context(),release=verify?()=>{}:lock(state.folder)
  try{
    write(state.folder,'config',state.config,verify)
    let summary
    for(let n=37;n<=through;n++){
      if(!sealed(n)){
        assert.ok(!verify,'Training batch not sealed')
        return {folder:state.folder,key:state.key,pending:n,summary}
      }
      summary=await step(state,{verify,threads,progress})
    }
    return {folder:state.folder,key:state.key,summary}
  }finally{release()}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{through:{type:'string'},verify:{type:'boolean'},threads:{type:'string'}}})
  const result=await run({through:Number(v.through??37),threads:Number(v.threads??2),verify:v.verify,
    progress:(i,n)=>console.error(i+'/'+n)})
  const {summary:s}=result
  console.log(result.folder,result.pending??'done',s?.stage,s?.roots,s?.routes,s?.nextRoutes,s?.all.learned)
}
