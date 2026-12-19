// Keep legal movement and stamina exactly as observed. End the staging
// turn on a premature sortie instead of masking friendly movement points:
// a fictitious movement deficit can make a group refill appear usable.
import {execute} from './mistvale-evolution-inlet-ground-trio-play.mjs'
import {inspect,transition} from './mistvale-evolution-inlet-ground-trio-policy.mjs'
import {arrange} from './mistvale-evolution-inlet-ground-hold.mjs'
import {clear} from './mistvale-evolution-tideline-gate.mjs'
import {choose} from './mistvale-evolution-delta-draft.mjs'
import {situation} from './mistvale-evolution-toll-position.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {visible} from './mistvale-evolution-harbor-clear.mjs'

export function offers(limited){
  const start=limited?8:6,early=limited?13:9,late=limited?15:11
  return [
    {start,until:early,radius:3,role:'ranged',buffer:limited?32:26,alarm:9},
    {start,until:late,radius:0,role:'ranged',buffer:limited?32:26,alarm:9},
    {start,until:early,radius:0,role:'defend',buffer:limited?30:18,alarm:8},
    {start,until:late,radius:3,role:'defend',buffer:limited?30:18,alarm:8},
    {start:start-2,until:early-1,radius:4,role:'ranged',buffer:30,alarm:10},
    {start,until:late+2,radius:4,role:'support',buffer:30,alarm:7}
  ]
}
export function stopMove(P,b,a,radius){
  return !!(b&&a?.kind==='move'&&(!radius||P.distance(b.lord,a)>radius))
}
export function drive(q){
  return (M,ctx,base,record)=>{
    const P=masked(visible(M))
    let peak=0,active=false
    return view=>{
      if(active||view.round<q.start)return base(view)
      const b=situation(P,view)
      if(!b)return base(view)
      const x=inspect(P,b)
      if(x.full)peak=Math.max(peak,x.foes)
      const decision=transition(x,q,peak)
      active=decision!=='gather'
      record({stage:'decision',x,decision})
      let driver,cleared=false,hired=0
      const moved=new Set()
      return {next(v=view){
        if(!driver&&hired<2&&v.gold[0]>=q.buffer&&!M.atCapacity?.(v)){
          const free=!cleared&&clear(P,v)
          if(free){cleared=true;moved.add(free.id)}
          const role=hired?'ranged':q.role
          const action=free||choose(P,v,{role},'recruit')
          if(action&&(free||action.kind==='recruit')){
            if(!free)hired++
            ctx.notify({stage:'reserve',decision,action,role,round:v.round})
            return action
          }
        }
        if(!active&&!driver&&q.radius&&moved.size<4){
          const here=situation(P,v),action=here&&arrange(P,v,here,moved,q.radius)
          if(action){
            moved.add(action.id)
            ctx.notify({stage:'post',action,round:v.round})
            return action
          }
        }
        driver??=base(v)
        const action=driver.next(v)
        if(!active&&stopMove(P,b,action,q.radius)){
          record({stage:'defer',action,round:v.round})
          return {kind:'end'}
        }
        return action
      }}
    }
  }
}
export const opts={script:'march',title:'march',offers,drive}
if(import.meta.main)execute(opts)
