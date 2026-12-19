// New policy proposals only. Historical path edits are a biased sample,
// never a ground-truth rollout of the complete strategy controller.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest,read,stagePath} from './mistvale-v13-auto-jobs.mjs'
import {packed,version,root} from './mistvale-evolution-jobs.mjs'
import {river} from './mistvale-evolution-rank-repair-cohort.mjs'
import {assignments} from './mistvale-evolution-quota-source.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {signature} from './mistvale-evolution-river-distinct.mjs'
import {ledger} from './mistvale-evolution-bastion-river.mjs'
import {choose} from './mistvale-evolution-bastion-river-queue.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'

export const home=join(root,'training/mistvale/evolution/concert-repair')
const path=(n,k)=>join(stagePath(river,n),k+'.json')
const revision=version([import.meta.url,...['bastion-river','bastion-river-queue','bastion-river-gate',
  'river-distinct','quota-source','rescue','jobs'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const round=n=>Number(n.toFixed(7))
const sum=xs=>xs.reduce((a,b)=>a+b,0)
const count=(xs,f)=>xs.filter(f).length
export function record(row,stage){
  const {seat,config,root,trace,terrain}=row
  assert.ok(Number.isSafeInteger(config.seed)&&config.seed>0&&config.seed<0x80000000)
  assert.equal(root.hash,traceHash(trace))
  assert.equal(root.win,root.winner===seat)
  const pairs=new Map()
  const trials=[row,row.probe].filter(Boolean).flatMap(r=>r.trials)
    .filter(t=>t.kind==='strategy'&&t.parent===-1).sort((a,b)=>a.offset-b.offset)
  for(const t of trials){
    const pair=t.b.name+'>'+t.a.name
    assert.equal(t.naturalIndex,0)
    assert.equal(t.before,root.score)
    assert.equal(t.after.win,t.after.winner===seat)
    const prefix=trace.slice(0,t.offset)
    assert.equal(t.prefix,traceHash(prefix))
    assert.equal(t.after.hash,traceHash(prefix.concat(t.suffix)))
    const item={pair,offset:t.offset,prefix:t.prefix,round:t.round,hash:t.after.hash,win:t.after.win,
      timeout:t.after.timeout,changed:t.after.hash!==root.hash,gain:t.gain}
    const seen=pairs.get(pair)
    if(!seen)pairs.set(pair,item)
    else if(seen.offset===item.offset)assert.deepEqual(seen,item)
  }
  return {stage,i:row.i,seed:config.seed,terrain,seat,rival:row.rival,sides:config.sides,win:root.win,
    timeout:root.timeout,hash:root.hash,edits:[...pairs.values()]}
}
function batch(stage,config,prior){
  const commit=read(path(stage,'summary'))
  assert.equal(commit.source,prior.source)
  assert.equal(commit.champion,prior.champion.stage)
  const jobs=assignments(config,stage),rows=jobs.map(task=>{
    const {row,hash}=packed(join(stagePath(river,stage),'search',task.i+'.json.gz'))
    for(const k of ['i','rival','seat','config'])assert.deepEqual(row[k],task[k])
    assert.equal(digest(row),hash)
    return row
  })
  assert.equal(commit.hashes.search,digest(rows))
  const fitted=read(path(stage,'fit')).model
  const submitted=read(path(stage,'model'))
  return {receipt:{stage,commit:digest(commit),search:commit.hashes.search,
    fit:signature(fitted),submitted:signature(submitted)},rows:rows.map(t=>record(t,stage))}
}
export function profile(xs){
  const wins=count(xs,t=>t.win),losses=xs.length-wins
  const rescued=count(xs,t=>!t.win&&t.edit.win),broken=count(xs,t=>t.win&&!t.edit.win)
  const extra=count(xs,t=>t.edit.timeout)-count(xs,t=>t.timeout)
  return {n:xs.length,wins,losses,rescued,broken,extra,changed:count(xs,t=>t.edit.changed),
    net:rescued-broken,rescueRate:losses?round(rescued/losses):null,breakRate:wins?round(broken/wins):null}
}
// Standardize the two conditional rates to the actual all-root champion
// matchup. Four neutral observations shrink each toward 10%, especially
// when there were very few opportunities to break a win.
export function value(s,p){
  assert.ok(Number.isFinite(p)&&p>=0&&p<=1)
  const rescue=(s.rescued+.4)/(s.losses+4),harm=(s.broken+.4)/(s.wins+4)
  return round((1-p)*rescue-p*harm-.25*Math.max(0,s.extra)/Math.max(1,s.n))
}
export function rank(rows){
  const refs=rows.filter(t=>t.rival==='champion')
  assert.ok(refs.length)
  const prior=count(refs,t=>t.win)/refs.length
  const entries=rows.flatMap(t=>t.edits.map(edit=>({...t,edit})))
  const alternatives=[]
  for(const [pair,g] of Map.groupBy(entries,t=>t.edit.pair)){
    const all=profile(g),vsChampion=profile(g.filter(t=>t.rival==='champion'))
    const folds=Array.from(new Set(rows.map(t=>t.stage)),stage=>({
      stage,leaveOneOut:value(profile(g.filter(t=>t.stage!==stage)),prior)
    }))
    const score=value(all,prior),floor=Math.min(...folds.map(t=>t.leaveOneOut))
    const eligible=all.wins>=10&&all.losses>=30&&all.rescued>=3&&vsChampion.n>=12&&
      all.changed>=24&&vsChampion.net>=0&&floor>0
    alternatives.push({pair,all,vsChampion,folds,score,floor,eligible,
      merit:round((score+floor)/2)})
  }
  alternatives.sort((a,b)=>b.merit-a.merit||b.all.n-a.all.n||a.pair.localeCompare(b.pair))
  return {prior:round(prior),refs:refs.length,maps:rows.length,alternatives}
}
export function encode(pair,stage){
  assert.match(pair,/^[a-z]+>[a-z]+$/)
  const [from,to]=pair.split('>')
  assert.notEqual(from,to)
  return {schema:1,stage,heads:{strategy:{trees:[['achoice_'+to,0,0,['bchoice_'+from,0,0,1]]],margin:.25}},strategyLimit:1}
}
export function propose(prior,candidate,rated,receipts){
  assert.equal(candidate.stage,prior.through+1)
  const fallback=choose({prior,proposals:[candidate]})
  const earlier=new Set(receipts.map(t=>t.fit))
  const blocked=earlier.has(signature(candidate))||!fallback.weights
  const pool=blocked?rated.alternatives.filter(t=>t.eligible).map(t=>encode(t.pair,candidate.stage)):[candidate]
  const proposals=pool.filter(m=>!earlier.has(signature(m)))
  const queue=proposals.length?choose({prior,proposals}):null
  return {blocked,fallback,queue,model:queue?.weights??null,
    action:queue?.weights?(blocked?'screen-replacement':'screen-original'):'collect-missing-outcomes'}
}
export function fit({stage=34,verify=false}={}){
  const prior=ledger(stage)
  assert.deepEqual(prior.champion,{schema:1,stage:0,heads:{}})
  const config=read(join(river,'config.json')),rows=[],links=[]
  for(let n=stage-7;n<=stage;n++){
    const b=batch(n,config,prior)
    rows.push(...b.rows);links.push(b.receipt)
  }
  assert.equal(rows.length,new Set(rows.map(r=>r.seed)).size)
  assert.equal(rows.length,new Set(rows.map(r=>r.terrain)).size)
  const old=read(path(stage,'fit')).model
  const original={...old,stage:stage+1}
  const scores=rank(rows),decision=propose(prior,original,scores,links.slice(0,-1))
  const plan={stage,revision,tip:prior.tip,source:prior.source,links,rootHash:digest(rows),original,
    scores,decision,trainingOnly:true,promotion:false}
  const key=digest(plan),folder=join(home,'fit',key)
  const release=verify?()=>{}:lock(folder)
  try{
    write(folder,'plan',plan,verify)
    write(folder,'evidence',rows,verify)
  }finally{release()}
  return {key,folder,plan,rows}
}
if(import.meta.main){
  const {key,plan}=fit({verify:process.argv.includes('--verify')})
  console.log(key,plan.scores.prior,plan.decision.action)
  console.table(plan.scores.alternatives.filter(t=>t.all.n>=35).map(t=>({pair:t.pair,n:t.all.n,wins:t.all.wins,
    rescued:t.all.rescued,broken:t.all.broken,score:t.score,floor:t.floor,eligible:t.eligible})))
}
