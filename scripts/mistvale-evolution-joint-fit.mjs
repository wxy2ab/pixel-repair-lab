// Learn which role proposals are worth simulating. Every target compares
// siblings at the *same* decision boundary, including the actual replies.
// No outcome is imputed to a continuation pruned by the offline beam.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {fit} from './mistvale-evolution-rendezvous-learn.mjs'
import {features,ranking} from './mistvale-evolution-joint-brain.mjs'
import {alternatives} from './mistvale-evolution-joint-search.mjs'
import {run,unpack,dir as root} from './mistvale-evolution-joint-games.mjs'

const revision=version([import.meta.url,...['joint-brain','joint-games','joint-search',
  'rendezvous-zones','rendezvous-learn'].map(t=>'mistvale-evolution-'+t+'.mjs')])
export const dir=join(root,'student',revision)
const settings={trees:40,leaf:18,depth:9,draws:34,seed:847}
const gate={cost:.01,risk:.04,margin:.005,budget:2}
export function comparisons(key,graph){
  return graph.menus.map(({x,depth,parent,arm})=>{
    const base=graph.edges[arm[0].id]
    assert.equal(base.mode,'base')
    const options=alternatives(x).slice(1).map(mode=>{
      const a=arm.find(t=>t.mode===mode)
      // Absent actions have no distinct transition. An emitted order can
      // also be identical to the default or to another role's order.
      const child=a&&graph.edges[a.id??a.duplicate]
      if(child)assert.equal(child.parent,parent)
      const active=!!child&&child.id!==base.id
      const delta=active?Math.tanh((child.score-base.score)/70):0
      return {mode,delta,active,id:child?.id??null,sample:{key,x:features(x,mode),
        y:[.5+.5*delta,+active,Math.max(0,-delta)]}}
    })
    return {key,x,depth,parent,options}
  })
}
export function learn(rows){
  return {...gate,forest:fit(rows.flatMap(t=>t.options.map(o=>o.sample)),settings)}
}
export function partition(rows,n=4){
  const hashes=[...new Set(rows.map(t=>t.key))].sort()
  assert.ok(hashes.length>=n)
  const owner=new Map(hashes.map((k,i)=>[k,i%n]))
  return Array.from({length:n},(_,i)=>({
    train:rows.filter(t=>owner.get(t.key)!==i),test:rows.filter(t=>owner.get(t.key)===i)
  }))
}
export function compare(rows){
  const counts={}
  function assess(rule,offered){
    const m=counts[rule]??={menus:0,tried:0,distinct:0,positive:0,worseFirst:0,total:0}
    m.menus++
    m.tried+=offered.length
    m.distinct+=new Set(offered.filter(o=>o.active).map(o=>o.id)).size
    const best=Math.max(0,...offered.map(t=>t.delta))
    m.positive+=+(best>0)
    m.worseFirst+=+(offered[0]?.delta<0)
    m.total+=best
  }
  for(const {train,test} of partition(rows)){
    const brain=learn(train)
    for(const {x,options} of test){
      const ranked=ranking(x,brain)
      const order=list=>list.slice(0,brain.budget).map(t=>options.find(o=>o.mode===t.mode))
      assess('fixed',options.slice(0,brain.budget))
      assess('sorted',order(ranked))
      assess('gated',order(ranked.filter(t=>t.score>brain.margin)))
      assess('all',options)
    }
  }
  for(const m of Object.values(counts))m.mean=m.total/m.menus
  return counts
}
export async function train(verify=false){
  const {summary,jobs,rows,plan:source}=await run({verify:true})
  const release=verify?()=>{}:lock(dir)
  try{
    const labels=jobs.flatMap((job,i)=>{
      const {row,value}=unpack(job)
      assert.deepEqual(row,rows[i])
      return comparisons(job.record.base.terrain,value.graph)
    })
    const validation=compare(labels)
    const plan={revision,settings,gate,source:summary.hash,model:source.model,
      terrains:[...new Set(labels.map(t=>t.key))].sort(),labels:digest(labels),menus:labels.length,
      options:labels.reduce((n,t)=>n+t.options.length,0),validation}
    const brain=learn(labels)
    const seal={plan:digest(plan),brain:digest(brain)}
    write(dir,'plan',plan,verify)
    write(dir,'model',brain,verify)
    write(dir,'seal',seal,verify)
    console.log(JSON.stringify({dir,seal,maps:plan.terrains.length,menus:plan.menus,validation}))
    return trained()
  }finally{release()}
}
export function trained(){
  const plan=read(join(dir,'plan.json')),brain=read(join(dir,'model.json')),seal=read(join(dir,'seal.json'))
  assert.equal(plan.revision,revision)
  assert.deepEqual(seal,{plan:digest(plan),brain:digest(brain)})
  return {brain,plan,key:digest(seal),dir}
}
if(import.meta.main)await train(process.argv.includes('--verify'))
