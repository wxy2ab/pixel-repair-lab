// Continue the best two-window parent. The opening date is selected
// offline. The goal, shots, landing sites and refill all use live sight.
import {version} from './mistvale-evolution-jobs.mjs'
import {trials,options} from './mistvale-evolution-sequence-hard-games.mjs'
import {pulse} from './mistvale-evolution-sequence-hard-wave.mjs'
import {attack} from './mistvale-evolution-sequence-hard-breach.mjs'
import {send} from './mistvale-evolution-crossfire-hard-policy.mjs'
import {front} from './mistvale-evolution-rally-field-policy.mjs'
import {wave,destination} from './mistvale-evolution-relief-hard-rush.mjs'
import {approach} from './mistvale-evolution-outrider-wing.mjs'
const revision=version([import.meta.url,...['sequence-hard-games','sequence-hard-menu','sequence-hard-wave',
  'sequence-hard-breach','relief-hard-rush','outrider-wing'].map(t=>'mistvale-evolution-'+t+'.mjs')])
export function press(M,ctx,model,task,log){
  const prior=pulse(M,ctx,model,task,log)
  const {spec,start}=task
  let chosen
  return live=>{
    const dt=live.round-start-spec.delay
    if(dt<0||dt>=spec.duration)return prior(live)
    let driver,pending,count=0,bought=false,wind=false,focus
    const used=new Set()
    return {next(v=live){
      if(!driver){
        const s=M.v4Visible(v)
        if(pending){
          const a=pending
          pending=null
          if(M.preview(s,a.id,a.target,a.attack))return send(ctx,log,v.round,a,'shoot')
        }
        const c=front(M,s)
        if(c.chief&&count++<18){
          const t=attack(M,v,spec,focus)
          if(t){
            focus=t.info.goal
            chosen=c.foes.find(u=>u.id===focus)?.side
            pending=t.pending
            return send(ctx,log,v.round,t.a,t.reason,t.info)
          }
          const aim=spec.width&&destination(M,c,'large',chosen)
          if(aim&&(!focus||aim.lord.id===focus)){
            const {lord,side}=aim
            if(used.size<spec.width)for(const u of wave(M,c,lord,used,spec)){
              if(M.distance(lord,u)>2*c.range.get(u).mp+c.range.get(u).reach+1)continue
              const a=approach(M,v,c,u,lord,0,spec.axis)
              if(!a)continue
              used.add(u.id)
              chosen=side
              focus=lord.id
              return send(ctx,log,v.round,a,'support',{goal:lord.id,range:M.distance(a,lord)})
            }
            if(!wind&&used.size&&spec.refill){
              if(M.usable(s,c.chief,'tailwind')){
                wind=true
                used.clear()
                return send(ctx,log,v.round,M.v11Orders.item(c.chief,'tailwind'),'wind')
              }
              if(!bought&&!s.bag.tailwind){
                bought=true
                const a=M.v11Orders.craft(s,'tailwind',12)
                if(a)return send(ctx,log,v.round,a,'supply')
              }
            }
          }
        }
        driver=prior(v)
      }
      return driver.next(v)
    }}
  }
}
export const runs={
  press:[[19,1,0],[21,1,0],[19,3,0,true],[21,1,3],[19,2,3],[18,3,4],[19,3,4,true],[21,2,4,true]],
  reach:[[17,4,3],[20,2,3],[21,1,2,true],[18,2,2,false,-1],[18,3,5,false,1],[21,2,3,false,-1]]}
export function run({group='press',...opts}={}){
  return trials(press,runs[group].map(([delay,duration,width,short=false,axis=0],i)=>({id:'6-39',arm:group+'-'+i,
    spec:{waves:[[0,2,5],[4,1,6]],delay,duration,width,short,axis,charge:width===0||short,keep:1,refill:!short}})),revision,opts)
}
if(import.meta.main)run(options())
