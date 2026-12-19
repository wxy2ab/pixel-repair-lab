// Regenerate a proposal from the original public frame. No later command
// or result can be observed by the planner, including during a retry.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {open} from './mistvale-v138-ffa.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {root,version} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {input} from './mistvale-evolution-council-games.mjs'
import {baseline,get} from './mistvale-evolution-pivot-source.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {book as source} from './mistvale-evolution-crossfire-source.mjs'
import {plan as search} from './mistvale-evolution-sequence-plan.mjs'

export const home=join(root,'training/mistvale/evolution/sequence')
export const revision=version([import.meta.url,'mistvale-v138-ffa.mjs',...['sequence-plan','crossfire-source',
  'crossfire-policy','known-forts','relief-mask','contact-field','detach-lanes','runtime',
  'council-games'].map(k=>'mistvale-evolution-'+k+'.mjs')])
export function locate(M,config,trace,t){
  const g=open(config)
  try{
    const {offset,proposal:p,hash}=t.point
    assert.equal(digest(trace.slice(0,offset)),hash)
    for(const [,,a] of trace.slice(0,offset))assert.ok(g.act(a))
    assert.equal(g.side,t.seat)
    const v=g.view()
    v.config.seed=0
    return search(masked(M),v,p.unit.id)
  }finally{g.dispose()}
}
export function setup(n){
  const db=source(n)
  const plan={n,revision,source:db.key,hash:db.summary.hash}
  const key=digest(plan),dir=join(home,'scan',key)
  return {key,dir,plan,db}
}
export function book(n){
  const o=setup(n),summary=get(o.dir,'summary'),rows=get(o.dir,'rows')
  assert.deepEqual(o.plan,get(o.dir,'plan'))
  assert.equal(summary.key,o.key)
  assert.equal(summary.hash,digest(rows))
  assert.deepEqual(rows.map(({team,...t})=>t),o.db.rows)
  return {...o,summary,rows}
}
export function run(n,verify=false){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const {key,dir,plan,db}=setup(n),M=runtime(),undo=installKnownForts(M),fetch=input()
  try{
    write(dir,'plan',plan,verify)
    const rows=db.rows.map(t=>{
      if(!t.point)return {...t,team:null}
      const src=fetch(t),old=baseline(t,src).data
      return {...t,team:locate(M,src.proof.row.config,old.trace,t)}
    })
    const a=rows.filter(t=>t.team).map(t=>t.team)
    const summary={key,n,hash:digest(rows),active:a.length,multiple:a.filter(t=>t.line.length>=2).length,
      split:a.filter(t=>new Set(t.line.map(u=>u.target)).size>1).length,
      opened:a.filter(t=>t.line[0].id!==t.greedy.id||t.line[0].target!==t.greedy.target).length,
      expanded:a.reduce((s,t)=>s+t.expanded,0)}
    write(dir,'rows',rows,verify)
    write(dir,'summary',summary,verify)
    console.log(JSON.stringify(summary))
  }finally{undo()}
}
if(import.meta.main)for(const n of process.argv[2].split(',').map(Number))run(n,process.argv.includes('--verify'))
