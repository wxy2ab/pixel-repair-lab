// Intercept the public window after a strike on a visible leader and a
// second wave of movement. Replan each shot using the current occupants.
import {version} from './mistvale-evolution-jobs.mjs'
import {campaign,options,parent} from './mistvale-evolution-ledger-hard-games.mjs'
import {raid,proposal} from './mistvale-evolution-ledger-hard-wave.mjs'
import {send} from './mistvale-evolution-crossfire-hard-policy.mjs'
import {shots,actions} from './mistvale-evolution-sequence-volley.mjs'
const revision=version([import.meta.url,...['ledger-hard-games','ledger-hard-wave',
 'crossfire-hard-policy','sequence-volley','muster-policy'].map(s=>'mistvale-evolution-'+s+'.mjs')])
export const ranks=[0,3,1,0,0]
export function track(s,state,a){
  if(a.kind==='attack'&&s.units.some(t=>t.side&&t.type==='leader'&&t.hp>0&&t.id===a.target))state.goal=a.target
  if(state.goal&&a.kind==='use'&&a.item==='tailwind')state.active=true
  return a
}
export function wave(M,ctx,model,task,log){
  const {controller,start,spec}=task
  const original=parent(M,ctx,model,controller)
  const secondary=spec.offset&&raid(M,ctx,model,{...task,start:start+spec.offset},log)
  let converted=false
  return live=>{
    if(live.round!==start){
      if(converted&&secondary&&live.round>=start+spec.offset)return secondary(live)
      return original(live)
    }
    const prior=original(live),state={}
    let index=0,pending,fallback
    return {next(v=live){
      const emit=(a,reason,t={})=>send(ctx,log,v.round,a,reason,t)
      const s=M.v4Visible(v)
      if(!state.active)return track(s,state,prior.next(v))
      if(!fallback){
        if(pending){
          const a=pending;pending=null
          if(M.preview(s,a.id,a.target,a.attack))return emit(a,'confirm')
        }
        const q=shots(M,v,state.goal)
        if(q?.best.length&&index<12){
          const rank=spec.ranks[index++]??0,idx=rank<q.best.length?rank:0
          const [a,b]=actions(q.best[idx],state.goal)
          pending=b
          return emit(a,'focus',{target:state.goal,idx,count:q.best.length,hp:q.hp})
        }
        converted=!s.units.some(t=>t.hp>0&&t.id===state.goal)
        fallback=ctx.fallback(v)
      }
      return fallback.next(v)
    }}
  }
}
export const groups={
 follow:[[0,1],[1,1],[1,-1],[2,1],[2,-1]],
 hold:[[3,1,1],[3,-1,1],[1,1,2],[1,-1,2],[2,1,2],[2,-1,2]],
}
export function make([offset,flank,hold=0,width=8],i,group){
 const p=proposal([13,hold,width,flank],i,group,'1-20')
 Object.assign(p.spec,{offset,ranks})
 return p
}
export function run({group='follow',...opts}={}){
 return campaign(wave,groups[group].map((r,i)=>make(r,i,group)),revision,opts)
}
if(import.meta.main)run(options())
