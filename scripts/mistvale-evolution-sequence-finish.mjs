// Public action generator. Relax the usual two-recipients minimum when
// a single attacker can contribute the last few points of an elimination.
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {trials,options} from './mistvale-evolution-sequence-hard-games.mjs'
import {close} from './mistvale-evolution-sequence-close.mjs'
import {conserve} from './mistvale-evolution-relief-hard-aim.mjs'
import {shots,actions,preset} from './mistvale-evolution-sequence-volley.mjs'
import {send} from './mistvale-evolution-crossfire-hard-policy.mjs'
const revision=version([import.meta.url,...['sequence-hard-games','sequence-volley','sequence-close',
 'sequence-boost','sequence-hard-press','crossfire-hard-policy','relief-hard-aim'].map(k=>'mistvale-evolution-'+k+'.mjs')])
export function choices(M,v,goal){
  const s=M.v4Visible(v),pool=s.commands?.[0],q=shots(M,v,goal)
  const opts=[]
  if(!q||!pool||pool.used)return opts
  if(pool.points>=M.commandTypes.charge.cost)for(const {u}of q.best){
    if(!M.recipients(s,u.id,'charge').some(t=>t.id===u.id))continue
    opts.push({kind:'order',order:'charge',id:u.id})
  }
  const lord=s.units.find(u=>u.id===goal)
  if(pool.points>=M.commandTypes.march.cost)for(const u of s.units){
    if(u.side||u.acted||u.z||u.guard||u.transport||u.hp<=0||q.best.some(t=>t.u.id===u.id))continue
    const r=M.stats(u)
    if(M.distance(u,lord)>r.reach+Math.min(u.mp+3,r.mp))continue
    if(M.recipients(s,u.id,'march').some(t=>t.id===u.id))opts.push({kind:'order',order:'march',id:u.id})
  }
  for(const {u}of q.best)for(const skill of M.abilities(u)){
    if(['mark','fracture','wake'].includes(skill)&&M.skillPreview(s,u.id,skill,goal))
      opts.push({kind:'skill',id:u.id,skill,target:goal})
  }
  return opts
}
export function finish(M,ctx,model,task,log){
  const {start,spec}=task,prior=close(M,ctx,model,task,log)
  return live=>{
    if(live.round!==start+spec.delay+1+spec.volley)return prior(live)
    let driver=prior(conserve(live)),index=0,done=false,goal,pending
    return {next(v=live){
      if(done)return driver.next(v)
      const emit=(a,k,attrs)=>send(ctx,log,v.round,a,k,attrs)
      if(!goal){
        const a=driver.next(conserve(v)),s=M.v4Visible(v)
        if(a.kind!=='attack'||!s.units.some(t=>t.side&&t.id===a.target&&t.type==='leader'&&
          (!s.fog||M.explored(s,t))))return a
        goal=a.target
        const first=choices(M,v,goal)[spec.pick]
        if(first)return emit(first,'prepare',{goal,pick:spec.pick})
      }
      if(pending){
        const a=pending
        pending=null
        if(M.preview(M.v4Visible(v),a.id,a.target,a.attack))return emit(a,'confirm')
      }
      const q=shots(M,v,goal)
      if(q?.best.length&&index<12){
        const rank=spec.ranks[index++]??0
        const [a,b]=actions(q.best[rank]??q.best[0],goal)
        pending=b
        return emit(a,'finish',{goal,hp:q.hp,rank,options:q.best.length})
      }
      done=true
      driver=ctx.fallback(v)
      return driver.next(v)
    }}
  }
}
export function contest(specs,name,source,opts){
  return trials(finish,specs.map(([pick,ranks],i)=>({id:'6-39',arm:name+'-'+i,
    spec:{...preset,bank:true,pick,ranks}})),digest([revision,version([source])]),opts)
}
export {options}
