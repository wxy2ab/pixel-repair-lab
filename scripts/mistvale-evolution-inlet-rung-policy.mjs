// One public policy for the browser and the native player. Shoal still
// issues the move proposals. Rebuild the rest of a turn after each edit.
import {decide,action} from './mistvale-evolution-inlet-watchtower-policy.mjs'
import {alternatives,features} from './mistvale-evolution-inlet-watchtower-choice.mjs'
import {publicField} from './mistvale-evolution-detach-lanes.mjs'
import {live,value} from './mistvale-evolution-inlet-selfplay-policy.mjs'
const clip=(x,a=0,b=1)=>Math.max(a,Math.min(b,x))
const around=(M,a,b)=>M.distance(a,b)<=2
export const width=55
export function context(M,v,e){
  const s=M.v4Visible(v),field=publicField(M,s)
  const people=s.units.filter(u=>u.hp>0&&!u.z&&!u.guard&&!u.transport&&field.safe(u))
  const unit=id=>people.find(t=>t.id===id)
  const u=unit(e.prior.id)
  const tile=t=>M.terrainInfo(s,t.x,t.y,t).defense/60
  const friends=people.filter(t=>!t.side&&u!==t)
  const shield=t=>['line','armor'].includes(M.formation(t))
  const canHit=(a,b)=>M.distance(a,b)<=M.stats(a).reach&&M.sight(s,a,b,field.tiles)
  const enemy=people.filter(t=>t.side)
  const supporters=friends.filter(t=>around(M,t,u))
  const own=people.filter(t=>!t.side).reduce((n,t)=>n+t.hp,0)
  const other=enemy.reduce((n,t)=>n+t.hp,0)
  const totals=[tile(u),+shield(u),+(M.stats(u).reach>1),
    +supporters.some(t=>M.stats(t).heal>0),supporters.filter(shield).length/3,
    enemy.filter(t=>canHit(t,u)).length/3,own/Math.max(1,own+other)]
  function target(id){
    const t=unit(id),peers=enemy.filter(q=>t!==q&&t.side===q.side&&around(M,t,q))
    // Counts of nearby defenders and ready firing lines are estimates.
    // Only an actual controller proposal can issue a later command.
    const ready=friends.filter(q=>!q.acted&&canHit(q,t))
    return [tile(t),ready.length/3,+ready.some(q=>M.stats(q).reach>1),
      peers.filter(shield).length/3,+peers.some(q=>M.stats(q).heal>0)]
  }
  return {totals,targets:Object.fromEntries([...new Set(e.options.map(t=>t.target))].map(id=>[id,target(id)]))}
}
export function row(c,e,k,ctx,prev,level){
  const a=e.prior,b=action(e,k),old=ctx.targets[a.target],next=ctx.targets[b.target]
  const v=features(c,e,k).concat(ctx.totals,next,next.map((x,i)=>x-old[i]),[
    +!!prev,+(prev?.round===e.round),+(prev?.k===k),+(prev?.action.target===b.target),+(level===2)])
  if(v.length!==width||!v.every(Number.isFinite))throw Error('Invalid public continuation vector')
  return v.map(x=>clip(x,-2,2))
}
export function scores(model,v){
  const [gain,loss,better,worse]=model.heads.map(w=>clip(value(w,v)))
  const transfer=clip(value(model.live,v.slice(0,33)),-.2,.2)
  // A change in the winner dominates the preference among winning games.
  const estimate=gain-model.penalty*loss+.12*(better-worse)
  const prior=.025+.25*transfer
  return {gain,loss,better,worse,score:(1-model.mix)*prior+model.mix*estimate}
}
export function choose(model,options){
  let best=null
  for(const t of options){
    const q=scores(model,t.v)
    if(q.loss>model.maxLoss||q.score<model.margin2)continue
    if(!best||q.score>best.score)best={...t,...q}
  }
  return best
}
export function opportunity(M,v,a,prev,level){
  const e=decide(M,v,a)
  if(!e)return null
  const ctx=context(M,v,e)
  const options=alternatives(e).map(k=>({k,action:action(e,k),v:row(v.config,e,k,ctx,prev,level)}))
  return {prior:a,round:e.round,options}
}
export function driver(build,model,{cap=2,override}={}){
  return (M,ctx,base,record)=>{
    const pending=[],start=build(M,{...ctx,notify:e=>pending.push(e)},base,record)
    let prev=null,level=1,position=0
    return initial=>{
      let turn=start(initial)
      return {next(v=initial){
        turn??=base(v)
        const a=turn.next(v)
        let chosen,stage
        if(a?.kind==='attack'&&!prev&&v.round<=21){
          const event=decide(M,v,a)
          const k=event&&live(model,v.config,event)
          if(k){chosen={k,action:action(event,k)};stage=0}
        }else if(a?.kind==='attack'&&level<=cap){
          const event=opportunity(M,v,a,prev,level)
          if(event){
            if(override&&level===override.level){
              if(position===override.position)chosen=event.options.find(t=>t.k===override.k)
            }else chosen=choose(model,event.options)
            position++
            if(chosen){stage=level++;position=0}
          }
        }
        if(chosen){
          pending.length=0
          prev={k:chosen.k,action:chosen.action,round:v.round}
          ctx.notify({...prev,prior:a,stage:'rung',level:stage})
          turn=null
          return prev.action
        }
        for(const log of pending)ctx.notify(log)
        pending.length=0
        return a
      }}
    }
  }
}
export const player=(build,model)=>driver(build,model)
