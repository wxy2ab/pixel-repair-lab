// A second push after taking a leader. Locked objectives are public
// side numbers from the *current* view, never a private position.
import {version} from './mistvale-evolution-jobs.mjs'
import {campaign,options,parent} from './mistvale-evolution-ledger-hard-games.mjs'
import {front} from './mistvale-evolution-rally-field-policy.mjs'
import {stock} from './mistvale-evolution-concert-hard-wind.mjs'
import {send} from './mistvale-evolution-crossfire-hard-policy.mjs'
import {target,column} from './mistvale-evolution-truce-hard-wing.mjs'
import {approach} from './mistvale-evolution-outrider-wing.mjs'
import {shots,actions} from './mistvale-evolution-sequence-volley.mjs'
const revision=version([import.meta.url,...['ledger-hard-wave','ledger-hard-games','ledger-hard-raid','truce-hard-wing','muster-policy',
 'rally-field-policy','concert-hard-wind','crossfire-hard-policy','outrider-wing','sequence-volley']
 .map(t=>'mistvale-evolution-'+t+'.mjs')])
export function extend(M,s,c,goal,team){
  const pool=s.commands?.[0]
  if(!pool||pool.used||pool.points<M.commandTypes.march.cost)return
  let best
  for(const u of c.units){
    const targets=M.recipients(s,u.id,'march').filter(t=>!t.acted&&team.has(t.id))
    const ready=targets.filter(t=>c.range.has(t)&&M.distance(t,goal)<=t.mp+c.range.get(t).reach+3)
    const grade=targets.length+3*ready.length
    if(grade>=(best?.grade??2))best={id:u.id,grade}
  }
  return best&&{kind:'order',order:'march',id:best.id}
}
// Reserve wind and command points without modifying the actual inventory.
// The live engine executes every order proposed on this conservative view.
export function reserve(v){
 const bag={...v.bag}
 delete bag.tailwind
 const commands=v.commands?.map((t,i)=>i?t:{...t,used:true})
 return {...v,bag,...(commands?{commands}:{})}
}
export function ready(M,s,u,allow){
 const {lesson,craft,item}=M.v11Orders
 return lesson(s,u,'flurry')||(!u.tonic&&M.usable(s,u,'hawkbrew')&&item(u,'hawkbrew'))||
  (!u.tonic&&!s.bag.hawkbrew&&allow&&craft(s,'hawkbrew'))
}
export function raid(M,ctx,model,task,log){
  const {spec,start,controller}=task,prior=parent(M,ctx,model,controller)
  let locked,anchor,index=0
  const team=new Set(),aux=new Set()
  return live=>{
    const dt=live.round-start
    if(dt<0||dt>=spec.span)return prior(live)
    const bank=dt<spec.hold
    let driver,n=0,trades=0,used=0,pending,training=0
    const moved=new Set(),advance=new Set()
    return {next(v=live){
      const emit=(a,reason,info={})=>send(ctx,log,v.round,a,reason,info)
      if(!driver&&n++<150){
        const s=M.v4Visible(v)
        if(s.units.some(t=>!t.side&&t.type==='leader'&&t.hp>0)){
          if(pending){
            const a=pending;pending=null
            if(M.preview(s,a.id,a.target,a.attack))return emit(a,'confirm')
          }
          const c=front(M,s),r=target(M,c,spec.style,locked)
          if(r){
            const {goal,lord,side}=r
            locked=side;anchor??=side
            const info={goal:[goal.x,goal.y],visible:!!lord,side}
            if(trades++<spec.buy&&!used){
              const a=s.bag.tailwind&&spec.craft?M.v11Orders.craft(s,'tailwind'):stock(M,s,0)
              if(a)return emit(a,'supply',info)
            }
            if(lord&&!bank){
              const q=shots(M,v,lord.id)
              if(q?.best.length){
                if(q.buff)return emit(q.buff,'surge',info)
                const idx=(spec.order?.[index]??0)%q.best.length
                if(training++<12){
                  const u=q.best[idx].u,a=ready(M,s,u,spec.tonic)
                  if(a)return emit(a,'amplify',{...info,actor:u.id})
                }
                index++
                const [a,b]=actions(q.best[idx],lord.id)
                pending=b
                return emit(a,'opening',{...info,target:lord.id,hp:lord.hp,count:q.best.length,idx})
              }
            }
            if(moved.size<(bank?spec.width:spec.main)){
              for(const u of column(M,c,goal,spec,moved,team)){
                if(aux.has(u.id)&&locked===anchor)continue
                const a=approach(M,v,c,u,goal,0,spec.flank*1.7)
                if(!a)continue
                moved.add(u.id);team.add(u.id)
                return emit(a,'ride',{...info,before:M.distance(u,goal),after:M.distance(a,goal)})
              }
            }
            // An incense restores every friendly actor in this layer.
            // Advance the second detachment before spending the same item.
            const other=c.ranked.find(t=>t.goal&&t.side!==anchor)
            if(!bank&&side===anchor&&other){
              const info2={goal:[other.goal.x,other.goal.y],visible:!!other.lord,side:other.side}
              if(other.lord&&spec.volley){
                const q=shots(M,v,other.lord.id)
                if(q?.best.length){
                  const [a,b]=actions(q.best[0],other.lord.id)
                  pending=b
                  return emit(a,'second',{...info2,target:other.lord.id,hp:other.lord.hp,count:q.best.length})
                }
              }
              if(advance.size<spec.extra){
                for(const u of column(M,c,other.goal,{...spec,flank:spec.axis},advance,aux)){
                  if(team.has(u.id)&&moved.has(u.id))continue
                  if(moved.has(u.id))continue
                  const a=approach(M,v,c,u,other.goal,0,spec.axis*1.7)
                  if(!a)continue
                  advance.add(u.id);aux.add(u.id)
                  return emit(a,'wing',{...info2,before:M.distance(u,other.goal),after:M.distance(a,other.goal)})
                }
              }
            }
            if(!bank&&moved.size+advance.size>=spec.quorum){
              if(used<spec.wind&&M.usable(s,c.chief,'tailwind')){
                const n=moved.size
                moved.clear();advance.clear();used++
                return emit(M.v11Orders.item(c.chief,'tailwind'),'wind',{...info,n})
              }
              const a=spec.march&&extend(M,s,c,goal,team)
              if(a){moved.clear();advance.clear();return emit(a,'march',info)}
            }
          }
        }
      }
      if(bank){
        driver??=ctx.fallback(reserve(v))
        return driver.next(reserve(v))
      }
      driver??=prior(v)
      return driver.next(v)
    }}
  }
}

export function proposal([start,hold,width,flank,march=true,tonic=true,keep=0,style='far',order=[]],i,group,id){
 return {arm:group+'-'+i,id,start,spec:{width,flank,wind:7,march,keep,quorum:2,span:hold+4,order,craft:true,buy:8,hold,tonic,style}}
}

export const groups={
 twin:[[1,-1,10],[-1,-1,10],[1,-1,8],[-1,-1,8],[1,-1,9],[-1,-1,9]],
 dawn:[[1,1,10],[-1,1,10],[1,1,8],[-1,1,8],[1,1,9],[-1,1,9]],
}
export function make([axis,flank,main,volley=true,extra=10],i,group){
 const t=proposal([10,3,10,flank],i,group,'1-53')
 Object.assign(t.spec,{main,axis,volley,extra})
 return t
}
export function run({group='twin',...opts}={}){
 return campaign(raid,groups[group].map((r,i)=>make(r,i,group)),revision,opts)
}
if(import.meta.main)run(options())
