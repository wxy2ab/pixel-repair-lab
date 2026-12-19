// Delay the long advance while opponents still have fresh armies. Reserve
// gold for units only when a castle cell can be opened without combat.
import {hold} from './mistvale-evolution-inlet-ground-hold.mjs'
import {clear} from './mistvale-evolution-tideline-gate.mjs'
import {choose} from './mistvale-evolution-delta-draft.mjs'
import {situation} from './mistvale-evolution-toll-position.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {visible} from './mistvale-evolution-harbor-clear.mjs'

export function menu(limited){
  const start=limited?8:6,early=limited?14:9,late=limited?18:12
  return [
    {start,until:late,radius:0,role:'ranged',buffer:limited?32:26,alarm:10},
    {start,until:early,radius:3,role:'defend',buffer:limited?32:26,alarm:10},
    {start,until:late,radius:3,role:'ranged',buffer:limited?28:18,alarm:7},
    {start,until:early,radius:0,role:'defend',buffer:limited?28:18,alarm:7},
    {start:start-2,until:late+2,radius:4,role:'support',buffer:32,alarm:6},
    {start:1,until:early,radius:0,role:'ranged',buffer:30,alarm:8}
  ]
}
// Enemy losses in fog are not inferred from disappearing units.
export function inspect(P,b){
  const {s,foes,lord,friends,direct}=b,d=P.distance
  const close=foes.filter(t=>d(t.u,lord)<=10)
  const contact=foes.filter(({u,r})=>foes.some(t=>t.u.side!==u.side&&d(u,t.u)<=r.reach+r.mp))
  return {round:s.round,exposed:direct,full:!s.fog,gold:s.gold[0],army:friends.length+1,
    nearby:friends.filter(t=>d(lord,t)<=5).length,
    nearest:Math.min(99,...foes.map(t=>d(t.u,lord))),threats:close.length,
    foes:foes.length,contact:contact.length}
}
export function transition(x,q,peak){
  if(x.exposed||x.nearest<=q.alarm)return 'intercept'
  if(x.round>=q.until)return 'pursue'
  if(x.army>=11&&x.full&&peak>=18&&x.foes*4<=3*peak)return 'weakened'
  if(x.army>=13&&x.contact>=6&&x.nearby>=6)return 'crossfire'
  return 'gather'
}

export function controller(q){
  return (M,ctx,base,record)=>{
    const P=masked(visible(M))
    const keep=hold({until:q.until,radius:q.radius})(M,ctx,base,record)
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
      return {next(v=view){
        if(!driver&&hired<2&&v.gold[0]>=q.buffer&&!M.atCapacity?.(v)){
          const free=!cleared&&clear(P,v)
          if(free)cleared=true
          const role=hired?'ranged':q.role
          const action=free||choose(P,v,{role},'recruit')
          if(action&&(free||action.kind==='recruit')){
            if(!free)hired++
            ctx.notify({stage:'reserve',decision,action,role,round:v.round})
            return action
          }
        }
        driver??=active?base(v):keep(v)
        return driver.next(v)
      }}
    }
  }
}
