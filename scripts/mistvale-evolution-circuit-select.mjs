// Estimate when a locally safer position is worth taking. All decisions
// from a terrain are assigned to the same fold. Selection uses only the
// two predesignated training blocks, never an arena or a later block.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {version} from './mistvale-evolution-jobs.mjs'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {treeRule} from './mistvale-evolution-council-fit.mjs'
import {home} from './mistvale-evolution-circuit-data.mjs'
import {readGames,rules,summarize} from './mistvale-evolution-circuit-games.mjs'
import {frozen as risk} from './mistvale-evolution-circuit-fit.mjs'
import {allows} from './mistvale-evolution-circuit-policy.mjs'

const revision=version([import.meta.url,...['circuit-policy','circuit-games','circuit-fit','circuit-vector',
  'council-fit','rendezvous-learn'].map(n=>'mistvale-evolution-'+n+'.mjs')])
export const dir=join(home,'select',revision)
export function utility(row){
  const {staged,safer}=row.results
  const win=Number(safer.win)-Number(staged.win)
  let team=0,actor=0
  if(row.pair?.every(Boolean)){
    const [a,b]=row.pair
    team=Math.tanh((a.casualties-b.casualties)/2)
    actor=Math.tanh((a.lost-b.lost+b.dealt-a.dealt)/25)
  }
  return {win,team,actor}
}
export function heads(rows){
  const examples=rows.filter(r=>r.decision).map(r=>({key:r.terrain,x:r.decision.x,...utility(r)}))
  const head=label=>treeRule(examples.map(t=>({...t,y:label(t)})),{cut:1e-5,min:7,seed:4143})
  return {all:true,team:head(t=>.7*t.win+.25*t.team+.05*t.actor),victory:head(t=>t.win),
    survive:head(t=>.45*t.win+.3*t.team+.25*t.actor)}
}
export function selected(rows,accept){
  return rows.map(t=>!t.decision||allows(accept,t.decision.x)?t:
    {...t,decision:null,pair:null,results:{...t.results,safer:t.results.staged}})
}
export function folds(rows,groups){
  const output={}
  for(const group of groups){
    const train=rows.filter(t=>t.index!==group),test=rows.filter(t=>t.index===group)
    const terrains=new Set(train.map(t=>t.terrain))
    assert.ok(train.length&&test.length&&!test.some(t=>terrains.has(t.terrain)))
    for(const [name,accept] of Object.entries(heads(train))){
      output[name]??=[]
      output[name].push(...selected(test,accept))
    }
  }
  return Object.fromEntries(Object.entries(output).map(([k,v])=>[k,summarize(v)]))
}
export function choose(stats){
  // Always enter an observable candidate in the independent test.
  // Breaking ties favors fewer forfeited wins, then fewer casualties.
  const min=Math.max(1,Math.ceil(stats.all.changed*.12))
  const candidates=Object.keys(stats).filter(k=>stats[k].changed>=min)
  const cost=r=>r.new.casualties-r.base.casualties
  candidates.sort((a,b)=>stats[b].safer-stats[a].safer||stats[a].losses-stats[b].losses||cost(stats[a])-cost(stats[b]))
  return candidates[0]??'all'
}
export function train(verify=false){
  const indices=[8,9],panels=indices.map(readGames)
  const rows=panels.flatMap(p=>p.rows)
  const stats=folds(rows,indices),name=choose(stats),all=heads(rows)
  const f=risk(),{model:base}=rules(10)
  assert.ok(rows.every(t=>f.plan.maps.includes(t.terrain)))
  const model={...base,accept:all[name]||true}
  const plan={revision,source:f.key,indices,training:panels.map(p=>p.summary),maps:f.plan.maps,stats,name,
    alternatives:digest(all),model:digest(model)}
  const key=digest(plan),sealed=verify||existsSync(join(dir,'seal.json'))
  for(const [k,value] of Object.entries({model,plan,alternatives:all,seal:{key}}))write(dir,k,value,sealed)
  console.log(JSON.stringify({dir,key,name,stats:Object.fromEntries(Object.entries(stats).map(([k,t])=>
    [k,[t.changed,t.staged,t.safer,t.gains,t.losses,t.base.casualties,t.new.casualties]]))}))
  return {key,plan,model}
}
export function frozen(){
  const {key}=read(join(dir,'seal.json')),plan=read(join(dir,'plan.json')),model=read(join(dir,'model.json'))
  assert.equal(plan.revision,revision)
  assert.equal(key,digest(plan))
  assert.equal(plan.model,digest(model))
  assert.equal(plan.source,risk().key)
  return {key,plan,model}
}
if(import.meta.main)train(process.argv.includes('--verify'))
