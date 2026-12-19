// Retrospective feasibility only. Compare the first offensive order in
// a sampled turn with that turn's final end proposal. Compute a fresh
// forecast at each opportunity. No intermediate move is played here.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {input} from './mistvale-evolution-council-games.mjs'
import {original} from './mistvale-evolution-compass-games.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {shortlist} from './mistvale-evolution-beacon-prune.mjs'
import {opportunities} from './mistvale-evolution-beacon-reply.mjs'
import {history,inspect,rays} from './mistvale-evolution-beacon-cover-policy.mjs'
import {run,home} from './mistvale-evolution-beacon-cover-scan.mjs'
const revision=version([import.meta.url,'mistvale-evolution-beacon-cover-scan.mjs','mistvale-evolution-beacon-cover-policy.mjs'])
function eligibility(M,v,list,pairs,offset){
  const ranked=shortlist(pairs,5,1),fired=history(M,list).fired
  const focus=ranked.filter(t=>fired.has(t.target))
  if(!focus.length)return {reason:'not-listed',offset}
  const verdict=inspect(M,v,focus,list)
  const {offer}=verdict
  if(offer){
    assert.ok(offer.shot)
    const threats=rays(M,M.v4Visible(v),pairs,history(M,list))
    const actor=v.units.find(t=>t.id===offer.action.id)
    const opens=threats.some(r=>r.prior.length===1&&r.prior[0]===actor.id&&
      !M.canScreen(r.origin,r.target,{...actor,x:offer.action.x,y:offer.action.y}))
    if(opens)return {reason:'vacates',offset}
  }
  return {reason:verdict.reason,offer,offset}
}
export function examine(M,row,proof,data,decision){
  const {seat}=row,{round,offset}=decision,g=open(proof.row.config),list=[]
  const view=()=>{const v=g.view();v.config.seed=0;return v}
  let early=null
  try{
    for(let i=0;i<offset;i++){
      const [k,r,a]=data.trace[i]
      assert.deepEqual([g.side,g.s.round],[k,r])
      g.act(a)
      if(k!==seat||r!==round)continue
      list.push(a)
      if(!early&&(a.kind==='attack'||a.kind==='skill'&&M.skills[a.skill]?.kind==='attack')){
        const live=view()
        early=eligibility(M,live,list,opportunities(M,live,seat),i+1)
      }
    }
    const end=eligibility(M,view(),list,decision.pairs,offset)
    assert.equal(end.reason!=='not-listed',row.decision.counts.attacked>0)
    const prior=early?.offer
    const guard=prior&&g.s.units.find(u=>u.id===prior.action.id)
    const later=prior?data.trace.slice(early.offset,offset).filter(([k,r,a])=>
      k===seat&&r===round&&a.id===prior.action.id).map(t=>t[2]):[]
    const remaining=prior?{mp:guard?.mp??0,acted:!!guard?.acted,alive:!!guard?.hp,
      moved:later.some(a=>a.kind==='move'),later}:null
    return {id:row.id,round,early,end,remaining}
  }finally{g.dispose()}
}
const can=t=>['block','screen'].includes(t?.reason)
export function totals(rows){
  const n=f=>rows.filter(f).length
  const summary=k=>Object.fromEntries([...Map.groupBy(rows,t=>t[k]?.reason??'no-attack')].map(([k,v])=>[k,v.length]))
  const lost=rows.filter(t=>can(t.early)&&!can(t.end))
  const causes=f=>lost.filter(t=>f(t.remaining)).length
  return {n:rows.length,early:summary('early'),end:summary('end'),had:n(t=>t.early),
    earlyReady:n(t=>can(t.early)),endReady:n(t=>can(t.end)),lost:lost.length,
    gained:n(t=>!can(t.early)&&can(t.end)),lostMoved:causes(t=>t.moved),
    lostSpent:causes(t=>t.acted||!t.mp),lostDead:causes(t=>!t.alive)}
}
export async function report(verify=false){
  const base=await run({verify:true}),M=runtime(),get=input(),undo=installKnownForts(M)
  const rows=[]
  try{
    for(const [j,row] of base.rows.entries()){
      if(!row.decision)continue
      const task=base.db.tasks[j].task,src=get(task.t),data=original(task,src)
      const fired=data.trace.slice(0,row.decision.offset).some(([k,r,a])=>k===row.seat&&r===row.decision.round&&
        (a.kind==='attack'||a.kind==='skill'&&M.skills[a.skill]?.kind==='attack'))
      if(!fired){
        assert.ok(!row.decision.counts.attacked)
        rows.push({id:row.id,early:null,end:{reason:'not-listed'},round:row.decision.round,remaining:null})
        continue
      }
      rows.push(examine(M,row,src.proof,data,base.db.raw[j].decision))
    }
    const summary={revision,scan:base.summary.key,hash:digest(rows),...totals(rows)}
    const key=digest(summary),dir=join(home,'timing',key)
    write(dir,'rows',rows,verify)
    write(dir,'summary',summary,verify)
    console.log(JSON.stringify({dir,...summary}))
    return {rows,dir,summary}
  }finally{undo()}
}
if(import.meta.main)await report(process.argv.includes('--verify'))
