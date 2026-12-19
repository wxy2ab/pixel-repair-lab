import {version} from './mistvale-evolution-jobs.mjs'
import {campaign,options} from './mistvale-evolution-concert-hard-games.mjs'
import {encounter} from './mistvale-evolution-concert-hard-policy.mjs'
import {restricted} from './mistvale-evolution-sequence-hard-menu.mjs'
import {send} from './mistvale-evolution-crossfire-hard-policy.mjs'
import {approach} from './mistvale-evolution-outrider-wing.mjs'
import {attack} from './mistvale-evolution-sequence-hard-breach.mjs'
import {front} from './mistvale-evolution-rally-field-policy.mjs'
import {sell} from './mistvale-evolution-beacon-hard-arsenal.mjs'
const revision=version([import.meta.url,...['concert-hard-games','concert-hard-policy','sequence-hard-menu',
  'outrider-wing','sequence-hard-breach','rally-field-policy','beacon-hard-arsenal'].map(t=>'mistvale-evolution-'+t+'.mjs')])
export function stock(M,s,keep){
  if(!s.eco)return
  const f=s.eco.sites.find(t=>t&&!t.side&&t.type==='sanctum')
  if(f?.branch===2)return
  if(!f||!f.branch||f.level<3)return M.v11Orders.build(s,'sanctum',3,1,keep)
  if(!s.bag.tailwind)return M.v11Orders.craft(s,'tailwind',keep)
}
export function flank(M,c,goal,extra,used){
  const d=M.distance,t=c.chief
  const reserve=c.line.filter(u=>!u.acted&&u.hp>0&&!u.guard&&!u.transport&&!u.z&&u.mp>0)
  const defenders=reserve.filter(u=>d(u,t)<10).sort((a,b)=>d(a,t)-d(b,t)).slice(0,extra.guard)
  const strength=u=>c.range.get(u).mp+.7*c.range.get(u).reach
  return reserve.filter(u=>!used.has(u.id)&&!defenders.includes(u)&&(!extra.clear||!c.meta.get(u).reach))
    .sort((a,b)=>d(a,goal)/strength(a)-d(b,goal)/strength(b))
}
export function wind(M,ctx,model,task,log){
  const {spec,start}=task,e=spec.extra,day=start+spec.delay
  const prev=restricted(M,ctx,model,task,log)
  return live=>{
    const dt=live.round-day
    if(dt<0||dt>=e.span)return prev(live)
    let local=!dt&&encounter(M,live,spec)
    let driver,trades=0,pending,supplied=false,count=0
    const moved=new Set()
    return {next(v=live){
      const call=(a,k,info)=>send(ctx,log,v.round,a,k,info)
      if(local){
        const t=local(v)
        if(t){
          const {a,reason,...info}=t
          return call(a,reason,info)
        }
        local=null
      }
      if(!driver&&count++<45){
        const s=M.v4Visible(v)
        if(s.units.some(t=>!t.side&&t.hp>0&&t.type==='leader')){
          const c=front(M,s)
          if(pending){
            const a=pending;pending=null
            if(M.preview(s,a.id,a.target,a.attack))return call(a,'confirm')
          }
          if(trades++<5&&!supplied){
            const a=stock(M,s,e.keep)
            if(a)return call(a,'prepare',{gold:s.gold[0]})
          }
          if(e.raise&&s.gold[0]<18){
            const q=sell(M,s)
            if(q)return call(q.action,'raise',{gold:q.price})
          }
          if(dt>=e.wait&&e.wing){
            const shot=attack(M,v,{short:false,charge:true})
            if(shot){
              pending=shot.pending
              return call(shot.a,'volley',shot.info)
            }
            const goal=c.ranked.find(t=>t.goal)?.goal
            if(goal&&moved.size<e.wing)for(const u of flank(M,c,goal,e,moved)){
              const a=approach(M,v,c,u,goal,0,e.axis)
              if(a){
                moved.add(u.id)
                return call(a,'pass',{heading:[goal.x,goal.y]})
              }
            }
            if(!supplied&&moved.size>=e.refill&&M.usable(s,c.chief,'tailwind')){
              supplied=true
              const n=moved.size
              moved.clear()
              return call(M.v11Orders.item(c.chief,'tailwind'),'tailwind',{n})
            }
          }
        }
      }
      driver??=prev(v)
      return driver.next(v)
    }}
  }
}
export const routes=[
 [0,0,0,0,0],[0,0,1,6,1],[0,0,1,6,-1],[0,0,2,8,0,2],
 [0,1,0,5,1],[7,0,1,6,-1],[8,0,1,7,-1],[0,0,0,5,-1,2,true]]
export function route([pick,branch,wait,wing,axis,guard=0,clear=false,keep=0,raise=false,span=15,refill=2],i,tag='wind'){
  return [tag+'-'+i,pick,branch,{wait,wing,axis,guard,clear,keep,raise,span,refill}]
}
export function run(opts={}){
  return campaign(wind,routes.map((r,i)=>route(r,i)),revision,opts)
}
if(import.meta.main)run(options())
