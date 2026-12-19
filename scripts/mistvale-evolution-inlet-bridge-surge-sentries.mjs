// Recruit at a sheltered commander after the second confirmed kill.
// Delay the end command together with its original observer event.
import {surge} from './mistvale-evolution-inlet-bridge-surge-policy.mjs'
import {situation} from './mistvale-evolution-toll-position.mjs'
import {fill} from './mistvale-evolution-cairn-formation.mjs'
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
export function sentries(M,ctx,base,create,q){
  const P=masked(visible(M)),pending=[]
  const start=surge(M,{...ctx,notify:e=>pending.push(e)},base,create,q)
  let stationed=false
  return live=>{
    const turn=start(live)
    let end,steps=0,hired=0
    return {next(v=live){
      const a=end??turn.next(v)
      if(pending.some(e=>e.stage==='bridge'&&e.why==='relocate'))stationed=true
      if(stationed&&a.kind==='end'&&steps++<40){
        end=a
        const b=situation(P,v)
        if(b){
          const {s,lord,friends}=b
          let action
          for(const u of friends)if(P.distance(u,lord)<=2&&!action){
            for(const skill of ['ward','veil']){
              if(P.skillPreview(s,u.id,skill,lord.id)){action={kind:'skill',id:u.id,skill,target:lord.id};break}
            }
          }
          if(!action&&hired<q.sentries)action=fill(P,v,b,0)
          if(action){
            if(action.kind==='recruit')hired++
            ctx.notify({action,stage:'sentries',round:v.round,why:action.kind,mode:q.name})
            return action
          }
        }
        stationed=false
      }
      for(const event of pending)ctx.notify(event)
      pending.length=0
      return a
    }}
  }
}
