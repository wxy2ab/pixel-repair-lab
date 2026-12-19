// A second push after taking a leader. Locked objectives are public
// side numbers from the *current* view, never a private position.
import {version} from './mistvale-evolution-jobs.mjs'
import {campaign,options} from './mistvale-evolution-truce-next-games.mjs'
import {pulse} from './mistvale-evolution-sequence-hard-wave.mjs'
import {front} from './mistvale-evolution-rally-field-policy.mjs'
import {stock} from './mistvale-evolution-concert-hard-wind.mjs'
import {send} from './mistvale-evolution-crossfire-hard-policy.mjs'
import {target,column} from './mistvale-evolution-truce-hard-wing.mjs'
import {approach} from './mistvale-evolution-outrider-wing.mjs'
import {shots,actions} from './mistvale-evolution-sequence-volley.mjs'
const revision=version([import.meta.url,...['truce-next-games','truce-hard-wing','sequence-hard-wave',
 'rally-field-policy','concert-hard-wind','crossfire-hard-policy','outrider-wing','sequence-volley']
 .map(t=>'mistvale-evolution-'+t+'.mjs')])
export function extend(M,s,c,goal,team){
  const pool=s.commands?.[0]
  if(!pool||pool.used||pool.points<M.commandTypes.march.cost)return
  let best
  for(const u of c.units){
    const targets=M.recipients(s,u.id,'march').filter(t=>!t.acted&&team.has(t.id))
    const ready=targets.filter(t=>M.distance(t,goal)<=t.mp+c.range.get(t).reach+3)
    const grade=targets.length+3*ready.length
    if(grade>=(best?.grade??2))best={id:u.id,grade}
  }
  return best&&{kind:'order',order:'march',id:best.id}
}
export function raid(M,ctx,model,task,log){
  const {spec,start,controller}=task,prior=pulse(M,ctx,model,controller,log)
  let locked,index=0
  const team=new Set()
  return live=>{
    const dt=live.round-start
    if(dt<0||dt>=spec.span)return prior(live)
    let driver,n=0,trades=0,used=0,pending
    const moved=new Set()
    return {next(v=live){
      const emit=(a,reason,info={})=>send(ctx,log,v.round,a,reason,info)
      if(!driver&&n++<55){
        const s=M.v4Visible(v)
        if(s.units.some(t=>!t.side&&t.type==='leader'&&t.hp>0)){
          if(pending){
            const a=pending;pending=null
            if(M.preview(s,a.id,a.target,a.attack))return emit(a,'confirm')
          }
          const c=front(M,s),r=target(M,c,'far',locked)
          if(r){
            const {goal,lord,side}=r
            locked=side
            const info={goal:[goal.x,goal.y],visible:!!lord,side}
            if(trades++<8&&!used){
              const a=s.bag.tailwind&&spec.craft?M.v11Orders.craft(s,'tailwind'):stock(M,s,0)
              if(a)return emit(a,'supply',info)
            }
            if(lord){
              const q=shots(M,v,lord.id)
              if(q?.best.length){
                if(q.buff)return emit(q.buff,'surge',info)
                const idx=(spec.order?.[index++]??0)%q.best.length
                const [a,b]=actions(q.best[idx],lord.id)
                pending=b
                return emit(a,'opening',{...info,target:lord.id,hp:lord.hp,count:q.best.length,idx})
              }
            }
            if(moved.size<spec.width){
              for(const u of column(M,c,goal,spec,moved,team)){
                const a=approach(M,v,c,u,goal,0,spec.flank*1.7)
                if(!a)continue
                moved.add(u.id);team.add(u.id)
                return emit(a,'ride',{...info,before:M.distance(u,goal),after:M.distance(a,goal)})
              }
            }
            if(moved.size>=spec.quorum){
              if(used<spec.wind&&M.usable(s,c.chief,'tailwind')){
                const n=moved.size
                moved.clear();used++
                return emit(M.v11Orders.item(c.chief,'tailwind'),'wind',{...info,n})
              }
              const a=spec.march&&extend(M,s,c,goal,team)
              if(a){moved.clear();return emit(a,'march',info)}
            }
          }
        }
      }
      driver??=prior(v)
      return driver.next(v)
    }}
  }
}
export function proposal([start,width,flank,wind=2,march=true,keep=2,quorum=2,span=5,order=[]],i,group){
 return {arm:group+'-'+i,start,spec:{width,flank,wind,march,keep,quorum,span,order,craft:wind>1}}
}
export const groups={
 dash:[[18,5,1],[18,5,-1],[19,5,1],[19,5,-1]],
 mass:[[18,8,1,2,true,0],[18,8,-1,2,true,0],[18,3,1,1,true,3],[18,3,-1,1,true,3]]
}
export function run({group='dash',...opts}={}){
 return campaign(raid,groups[group].map((r,i)=>proposal(r,i,group)),revision,opts)
}
if(import.meta.main)run(options())
