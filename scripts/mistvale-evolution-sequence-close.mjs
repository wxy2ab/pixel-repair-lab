// Split a column between the last recruiting lord and scattered troops.
// No map coordinates, unit ids, fogged opponents or opponent plans are supplied.
import {version} from './mistvale-evolution-jobs.mjs'
import {trials,options} from './mistvale-evolution-sequence-hard-games.mjs'
import {support} from './mistvale-evolution-sequence-boost.mjs'
import {attack} from './mistvale-evolution-sequence-hard-breach.mjs'
import {front,order} from './mistvale-evolution-rally-field-policy.mjs'
import {choose,send} from './mistvale-evolution-crossfire-hard-policy.mjs'
import {approach} from './mistvale-evolution-outrider-wing.mjs'

const revision=version([import.meta.url,...['sequence-hard-games','sequence-boost','sequence-hard-press',
  'sequence-hard-breach','rally-field-policy','crossfire-hard-policy','outrider-wing'].map(k=>'mistvale-evolution-'+k+'.mjs')])
export function assignments(M,c,spec){
  const d=M.distance
  const troops=c.units.filter(u=>u!==c.chief&&!u.acted&&u.mp>0)
  const foes=c.foes.filter(t=>!t.transport&&!t.z)
  if(!troops.length||!foes.length)return []
  const min=(a,f)=>a.reduce((p,t)=>!p||f(t)<f(p)?t:p,null)
  const main=min(foes.filter(t=>t.type==='leader'),t=>t.hp+Math.min(...troops.map(u=>d(u,t))))
  const detour=foes.filter(t=>main&&t.side!==main.side&&d(main,t)>10)
  const delta=u=>Math.min(...detour.map(t=>d(u,t)))-d(u,main)
  const scout=new Set(detour.length?troops.slice().sort((a,b)=>delta(a)-delta(b)).slice(0,spec.split):[])
  return troops.map(u=>{
    const target=scout.has(u)?min(detour,t=>d(u,t)+t.hp*.03):main??min(foes,t=>d(u,t)+t.hp*.03)
    return {u,target,guard:scout.has(u),dist:d(u,target)}
  }).sort((a,b)=>a.dist-b.dist)
}
export function close(M,ctx,model,task,log){
  const prior=support(M,ctx,model,task,log)
  const {spec,start}=task
  return live=>{
    const elapsed=live.round-start-spec.delay-1
    if(elapsed<spec.begin)return prior(live)
    let pending,driver,n=0,refilled=false
    const moved=new Set()
    return {next(v=live){
      const offer=(a,reason,info)=>send(ctx,log,v.round,a,reason,info)
      if(!driver&&n++<50){
        const s=M.v4Visible(v),c=front(M,s)
        if(pending){
          const a=pending
          pending=null
          if(M.preview(s,a.id,a.target,a.attack))return offer(a,'fire')
        }
        if(c.chief&&c.foes.length){
          const shot=attack(M,v,{charge:true,short:false})
          if(shot){
            pending=shot.pending
            return offer(shot.a,shot.reason,shot.info)
          }
          const buff=order(M,s,c,1)
          if(buff)return offer(buff.action,'assist',{group:buff.group})
          if(spec.fight){
            const t=choose(M,v,{cost:.45,lord:8})
            if(t){
              const {action,position}=t.first
              if(position)pending=action
              return offer(position??action,'intercept',{goal:t.target,crew:t.crew})
            }
          }
          for(const {u,target,guard} of assignments(M,c,spec)){
            if(moved.has(u.id))continue
            moved.add(u.id)
            // Leave directly actionable local fights for the base commander.
            if(!spec.fight&&c.meta.get(u).reach)continue
            const a=approach(M,v,c,u,target,0,spec.flank)
            if(a)return offer(a,guard?'detach':'drive',{goal:target.id})
          }
          if(!refilled&&moved.size&&spec.wind){
            const item='tailwind'
            if(M.usable(s,c.chief,item)){
              moved.clear()
              refilled=true
              return offer(M.v11Orders.item(c.chief,item),'refresh')
            }
            if(!s.bag[item]){
              const a=M.v11Orders.craft(s,item,10)
              if(a)return offer(a,'reserve')
            }
          }
        }
      }
      driver??=prior(v)
      return driver.next(v)
    }}
  }
}
export const shared={waves:[[0,2,5],[4,1,6]],delay:19,duration:2,width:3,short:false,axis:0,
  charge:false,keep:1,refill:true,save:true,slot:-1}
export function run(opts={}){
  const cases=[[5,3,true],[6,2,false],[4,3,true],[3,3,false],[7,4,true],[4,2,false],[5,1,true],[2,3,true]]
  return trials(close,cases.map(([begin,split,fight],i)=>({id:'6-39',arm:'close-'+i,
    spec:{...shared,begin,split,fight,wind:true,flank:0}})),revision,opts)
}
if(import.meta.main)run(options())
