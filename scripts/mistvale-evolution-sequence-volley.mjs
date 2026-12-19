// Change only the order of a real volley. The ordering indexes distinct
// shooters ranked from current public reach and expected damage. It is
// selected offline, never inferred from a battle seed or future draw.
import {version} from './mistvale-evolution-jobs.mjs'
import {trials,options} from './mistvale-evolution-sequence-hard-games.mjs'
import {close,shared} from './mistvale-evolution-sequence-close.mjs'
import {conserve,boost} from './mistvale-evolution-relief-hard-aim.mjs'
import {graph} from './mistvale-evolution-detach-hard-planner.mjs'
import {front} from './mistvale-evolution-rally-field-policy.mjs'
import {send} from './mistvale-evolution-crossfire-hard-policy.mjs'
export const revision=version([import.meta.url,...['sequence-close','sequence-hard-games','sequence-boost',
 'relief-hard-aim','detach-hard-planner','rally-field-policy','crossfire-hard-policy'].map(k=>'mistvale-evolution-'+k+'.mjs')])
export function shots(M,v,target){
  const s=M.v4Visible(v),c=front(M,s)
  const lord=c.foes.find(u=>u.type==='leader'&&u.id===target)
  if(!lord)return null
  const choices=graph(M,v,s,lord).sort((a,b)=>b.out-a.out||a.counter-b.counter||+b.here-+a.here)
  const best=choices.filter((q,i)=>choices.findIndex(t=>t.u.id===q.u.id)===i)
  return {hp:lord.hp,best,buff:boost(M,s,c,choices)?.action}
}
export function actions(row,target){
  const {u,attack,here,from}=row,steps=[]
  if(!here)steps.push({kind:'move',id:u.id,x:from.x,y:from.y,z:from.z??0})
  steps.push({kind:'attack',id:u.id,target,attack})
  return steps
}
export function volley(M,ctx,model,task,log){
  const {start,spec}=task
  const prior=close(M,ctx,model,task,log)
  return live=>{
    if(live.round!==start+spec.delay+1+spec.volley)return prior(live)
    const reserve=v=>spec.bank?conserve(v):v
    let driver=prior(reserve(live)),index=0,done=false,goal,pending
    return {next(v=live){
      if(done)return driver.next(v)
      if(!goal){
        const a=driver.next(reserve(v))
        if(a.kind!=='attack'||!M.v4Visible(v).units.some(t=>t.side&&t.id===a.target&&t.type==='leader'))return a
        goal=a.target
      }
      const offer=(a,k,attrs)=>send(ctx,log,v.round,a,k,attrs)
      if(pending){
        const a=pending
        pending=null
        if(M.preview(M.v4Visible(v),a.id,a.target,a.attack))return offer(a,'confirm')
      }
      const q=shots(M,v,goal)
      if(q?.best.length&&index<12){
        if(spec.bank&&q.buff)return offer(q.buff,'amplify')
        const rank=spec.ranks[index++]??0
        const [a,b]=actions(q.best[rank]??q.best[0],goal)
        pending=b
        return offer(a,'volley',{goal,hp:q.hp,rank,options:q.best.length})
      }
      done=true
      driver=ctx.fallback(v)
      return driver.next(v)
    }}
  }
}
export const preset={...shared,begin:4,split:2,fight:false,wind:true,flank:0,volley:3}
export function run(opts={}){
  return trials(volley,[true,false].map((bank,i)=>({id:'6-39',arm:'volley-'+i,
    spec:{...preset,bank,ranks:[]}})),revision,opts)
}
if(import.meta.main)run(options())
