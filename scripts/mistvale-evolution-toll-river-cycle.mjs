// Continuous independent replay from the previous signed one-shot run.
// No writes under ledger-river, River or any official model path.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {digest,read,stagePath} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {simulation} from './mistvale-evolution-workers.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {river} from './mistvale-evolution-rank-repair-cohort.mjs'
import {census} from './mistvale-evolution-river-refresh-scan.mjs'
import {home as archive,info} from './mistvale-evolution-ledger-river-source.mjs'
import {independent,panel,sealed} from './mistvale-evolution-ledger-river-cycle.mjs'
import {queue,play} from './mistvale-evolution-ledger-river-play.mjs'
import {fit,compare} from './mistvale-evolution-ledger-river-learn.mjs'
import {variant} from './mistvale-evolution-ledger-river-policy.mjs'
import {views} from './mistvale-evolution-ledger-river-views.mjs'
import {inputs} from './mistvale-evolution-ledger-river-shortlist.mjs'
import {enriched,transfer} from './mistvale-evolution-ledger-river-transfer.mjs'
import {design,testWinners,diagnose,decide} from './mistvale-evolution-toll-river-policy.mjs'

const revision=version([import.meta.url,'mistvale-evolution-toll-river-policy.mjs',...['source','policy','cycle','learn','play',
  'views','distinct','shortlist','transfer'].map(k=>'mistvale-evolution-ledger-river-'+k+'.mjs')])
const prior='59c4ac68871879fdbe3966ed652516b0d19c5bf12fad18fed141e383889b5a58'
const extra='11bf0fd9acff7b7d77213b8425cd2a137d1cc96fc1bed5b136a6be20bdc45e52'
export const home=join(archive,'..','toll-river')
const ledger=join(archive,'cycles',prior)
const get=(d,n)=>read(join(d,n+'.json'))
export const legacyBusy=()=>[join(archive,'follow','trainer.pid'),join(ledger,'trainer.pid'),
  join(archive,'runs','finish-38.pid')].some(p=>existsSync(p))
export const conflict=n=>n>38&&existsSync(stagePath(ledger,n))
export async function origin(){
  assert.ok(!legacyBusy(),'Waiting for the earlier run to release its locks')
  const receipt=await transfer(38,true)
  const db=await views(38),s=db.state
  assert.equal(s.key,prior)
  const folder=stagePath(ledger,38),summary=get(folder,'summary')
  const forecast=get(folder,'forecast').frozen
  const anchor=inputs(db,38)
  const controls=Object.fromEntries(anchor.references.map(k=>[k,anchor.models[k]]))
  const config={revision,cycle:prior,views:db.key,engine:simulation(),through:38,base:digest(summary),
    receipt:digest(receipt),source:s.config.source,controls:digest(controls),trainingOnly:true,promotion:false}
  const key=digest(config)
  const history=s.history.slice(0,-1),retired=s.retired.filter(t=>t.stage<38)
  const expanded=enriched(db,get(join(archive,'shortlist',extra),'played'))
  // Extras validated by transfer() may only answer command-identity checks.
  // Reassert that adding these receipts never changes the frozen weights
  // or score table for the historical training assignments.
  for(const batch of history)batch.rows=batch.rows.map(t=>expanded.rows.find(x=>x.id===t.id))
  assert.deepEqual(fit(history,retired),forecast)
  const initial={stage:38,rows:s.history.at(-1).rows,assigned:s.history.at(-1).assigned,
    contexts:db.contexts.filter(c=>c.id.startsWith('38-')),comparison:summary.comparison}
  assert.equal(digest({stage:38,rows:initial.rows,assigned:initial.assigned}),summary.training)
  assert.equal(initial.rows.length,initial.contexts.length)
  const prev=get(stagePath(ledger,37),'summary')
  assert.equal(s.tip,summary.tip)
  assert.equal(summary.previous,digest(prev))
  return {config,key,folder:join(home,'cycles',key),history,retired,controls,forecast,initial,
    contexts:db.contexts.filter(t=>!t.id.startsWith('38-')),tip:prev.tip,previous:key,
    stagnant:prev.all.learned.reason==='positive-training-signal'?0:1}
}
function inspect(state,controls,folder,verify){
  const viewDir=join(folder,'roots'),rows=[],contexts=[]
  for(const control of controls){
    const path=join(viewDir,control.id+'.json')
    const nodes=!verify&&existsSync(path)?read(path).nodes:census(control.row)
    const row={...info(control,nodes),labels:{}}
    const entry={input:row.input,hash:digest(nodes),nodes}
    write(viewDir,row.id,entry,verify)
    rows.push(row)
    contexts.push({id:row.id,nodes})
  }
  return {rows,contexts}
}
function addReference(state,stage){
  // The signed single-head model is a comparator only, and is never
  // inserted into training outcomes. Multi-head deployment is not inferred.
  const original=stagePath(river,stage),m=get(original,'model'),commit=get(original,'summary')
  assert.equal(commit.hashes.model,digest(m))
  if(m.heads.strategy&&m.strategyLimit===1)
    state.controls['river-'+stage]={schema:1,stage,heads:{strategy:m.heads.strategy},strategyLimit:1}
  state.controls['used-'+stage]=state.forecast.weights
}
async function epoch(state,{threads,verify,rescan,progress}){
  const stage=state.forecast.stage
  assert.equal(stage,state.history.at(-1).stage+1)
  assert.ok(!legacyBusy()&&!conflict(stage),'Previous worker or duplicate experiment detected')
  const folder=stagePath(state.folder,stage)
  const done=verify||existsSync(join(folder,'summary.json'))
  const forecast={stage,prior:state.previous,official:state.tip,frozen:state.forecast,stagnant:state.stagnant}
  write(folder,'forecast',forecast,done)
  const {controls,tip,search}=panel(stage,state.tip,state.config.source)
  const old=stage===38
  const {rows,contexts,assigned}=old?state.initial:inspect(state,controls,folder,rescan)
  assert.equal(rows.length,controls.length)
  independent(state.history,rows)
  for(const r of rows){
    const nodes=contexts.find(c=>c.id===r.id).nodes
    assert.equal(digest(nodes),r.nodes)
    variant(r.sides,r.events,state.forecast.weights,state.forecast.routes,nodes)
  }
  // The complete one-shot trial must be reproduced from the old labels
  // *before* asking for any disjoint new labels.
  if(old)assert.equal(digest(compare(rows,state.forecast.routes)),state.initial.comparison)
  const selection=design(rows,state.forecast,{assigned,stalled:state.stagnant>0})
  const jobs=queue(rows,selection.requests)
  const plan={forecast:digest(forecast),input:digest(rows),tip,search,selection,jobs}
  const source=digest(plan)
  write(folder,'plan',plan,done)
  const played=await play({rows,controls,jobs,folder,source,verify:done,threads,progress})
  const training={stage,rows,assigned:selection.assigned}
  const comparison=compare(rows,state.forecast.routes)
  if(old)assert.equal(digest(comparison),state.initial.comparison)
  const checks=testWinners(rows,selection.stress)
  const diagnosis=diagnose(state.forecast,comparison,checks,state.stagnant)
  state.history.push(training)
  state.contexts.push(...contexts)
  state.retired.push(...diagnosis.retired)
  state.stagnant=diagnosis.stagnant
  if(!old)addReference(state,stage)
  const {next,evidence}=decide({...state,result:comparison})
  const outcome={stage,prior:state.previous,tip,forecast:digest(forecast),plan:source,
    played:digest(played),training:digest(training),comparison:digest(comparison),
    checks:digest(checks),evidence:digest(evidence),next:digest(next),diagnosis,
    routes:state.forecast.routes,candidate:next.routes,novel:evidence.novel,
    roots:rows.length,requests:selection.requests.length,extra:played.length,
    originalWinners:rows.filter(t=>t.base.win).length,
    winnerGames:played.filter(x=>rows.find(t=>t.id===x.id).base.win).length,
    all:comparison.all,trainingOnly:true,promotion:false}
  for(const [k,v] of Object.entries({played,training,comparison,checks,evidence,next,summary:outcome}))
    write(folder,k,v,done)
  state.tip=tip
  state.previous=digest(outcome)
  state.forecast=next
  return outcome
}
export async function run({through=38,threads=2,verify=false,latestOnly=false,progress}={}){
  assert.ok(Number.isInteger(through)&&through>=38&&through<5000&&[1,2].includes(threads))
  const state=await origin()
  assert.ok(!existsSync(join(state.folder,'trainer.pid')),'Active or stale writer lock. No takeover')
  const release=verify?()=>{}:lock(state.folder)
  try{
    write(state.folder,'config',state.config,verify)
    let summary
    for(let i=38;i<=through;i++){
      if(!sealed(i)){
        assert.ok(!verify,'Waiting for signed River receipt')
        return {key:state.key,pending:i,summary}
      }
      summary=await epoch(state,{threads,verify,rescan:verify&&(!latestOnly||i===through),progress})
    }
    return {key:state.key,summary}
  }finally{release()}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{through:{type:'string'},threads:{type:'string'},verify:{type:'boolean'}}})
  const {key,pending,summary:s}=await run({through:Number(v.through??38),threads:Number(v.threads??2),
    verify:v.verify,progress:(i,n)=>console.error(i+'/'+n)})
  console.log(key,pending??'done',s?.stage,s?.extra,s?.winnerGames,s?.diagnosis,s?.candidate,s?.novel)
}
