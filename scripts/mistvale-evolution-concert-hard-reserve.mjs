import {version} from './mistvale-evolution-jobs.mjs'
import {campaign,options} from './mistvale-evolution-concert-hard-games.mjs'
import {encounter} from './mistvale-evolution-concert-hard-policy.mjs'
import {restricted} from './mistvale-evolution-sequence-hard-menu.mjs'
import {send} from './mistvale-evolution-crossfire-hard-policy.mjs'
import {deploy} from './mistvale-evolution-tempo-hard-policy.mjs'
import {sell,arm} from './mistvale-evolution-beacon-hard-arsenal.mjs'
import {approach} from './mistvale-evolution-outrider-wing.mjs'
import {attack} from './mistvale-evolution-sequence-hard-breach.mjs'
import {front} from './mistvale-evolution-rally-field-policy.mjs'
const revision=version([import.meta.url,...['concert-hard-games','concert-hard-policy','sequence-hard-menu',
  'tempo-hard-policy','beacon-hard-arsenal','outrider-wing','sequence-hard-breach','rally-field-policy']
  .map(t=>'mistvale-evolution-'+t+'.mjs')])
// Finish the first encounter before taking a single new economic or
// tactical decision. Hand remaining actions to the same opening driver.
export function renew(M,ctx,model,task,log){
  const {spec,start}=task,day=start+spec.delay,e=spec.extra
  const radius={span:spec.span,radius:spec.radius}
  const prev=restricted(M,ctx,model,{...task,spec:radius},log)
  return live=>{
    const dt=live.round-day
    if(dt<0)return prev(live)
    radius.span=dt>=e.wait&&dt<e.wait+e.hold?live.round-start+1:0
    radius.radius=e.radius
    if(dt>=e.wait+e.span)return prev(live)
    let local=!dt&&encounter(M,live,spec)
    let driver,sales=0,bought=0,pending,count=0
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
      if(!driver&&dt>=e.wait&&count++<30){
        const s=M.v4Visible(v)
        const lord=s.units.find(t=>!t.side&&t.type==='leader'&&t.hp>0)
        if(lord){
          if(sales<e.sales){
            const deal=sell(M,s)
            if(deal){sales++;return call(deal.action,'funds',{price:deal.price})}
          }
          if(bought<e.quota){
            const a=e.buy==='fast'?arm(M,v,s,'fast'):deploy(M,v,s,e.buy)?.action
            if(a){bought++;return call(a,'reinforce',{available:s.gold[0]})}
          }
          if(pending){
            const a=pending
            pending=null
            if(M.preview(s,a.id,a.target,a.attack))return call(a,'confirm')
          }
          if(e.wing&&dt>=e.wait+e.hold){
            const shot=attack(M,v,{short:false,charge:true})
            if(shot){
              pending=shot.pending
              return call(shot.a,'counter',shot.info)
            }
            const c=front(M,s),goal=c.ranked.find(t=>t.goal)?.goal
            if(goal&&moved.size<e.wing){
              const available=c.line.filter(u=>!u.acted&&!u.z&&!u.guard&&!u.transport&&u.mp>0&&
                !moved.has(u.id)&&(!e.safe||!c.meta.get(u)?.reach))
              const eta=u=>(M.distance(u,goal)-c.range.get(u).reach)/c.range.get(u).mp
              for(const u of available.sort((a,b)=>eta(a)-eta(b))){
                const a=approach(M,v,c,u,goal,0,e.axis)
                if(!a)continue
                moved.add(u.id)
                return call(a,'shift',{heading:[goal.x,goal.y]})
              }
            }
          }
        }
      }
      driver??=prev(v)
      return driver.next(v)
    }}
  }
}
export const reserve=[
 [0,0,0,0,0,null,0],[0,0,4,0,0,null,0],[0,0,4,2,3,'balance',0],
 [0,0,0,2,3,'fast',6],[0,1,2,2,3,'balance',6],[8,0,4,2,3,'balance',6],
 [0,0,0,2,0,null,0],[0,0,0,2,3,'balance',0]]
export function task(row,i,group='reserve'){
  const [pick,branch,hold,sales,quota,buy,wing,wait=0,radius=6,safe=false,axis=0,span=16]=row
  return [group+'-'+i,pick,branch,{hold,sales,quota,buy,wing,wait,radius,safe,axis,span}]
}
export function run(opts={}){
  return campaign(renew,reserve.slice(1).map((t,i)=>task(t,i+1)),revision,opts)
}
if(import.meta.main)run(options())
