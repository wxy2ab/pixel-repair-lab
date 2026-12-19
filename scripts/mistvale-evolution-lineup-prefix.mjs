// Truncate winning opening programs after k acquired units. The original
// AI resumes on the resulting real state; no old future actions are replayed.
import assert from 'node:assert/strict'
import {parseArgs} from 'node:util'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {packed,version} from './mistvale-evolution-jobs.mjs'
import {file,run} from './mistvale-evolution-lineup-games.mjs'

const revision=version([import.meta.url,'mistvale-evolution-lineup-games.mjs','mistvale-evolution-lineup-policy.mjs'])
export function prefixes(parent){
  const branches=[]
  for(const source of parent.rows.filter(t=>t.result.win)){
    const {mode,id,steps}=source
    const t=parent.plan.tasks.find(t=>t.id===id&&t.mode===mode)
    for(let n=1;n<steps;n++){
      const policy={...t.policy,goals:t.policy.goals.slice(0,n)}
      branches.push({id,mode:mode+'prefix'+'abcd'[n-1],policy,expected:source.x,
        source:source.link,original:mode,n})
    }
  }
  return branches
}
export function confirm(parent,child,n){
  const recruits=parent.events.filter(e=>e.role!=='hall')
  assert.ok(n>0&&n<recruits.length)
  const through=recruits[n-1].offset
  assert.deepEqual(child.events,parent.events.filter(e=>e.offset<=through))
  assert.deepEqual(child.trace.slice(0,through+1),parent.trace.slice(0,through+1))
  return through
}
export async function truncated(opts={},base=null){
  const parent=base??await run({verify:true})
  const branches=prefixes(parent)
  const choices=({id})=>branches.filter(t=>t.id===id)
  const training={revision,source:parent.key,hash:parent.summary.hash,branches:digest(branches)}
  const db=await run({...opts,choices,training})
  assert.equal(db.rows.length,branches.length)
  for(const t of db.plan.tasks){
    const branch=branches.find(b=>b.mode===t.mode&&b.id===t.id)
    const prior=packed(file(parent.dir,{id:t.id,mode:branch.original}))
    assert.equal(prior.link,branch.source)
    const {data}=packed(file(db.dir,t))
    confirm(prior.data,data,branch.n)
  }
  return {...db,branches}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{threads:{type:'string'},repeat:{type:'boolean'},verify:{type:'boolean'}}})
  await truncated({...v,threads:Number(v.threads??2)})
}
