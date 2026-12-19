// Locate an actual post-shot decision on the untouched training game.
// Only public frames enter decision(). Later commands supply audit labels.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {open} from './mistvale-v138-ffa.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {root,version,environment} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {input} from './mistvale-evolution-council-games.mjs'
import {design,baseline,get} from './mistvale-evolution-pivot-source.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {decision} from './mistvale-evolution-crossfire-policy.mjs'

export const home=join(root,'training/mistvale/evolution/crossfire')
export const revision=version([import.meta.url,'mistvale-v138-ffa.mjs',...['crossfire-policy','pivot-source',
  'known-forts','relief-mask','contact-field','detach-lanes','maneuver-stage','maneuver-policy','detach-policy',
  'pressure-hold','runtime','council-games'].map(k=>'mistvale-evolution-'+k+'.mjs')])
export function locate(M,proof,old){
  const {config,seat}=proof.row,g=open(config),P=masked(M)
  try{
    assert.equal(g.s.rng=g.s.rng>>>0,old.combat)
    let previous=null
    for(const [j,[k,r,a]] of old.trace.entries()){
      if(r>35)break
      assert.equal(k,g.side)
      assert.equal(r,g.s.round)
      if(k===seat&&previous?.kind==='attack'&&g.s.units.some(t=>!t.side&&t.type==='leader'&&t.hp>0)){
        const v=g.view()
        v.config.seed=0
        const proposal=decision(P,v,previous.id)
        if(proposal)return {offset:j,hash:digest(old.trace.slice(0,j)),proposal}
      }
      previous=k===seat?a:null
      assert.ok(g.act(a))
    }
    return null
  }finally{g.dispose()}
}
export function setup(n){
  const db=design(n)
  const plan={revision,environment:environment(),n,source:db.key}
  const key=digest(plan),dir=join(home,'scan',key)
  return {key,dir,plan,tasks:db.tasks}
}
export function book(n){
  const o=setup(n),summary=get(o.dir,'summary'),rows=get(o.dir,'rows')
  assert.deepEqual(get(o.dir,'plan'),o.plan)
  assert.equal(summary.key,o.key)
  assert.equal(summary.hash,digest(rows))
  assert.deepEqual(rows.map(({point,...t})=>t),o.tasks)
  return {...o,summary,rows}
}
export function run(n,verify=false){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const M=runtime(),restore=installKnownForts(M),fetch=input()
  try{
    const {key,dir,plan,tasks}=setup(n)
    write(dir,'plan',plan,verify)
    const rows=tasks.map(t=>{
      const src=fetch(t)
      return {...t,point:locate(M,src.proof,baseline(t,src).data)}
    })
    const a=rows.filter(t=>t.point).map(t=>t.point.proposal)
    const summary={key,n,hash:digest(rows),active:a.length,cover:a.filter(t=>t.cover).length,hunt:a.filter(t=>t.hunt).length,
      both:a.filter(t=>t.hunt&&t.cover).length,ray:a.filter(t=>t.cover?.ray).length,block:a.filter(t=>t.cover?.block).length}
    write(dir,'rows',rows,verify)
    write(dir,'summary',summary,verify)
    console.log(JSON.stringify(summary))
  }finally{restore()}
}
if(import.meta.main)for(const n of process.argv[2].split(',').map(Number))run(n,process.argv.includes('--verify'))
