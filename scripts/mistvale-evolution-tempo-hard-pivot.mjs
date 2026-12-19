// Use visible army strength to redirect the reserve. Do not count unseen
// opponents as weak. A new choice of direction is allowed after four turns.
import {recruit} from './mistvale-evolution-tempo-hard-policy.mjs'
import {resume} from './mistvale-evolution-circuit-relief-origin.mjs'
import {front,order,support} from './mistvale-evolution-rally-field-policy.mjs'
import {supply} from './mistvale-evolution-beacon-hard-policy.mjs'
import {sell} from './mistvale-evolution-beacon-hard-arsenal.mjs'
import {approach} from './mistvale-evolution-outrider-wing.mjs'
import {options} from './mistvale-evolution-expedition-end-policy.mjs'
import {detachment} from './mistvale-evolution-sentry-hard-lance.mjs'
export function heading(M,c,style,preferred){
  const d=M.distance,groups=[]
  for(const [side,units] of Map.groupBy(c.foes,u=>u.side)){
    const nearest=units.toSorted((a,b)=>d(a,c.chief)-d(b,c.chief))[0]
    const lord=units.find(u=>u.type==='leader')
    const goal=lord??nearest
    const gap=d(goal,c.chief),power=units.reduce((n,u)=>n+u.hp,0)
    const score=style==='strong'?power+6*(lord?.hp??0)-2*gap:25*!!lord-gap*5-.15*goal.hp
    groups.push({side,goal,score,power})
  }
  return groups.find(t=>t.side===preferred)??groups.sort((a,b)=>b.score-a.score)[0]
}
export function instruct(M,ctx,model,{controller,start,spec},log){
  const prior=controller.phase?instruct(M,ctx,model,controller.phase,log):
    controller.opening?recruit(M,ctx,model,controller.opening,log):resume(M,ctx,model,controller)
  let chosen,through=0
  return v=>{
    const round=v.round
    if(round<start||round>=start+spec.span)return prior(v)
    const moved=new Set(),used=new Set(),served=new Set()
    let driver,called=false,store=0,trade=0,pending
    const send=(action,reason,detail={})=>{
      const event={stage:'sentry',round,reason,action,...detail}
      ctx.notify(event);log.push(event)
      return action
    }
    return {next(live=v){
      if(!driver){
        const s=M.v4Visible(live),c=front(M,s)
        if(pending){
          const {hit,side}=pending
          pending=null
          if(M.preview(s,hit.id,hit.target,hit.attack))return send(hit,'duel',{side})
        }
        if(trade<spec.sales){
          const a=sell(M,s)
          if(a){trade++;return send(a.action,'cash',{price:a.price})}
          trade=spec.sales
        }
        if(spec.aid){
          if(store<4){
            const a=supply(M,s,c,48)
            if(a){store++;return send(a,'relief')}
          }
          if(!called){
            called=true
            const a=order(M,s,c,1)
            if(a)return send(a.action,'command')
          }
          if(served.size<3){
            const a=support(M,s,c,served)
            if(a){served.add(a.id);return send(a,'support')}
          }
        }
        if(spec.wing){
          const q=heading(M,c,spec.style,round<=through?chosen:undefined)
          if(q){
            const {side,goal}=q
            if(chosen!==side||round>through){chosen=side;through=round+3}
            const detail={side,power:q.power,goal:goal.id}
            if(used.size<4&&goal.type==='leader'){
              const r=options(M,live,c,goal,{risk:.48,position:.65}).find(t=>!used.has(t.u.id))
              if(r){
                used.add(r.u.id)
                const hit={kind:'attack',id:r.u.id,target:goal.id,attack:r.attack}
                if(r.here)return send(hit,'duel',detail)
                pending={hit,side}
                return send({kind:'move',id:r.u.id,x:r.from.x,y:r.from.y,z:0},'assault',detail)
              }
            }
            if(moved.size<spec.wing){
              for(const u of detachment(M,c,goal,moved)){
                const a=approach(M,live,c,u,goal,0,1)
                if(a){moved.add(u.id);return send(a,'pivot',detail)}
              }
            }
          }
        }
        driver=prior(live)
      }
      return driver.next(live)
    }}
  }
}
