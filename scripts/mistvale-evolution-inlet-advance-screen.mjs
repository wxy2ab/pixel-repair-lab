// One formation decision per own turn. Timing can be scheduled offline,
// positions and roles are computed from the current public frame only.
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {landings} from './mistvale-evolution-contact-field.mjs'
import {publicField,assign} from './mistvale-evolution-detach-lanes.mjs'
import {situation,angles} from './mistvale-evolution-toll-position.mjs'
import {project} from './mistvale-evolution-inlet-shieldnet-policy.mjs'
import {commit} from './mistvale-evolution-inlet-outlook-guard.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'

const key=p=>p.x+'/'+p.y
const front=(P,u)=>['armor','line'].includes(P.formation(u))
const pos=(u,p)=>({...u,x:p.x,y:p.y})
const available=u=>!u.acted&&u.mp>0
const legal=(field,p)=>!p.special&&!p.z&&field.safe(p)&&p.path.every(field.safe)
const focus=(P,b)=>b.foes.filter(t=>t.u.type!=='leader')
  .sort((a,c)=>P.distance(a.u,b.lord)/a.r.mp-P.distance(c.u,b.lord)/c.r.mp)
  .map(t=>t.u).slice(0,6)
function goals(P,b){
  const seen=focus(P,b)
  if(seen.length)return seen
  return P.mapOf(b.s).spawns.filter(u=>u.side&&u.type==='leader')
}
// Use several possible refill counts. A spare action and the enemy's
// unknown inventory never become a guaranteed hit in this estimate.
export function pressure(steps){
  return [2,3,4,5].reduce((s,n)=>s+Math.min(1,Math.max(0,n+1.5-steps)),0)/4
}
export function relocate(P,b){
  const {s,lord,friends}=b,d=P.distance
  if(!available(lord))return
  const field=publicField(P,s),occupied=new Set(friends.map(key)),targets=goals(P,b)
  if(!targets.length)return
  const seen=focus(P,b).map(u=>({u,r:P.stats(u)}))
  const choices=[]
  for(const p of landings(P,s,lord.id,{root:true})){
    if(!legal(field,p))continue
    const t=pos(lord,p),near=friends.filter(u=>d(u,t)===1),guards=near.filter(u=>front(P,u))
    const exposure=angles(P,s,field,t,guards,occupied).area
    const firing=seen.reduce((n,{u,r})=>{
      const chance=pressure((d(u,t)-r.reach)/Math.max(1,r.mp))
      const raw=Math.max(0,...r.attacks.map(w=>w.damage*w.strikes))
      return n+chance*raw*(guards.some(g=>P.canScreen(u,t,g))?.8:1)
    },0)
    const gap=Math.min(...targets.map(u=>d(t,u))),evasion=P.evasion(s,t)
    const value=1.65*gap+.22*evasion-1.85*exposure-.42*firing*(1-evasion/100)+
      3*guards.length+2*Number(near.some(u=>P.stats(u).heal>0))-.10*p.cost
    choices.push({p,value,exposure,gap})
  }
  const here=choices.find(t=>t.p.hold),best=choices.sort((a,b)=>b.value-a.value)[0]
  if(!here||best.value<=here.value+1)return
  return {action:P.v11Orders.move(lord,best.p),gap:[here.gap,best.gap],area:[here.exposure,best.exposure]}
}
// Find a joint placement on distinct adjacent tiles. After every actual
// move, solve the remaining assignment on the changed terrain and units.
export function station(P,b,held){
  const {s,lord,friends}=b,d=P.distance,field=publicField(P,s),targets=goals(P,b)
  const edges=[]
  for(const u of friends){
    if(held.has(u.id)||d(u,lord)>u.mp+1)continue
    const wall=front(P,u),r=P.stats(u)
    for(const p of landings(P,s,u.id,{root:true})){
      if(d(lord,p)!==1||!legal(field,p))continue
      const t=pos(u,p),screen=wall?targets.filter(q=>P.canScreen(q,lord,t)).length:0
      const toward=targets.reduce((n,q)=>n+d(lord,q)-d(p,q),0)/Math.max(1,targets.length)
      const value=8+4*wall+2*screen+2*(r.heal>0)+.06*u.hp+.04*P.evasion(s,t)
        +(wall?2:-1)*toward-.18*p.cost
      edges.push({id:u.id,cell:key(p),value,p,action:p.hold?null:P.v11Orders.move(u,p)})
    }
  }
  return assign(edges).sort((a,b)=>b.value-a.value)[0]
}
export function shield(start,mobile){
  return (M,ctx,base,record)=>{
    const P=masked(visible(M))
    const run=commit(M,ctx,base,record,(_M,c,ai)=>view=>{
      if(view.round<start||view.round>start+4)return ai(view)
      const held=new Set()
      let normal,positioned=false,warded=false
      return {next(v=view){
        const emit=(step,action,detail={})=>{
          c.notify({stage:'screen',step,action,round:v.round,...detail})
          return action
        }
        if(!normal){
          const b=situation(P,v)
          if(b){
            if(!positioned){
              positioned=true
              held.add(b.lord.id)
              if(mobile){
                const a=relocate(P,b)
                if(a)return emit('evade',a.action,{gap:a.gap,area:a.area})
              }
            }
            while(held.size<(mobile?3:6)){
              const e=station(P,b,held)
              if(!e)break
              held.add(e.id)
              if(e.action)return emit('guard',e.action)
            }
            const pool=v.commands?.[v.side]
            if(!warded&&pool&&!pool.used&&pool.points>=P.commandTypes.ward.cost&&
              P.recipients(v,b.lord.id,'ward').length){
              warded=true
              return emit('ward',{kind:'order',order:'ward',id:b.lord.id})
            }
          }
          record({stage:'formation',round:v.round,mobile,held:[...held]})
          normal=ai(project(v,held))
        }
        return normal.next(project(v,held))
      }}
    })
    return checked(M,ctx,run,e=>record({stage:'recheck',...e}))
  }
}
