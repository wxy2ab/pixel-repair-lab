// Search only. Recover the next legal intervention from the PREVIOUS,
// completed shared game without opening either counterfactual trajectory.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version,root} from './mistvale-evolution-jobs.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {sighting} from './mistvale-evolution-rendezvous-sight.mjs'
import {context} from './mistvale-evolution-joint-search.mjs'
import {loadModel} from './mistvale-evolution-joint-games.mjs'
import {trained} from './mistvale-evolution-joint-fit.mjs'
import {trials} from './mistvale-evolution-joint-student-games.mjs'
import {entry,admission} from './mistvale-evolution-entry-policy.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'

const revision=version([import.meta.url,...['entry-policy','joint-brain','joint-search','joint-orders',
  'joint-student-games','joint-policy','fork-play'].map(t=>'mistvale-evolution-'+t+'.mjs')])
export const dir=join(root,'training/mistvale/evolution/entry-review',revision)

export function windows(M,{proof,base},model,brain){
  const {seat,config}=proof.row
  const outcome=terminal(base,seat)
  const g=open(config),seen=new Set()
  let last=null,history=[],first=null,second=null,offer=null
  const probe=entry(M,{fallback:()=>null,notify:e=>{offer=e}},model,brain,
    (input,decision)=>{first=decision;return 2})
  try{
    g.s.rng>>>=0
    for(const [k,r,a] of base.trace){
      if(r>24)break
      assert.equal(k,g.side)
      if(!seen.has(k)){
        const v=g.view()
        v.config.seed=0
        M.wildUnits(v)
        seen.add(k)
      }
      if(k===seat&&r!==last){
        const v=g.view()
        v.config.seed=0
        if(!v.units.some(t=>!t.side&&t.type==='leader'&&t.hp>0))break
        probe(v)
        const obs=sighting(M,v)
        if(offer){
          assert.ok(first&&offer.opening&&offer.round>first.round)
          const scene=context(M,v,history,model)
          assert.deepEqual(scene.x,offer.x)
          const input=admission(M,scene,[...history,obs],offer.proposal,offer.action)
          second={round:r,action:offer.action,mode:offer.proposal.mode,input}
          break
        }
        history=[...history.slice(-1),obs]
        last=r
      }
      g.act(a)
    }
    for(const w of [first,second])if(w)assert.ok(w.input.length===64&&w.input.every(Number.isFinite))
    return {first,second,outcome}
  }finally{g.dispose()}
}
export function review(group,verify=false){
  assert.match(group,/^(search|dev)-\d+$/)
  const db=trials.setup(group,'student')
  const {model,seal}=loadModel(),{brain,key}=trained()
  const plan={group,revision,seal,key,shared:db.plan.source,tasks:db.plan.tasks}
  const M=runtime(),restore=installKnownForts(M)
  try{
    const rows=db.jobs.map(({proof,base,j})=>{
      const {i,seat}=proof.row
      return {j,i,seat,key:base.terrain,...windows(M,{proof,base},model,brain)}
    })
    const folder=join(dir,group)
    const totals={group,plan:digest(plan),hash:digest(rows),first:rows.filter(r=>r.first).length,
      second:rows.filter(r=>r.second).length}
    write(folder,'plan',plan,verify)
    write(folder,'rows',rows,verify)
    write(folder,'summary',totals,verify)
    console.log(JSON.stringify(totals))
    return {rows,totals}
  }finally{restore()}
}
export function reviewed(group){
  const file=name=>read(join(dir,group,name+'.json'))
  const rows=file('rows'),totals=file('summary'),plan=file('plan')
  assert.equal(plan.revision,revision)
  assert.equal(plan.group,group)
  assert.equal(totals.plan,digest(plan))
  assert.equal(totals.hash,digest(rows))
  assert.equal(rows.length,108)
  return {rows,totals}
}
if(import.meta.main){
  const {values:o}=parseArgs({options:{group:{type:'string'},verify:{type:'boolean'}}})
  for(const group of (o.group??'search-0,search-1,search-2,dev-20,dev-21').split(','))review(group,o.verify)
}
