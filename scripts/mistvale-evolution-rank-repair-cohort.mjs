// Extract only the River training arms. Keep the chain of local edits
// separate from the two independent, precommitted full-game interventions.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {digest,read,stagePath} from './mistvale-v13-auto-jobs.mjs'
import {root,compress,packed,unpack,version} from './mistvale-evolution-jobs.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {assignments,environmentKey} from './mistvale-evolution-quota-source.mjs'
import {account,checkRow} from './mistvale-evolution-quota-labels.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'

export const home=join(root,'training/mistvale/evolution/rank-repair')
const revision=version([import.meta.url,'mistvale-evolution-quota-labels.mjs',
  'mistvale-evolution-quota-source.mjs','mistvale-evolution-jobs.mjs','mistvale-evolution-rescue.mjs'])
export const anchor='0806fa0a413e0f1dc372b03816b1926424e5fd6f48d5a37e6091422b8fc61bce'
const prior='505f008cd4fd46424d68ece6732b6bb90208cadf3cf06d5efa8c187d86587210'
export const river=join(root,'training/mistvale/evolution/river')
const file=(k,name)=>join(stagePath(river,k),name)
export const load=(k,key)=>read(file(k,key+'.json'))
export function opening(k,env=environmentKey()){
  assert.ok(Number.isInteger(k)&&k>=5&&k<=26)
  const previous=load(k-1,'model'),summary=load(k-1,'summary')
  assert.equal(digest(previous),summary.hashes.model)
  const champion=env.config.baseline
  assert.equal(summary.champion,champion.stage)
  const active=summary.planner.active,planner=load(active,'planner')
  assert.equal(digest(planner),load(active,'summary').hashes.proposal)
  const challenger=load(k,'planner'),pool={champion,previous}
  const id=p=>digest({source:env.source,pool:p})
  const plan=load(k,'plan')
  assert.equal(plan.plans.length,1)
  assert.ok(plan.experiment)
  return {plan,challenger,previous:digest(summary),pool,
    search:id({...pool,planner,challenger}),play:id(pool),jobs:assignments(env.config,k)}
}
export function localRow(k,job,id){
  const key=digest([id,'search',job,undefined,4])
  const row=unpack({key,file:file(k,'search/'+job.i+'.json.gz'),job})
  checkRow(row,job,4)
  return row
}
function accumulate(){
  const h=createHash('sha256').update('[')
  let size=0
  return {push(t){if(size++)h.update(',');h.update(JSON.stringify(t))},end:()=>h.update(']').digest('hex')}
}
const result=(t,cost)=>({cost,win:t.win,timeout:t.timeout,score:t.score,hash:t.hash})
// Construct the only permissible input from a completed unedited game,
// one already played local edit, and two previously declared policies.
// Never pass a subsequent outcome, map identity or random stream to a ranker.
export function prefix(row,plan){
  const {seat,config,root,trace}=row
  const {mode,sides,victory,fog,size,townLimits}=config
  const first=row.trials[0],own=trace.filter(t=>t[0]===seat).map(t=>t[2])
  const n=f=>own.filter(f).length
  const a={turns:root.turns,attacks:root.attacks,rounds:root.rounds,score:root.score,
    timeout:root.timeout,actions:trace.length,mine:own.length,
    recruit:n(t=>t.kind==='recruit'),town:n(t=>t.kind==='economy'),
    hired:n(t=>t.kind==='hireHero'),supply:n(t=>t.kind==='use'),
    moves:n(t=>t.kind==='move'),skills:n(t=>t.kind==='skill')}
  assert.ok(a.mine>0)
  return {mode,sides,victory,fog,size,limit:townLimits?.actions??0,root:a,
    first:first?{kind:first.kind,round:first.round,cost:first.cost.actions,
      changed:first.changed,gain:first.gain,turns:first.after.turns}:null,
    program:plan.plans[0],experiment:plan.experiment}
}
export function extract(k,env){
  const {plan,challenger,previous,pool,search,play,jobs}=opening(k,env),commit=load(k,'summary')
  assert.equal(commit.stage,k)
  assert.equal(commit.source,env.source)
  assert.equal(commit.hashes.prev,previous)
  assert.equal(commit.hashes.proposal,digest(challenger))
  assert.equal(env.config.budget,4)
  const raw=accumulate(),programs=accumulate()
  const rows=jobs.map(job=>{
    const path=localRow(k,job,search)
    raw.push(path)
    const paid=account(path,4)
    return {i:path.i,terrain:path.terrain,seed:path.config.seed,seat:path.seat,
      prefix:prefix(path,plan),base:result(path.root,path.rootCost.actions),paid:paid.best.win,
      chain:path.trials.map(t=>({...result(t.after,t.cost.actions),parent:t.parent,accepted:t.accepted}))}
  })
  assert.equal(raw.end(),commit.hashes.search)
  for(const [name,arm,weights] of [
    ['economy','0',{...pool.champion,program:plan.plans[0]}],
    ['tactic','experiment',{...pool.champion,...plan.experiment.patch}]]){
    for(const [j,{probe,...job}] of jobs.entries()){
      const key=digest([play,'play',job,weights,undefined])
      const row=unpack({key,job,file:file(k,'program/'+job.i+'-'+arm+'.json.gz')})
      programs.push(row)
      assert.equal(row.terrain,rows[j].terrain)
      assert.equal(row.outcome.hash,traceHash(row.trace))
      assert.equal(row.outcome.win,row.result.winner===job.seat)
      rows[j][name]=result(row.outcome,row.trace.length)
    }
  }
  assert.equal(programs.end(),commit.hashes.program)
  assert.equal(rows.filter(t=>t.base.win).length,commit.originalWins)
  assert.equal(rows.filter(t=>!t.base.win&&t.tactic.win).length,commit.experiment.gate.gained)
  assert.equal(rows.filter(t=>!t.base.win&&t.economy.win).length,commit.strategy.trials[0].gate.gained)
  return rows
}
export function cohort(last=25,{audit=false,save=false}={}){
  assert.ok(last===25||last===26)
  const env=environmentKey(),groups=[],seen=new Set()
  let parent=prior
  for(let k=5;k<=last;k++){
    const record=load(k,'summary')
    assert.equal(record.hashes.prev,parent)
    assert.equal(record.source,env.source)
    parent=digest(record)
    if(k===25)assert.equal(parent,anchor)
    const folder=join(home,'source',revision,'stage-'+k)
    const path=join(folder,'games.json.gz')
    const locked=existsSync(join(folder,'summary.json'))||!save
    const rows=locked&&!audit?packed(path):extract(k,env)
    if(!locked&&!existsSync(path))compress(path,rows)
    const hash=digest(rows)
    if(audit||!locked)assert.equal(digest(packed(path)),hash)
    assert.equal(rows.length,128)
    for(const r of rows){
      assert.ok(r.seed>0&&r.seed<0x80000000&&!seen.has(r.seed)&&!seen.has(r.terrain))
      seen.add(r.seed);seen.add(r.terrain)
    }
    const summary={revision,stage:k,commit:parent,hash}
    write(folder,'summary',summary,locked)
    groups.push({summary,rows})
    if(audit||!locked)console.log(k,hash)
  }
  return groups
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{audit:{type:'boolean'},forward:{type:'boolean'}}})
  const data=cohort(v.forward?26:25,{audit:!!v.audit,save:!v.audit})
  console.log(JSON.stringify({revision,hash:digest(data.map(t=>t.summary)),stages:data.length}))
}
