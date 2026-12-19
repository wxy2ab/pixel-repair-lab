// Post-selection case study. Play each counterfactual on the native
// engine and examine the following opposing turns. No model fitting.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {packed,version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {scan} from './mistvale-evolution-fork-source.mjs'
import {match} from './mistvale-evolution-rendezvous-play.mjs'
import {group,plans} from './mistvale-evolution-maneuver-policy.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {setup as baseline} from './mistvale-evolution-council-escort-games.mjs'
import {escort,rays} from './mistvale-evolution-council-escort.mjs'
import {setup,suppress,inspect} from './mistvale-evolution-council-omit.mjs'

export function replies(data,seat,offset,ids){
  let until=offset
  while(until<data.trace.length&&data.trace[until][0]===seat)until++
  const targets=[]
  while(until<data.trace.length&&data.trace[until][0]!==seat){
    const [side,round,a]=data.trace[until++]
    if(a.kind==='attack'&&ids.includes(a.target))targets.push({side,round,actor:a.id,target:a.target})
  }
  return targets
}
export function audit(verify=false){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const db=setup(),source=baseline(),id='2-79',from=source.tasks.find(t=>t.job.id===id)
  const {job,items}=db.tasks.find(t=>t.job.id===id),{proof}=job,seat=proof.row.seat
  const M=runtime(),intent=frozen().model.x
  const parent=packed(from.items.find(r=>r.arm==='pair').file)
  const {data}=parent
  assert.equal(data.result.winner,seat)
  const guards=data.events.filter(t=>t.stage==='guard')
  assert.equal(guards.length,2)
  const cones=[]
  scan({proof,base:{...data,win:true}},({offset,view,action,round})=>{
    if(!guards.some(e=>e.offset===offset))return
    const prior=data.trace[offset-1][2]
    assert.equal(prior.kind,'attack')
    const team=group(M,view,plans.volley)
    const actor=team.own.find(t=>t.id===prior.id),shield=team.own.find(t=>t.id===action.id)
    const to={...shield,x:action.x,y:action.y,z:action.z}
    const lines=rays(M,team,actor,null,0).filter(t=>M.canScreen(t.foe,actor,to)).map(t=>t.foe.id)
    assert.ok(lines.length)
    const ids=[prior.id,action.id]
    cones.push({offset,round,ids,target:prior.target,landing:[action.x,action.y],
      lines,replies:replies(data,seat,offset,ids)})
  },['move'])
  assert.equal(cones.length,2)
  const variants=[]
  for(const t of items){
    const {link,actual}=inspect(job,t),log=[]
    const undo=installKnownForts(M)
    try{
      const check=match(M,proof,ctx=>suppress(M,ctx,c=>escort(M,c,intent,t.mode,[]),t.skip,log))
      assert.equal(link,digest([t.key,check,log]))
      const pivot=cones.find(r=>r.offset===t.offset)
      variants.push({skip:t.skip,offset:t.offset,link,result:actual.result,replies:replies(check,seat,t.offset,pivot.ids)})
    }finally{undo()}
  }
  const revision=version([import.meta.url,'mistvale-evolution-council-omit.mjs','mistvale-evolution-council-escort.mjs'])
  const report={revision,source:source.key,trial:db.key,id,seat,parent:parent.link,cones,variants}
  write(join(db.dir,'audit',revision),'case',report,verify)
  console.log(JSON.stringify({revision,cones,variants:variants.map(t=>[t.skip,t.result.win,t.result.rounds,t.replies])}))
}
if(import.meta.main)audit(process.argv.includes('--verify'))
