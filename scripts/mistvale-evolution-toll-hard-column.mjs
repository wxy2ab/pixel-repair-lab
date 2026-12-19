// A second push after taking a leader. Locked objectives are public
// side numbers from the *current* view, never a private position.
import {version} from './mistvale-evolution-jobs.mjs'
import {campaign,options,parent} from './mistvale-evolution-toll-hard-games.mjs'
import {front} from './mistvale-evolution-rally-field-policy.mjs'
import {stock} from './mistvale-evolution-concert-hard-wind.mjs'
import {send} from './mistvale-evolution-crossfire-hard-policy.mjs'
import {target,column} from './mistvale-evolution-truce-hard-wing.mjs'
import {approach} from './mistvale-evolution-outrider-wing.mjs'
import {shots,actions} from './mistvale-evolution-sequence-volley.mjs'
const revision=version([import.meta.url,...['toll-hard-raid','toll-hard-games','ledger-hard-raid','truce-hard-wing','muster-policy',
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
// Keep the two assignments for the whole approach. Reserve a standoff
// distance so a high-MP hero does not reveal the rush alone. Never mask
// enemy or town resources, only our own already allocated movements.
export function stay(v,keep){
 const s=reserve(v)
 return {...s,units:s.units.map(t=>t.side||!keep.has(t.id)?t:{...t,acted:true,mp:0})}
}
export function bind(M,s,c){
 for(const u of c.line){
   if(!u.hero||u.acted||u.hero.bondRound===s.round)continue
   const power=list=>Math.max(...list.map(w=>w.strikes*(w.damage+1)+21*w.reach))
   const before=power(c.range.get(u).attacks)
   const q=M.heroBonds(s,u).filter(t=>t.type&&!t.reason&&power(t.attacks)>before+1)
    .sort((a,b)=>power(b.attacks)-power(a.attacks))[0]
   if(q)return {kind:'bond',id:u.id,type:q.type,branch:q.branch}
 }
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
    const moved=new Set(),advance=new Set(),wait=new Set()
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
            if(spec.bind){
              const a=bind(M,s,c)
              if(a)return emit(a,'link',info)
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
                if((aux.has(u.id)&&locked===anchor)||wait.has(u.id))continue
                if(bank&&M.distance(u,goal)<=spec.standoff){wait.add(u.id);moved.add(u.id);team.add(u.id);continue}
                const a=approach(M,v,c,u,goal,bank?spec.standoff:0,spec.flank*1.7)
                if(!a)continue
                moved.add(u.id);team.add(u.id)
                return emit(a,'ride',{...info,before:M.distance(u,goal),after:M.distance(a,goal)})
              }
            }
            // An incense restores every friendly actor in this layer.
            // Advance the second detachment before spending the same item.
            const other=c.ranked.find(t=>t.goal&&t.side!==anchor)
            if((!bank||dt>=spec.stage)&&side===anchor&&other){
              const info2={goal:[other.goal.x,other.goal.y],visible:!!other.lord,side:other.side}
              if(!bank&&other.lord&&spec.volley){
                const q=shots(M,v,other.lord.id)
                if(q?.best.length){
                  const [a,b]=actions(q.best[0],other.lord.id)
                  pending=b
                  return emit(a,'second',{...info2,target:other.lord.id,hp:other.lord.hp,count:q.best.length})
                }
              }
              if(advance.size<spec.extra){
                for(const u of column(M,c,other.goal,{...spec,flank:spec.axis},advance,aux)){
                  if(moved.has(u.id)||wait.has(u.id)||team.has(u.id))continue
                  if(bank&&M.distance(u,other.goal)<=spec.standoff){wait.add(u.id);advance.add(u.id);aux.add(u.id);continue}
                  const a=approach(M,v,c,u,other.goal,bank?spec.standoff:0,spec.axis*1.7)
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
        driver??=ctx.fallback(stay(v,wait))
        return driver.next(stay(v,wait))
      }
      driver??=prior(v)
      return driver.next(v)
    }}
  }
}

export function proposal([start,hold,width,flank,march=true,tonic=true,keep=0,style='far',order=[]],i,group,id){
 return {arm:group+'-'+i,id,start,spec:{width,flank,wind:7,march,keep,quorum:2,span:hold+4,order,craft:true,buy:8,hold,tonic,style}}
}


export function pair([start,launch,count,flank,axis,stage=start,reach=count],i,group,id){
 const t=proposal([start,launch-start,count,flank],i,group,id)
 Object.assign(t.spec,{main:reach,axis,volley:true,extra:10,stage:stage-start})
 return t
}
export const compass=(a,b,w,d=a,reach=w)=>[1,-1].flatMap(f=>[1,-1].map(g=>[a,b,w,f,g,d,reach]))

export const groups={
 clay:['1-119',11,[...compass(6,14,6,9,8),...compass(6,15,7,9,9)]],
 range:['1-119',16,[...compass(6,15,7,10,9),...compass(6,16,7,10,9)]],
 grit:['2-103',13,[...compass(6,15,6,9,9),...compass(6,16,6,9,9)]]
}
export function run({group='clay',...opts}={}){
 const [id,standoff,rows]=groups[group]
 return campaign(raid,rows.map((r,i)=>{
  const t=pair(r,i,group,id)
  Object.assign(t.spec,{standoff,bind:true,wind:9})
  return t
 }),revision,opts)
}
if(import.meta.main)run(options())
