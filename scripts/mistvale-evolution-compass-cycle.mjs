// Lock an incumbent and its search order before accepting the next block.
// Keep all three counterfactuals. Train solely from search panels.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {panel as collectBase} from './mistvale-evolution-routing-games.mjs'
import {run as collectReference} from './mistvale-evolution-council-games.mjs'
import {frozen as intent} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {dependencies,home,setup,ledger,run as collectBranches} from './mistvale-evolution-compass-games.mjs'
import {learn,evaluate,compare} from './mistvale-evolution-compass-learn.mjs'

export const revision=version([import.meta.url,...[...dependencies,'compass-games','compass-learn',
  'council-fit','rendezvous-learn','routing-games','council-games'].map(n=>'mistvale-evolution-'+n+'.mjs')])
export const folder=join(home,'cycle',revision)
const item=(index,name)=>join(folder,String(index),name+'.json')
export function frozen(index=11){
  assert.ok(Number.isInteger(index)&&index>=7)
  const plan=read(item(index,'plan')),summary=read(item(index,'summary'))
  const model=read(item(index,'model')),ranker=read(item(index,'planner'))
  const key=read(item(index,'seal')).key
  assert.equal(plan.revision,revision)
  assert.equal(plan.index,index)
  assert.equal(digest(plan),summary.plan)
  assert.equal(digest(model),summary.model)
  assert.equal(digest(ranker),summary.planner)
  assert.equal(digest(summary),key)
  assert.equal(plan.maps.length,36*(index-3))
  assert.equal(new Set(plan.maps).size,plan.maps.length)
  return {key,plan,summary,model,ranker}
}
export function disjoint(known,next){
  const maps=[...known,...next]
  assert.equal(new Set(maps).size,maps.length,'Training map present in both periods')
  return maps
}
export function view(training){
  return {planner:training.ranker,rule:training.model.rule}
}
export async function forward(rows,prior,first){
  const runs=await compare(view(prior),rows,view(first))
  const scores=evaluate(rows,{previous:prior.model.rule,initial:first.model.rule,
    keep:'keep',march:'march',group:'group'})
  return {runs,summary:{scores,budget:runs.map(({log,...t})=>t),hash:digest(runs)}}
}
export async function cycle({through=11,threads=4,verify=false,collect=false}={}){
  assert.ok(Number.isInteger(through)&&through>=7&&through<=16383)
  assert.ok(!(collect&&verify))
  const fit=intent(),rows=[],history=[]
  let prior=null,first=null,maps=[]
  for(let index=7;index<=through;index++){
    const dir=join(folder,String(index))
    const sealed=verify||existsSync(join(dir,'seal.json'))
    const priorModel=prior?.key??null
    if(collect&&!sealed&&index>=12){
      await collectBase({index,threads})
      await collectReference({indices:[index],threads})
    }
    const db=setup(index)
    maps=disjoint(maps,db.plan.maps)
    assert.ok(!maps.some(k=>fit.plan.terrains.includes(k)))
    const plan={index,revision,prior:priorModel,intent:fit.seal.key,maps,history:history.slice(),batch:db.key}
    write(dir,'plan',plan,sealed||existsSync(item(index,'plan')))
    if(collect&&!sealed)await collectBranches({index,threads})
    const data=ledger(db)
    const block=data.rows
    assert.ok(block.every(r=>db.plan.maps.includes(r.terrain)))
    const report=prior?await forward(block,prior,first):null
    if(report)write(dir,'runs',report.runs,sealed)
    history.push(digest(data.summary))
    rows.push(...block)
    const stage=learn(rows),model={intent:fit.model.x,rule:stage.rule}
    const summary={plan:digest(plan),history:history.slice(),n:rows.length,block:data.summary,
      forward:report?.summary??null,cross:stage.cross,choice:stage.choice,
      aheadOfKeep:stage.better,model:digest(model),planner:digest(stage.planner)}
    const key=digest(summary)
    write(dir,'model',model,sealed)
    write(dir,'planner',stage.planner,sealed)
    write(dir,'summary',summary,sealed)
    write(dir,'seal',{key},sealed)
    prior=frozen(index)
    first??=prior
    console.log(JSON.stringify({dir,key,choice:stage.choice,ahead:stage.better,count:rows.length,
      pairs:stage.planner.n,opportunities:data.summary.trigger,extra:data.summary.rescued,
      forward:report?.summary.scores.previous,half:report?.summary.budget.filter(t=>t.share===.5).map(t=>t.wins)}))
  }
  return prior
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{through:{type:'string'},threads:{type:'string'},collect:{type:'boolean'},verify:{type:'boolean'}}})
  await cycle({...v,through:Number(v.through??11),threads:Number(v.threads??4)})
}
