// Send a detachment to the larger or more remote opponent before the
// two fronts split the army. Re-evaluate legal shots after every move.
import {version} from './mistvale-evolution-jobs.mjs'
import {trials,choices,previousDriver} from './mistvale-evolution-pivot-hard-source.mjs'
import {sighting} from './mistvale-evolution-rendezvous-sight.mjs'
import {plan as dispatch,step} from './mistvale-evolution-circuit-detachment.mjs'
import {plan,graph} from './mistvale-evolution-detach-hard-planner.mjs'
import {front} from './mistvale-evolution-rally-field-policy.mjs'
import {boost} from './mistvale-evolution-relief-hard-aim.mjs'
const revision=version([import.meta.url,...['pivot-hard-source','pivot-hard-raid','rendezvous-sight','circuit-detachment','detach-hard-planner',
 'rally-field-policy','relief-hard-aim'].map(t=>'mistvale-evolution-'+t+'.mjs')])
import {target} from './mistvale-evolution-pivot-hard-raid.mjs'
// Controlled fork. Keep the first winning driver unchanged except for
// swapping which visible leader is selected. A test checks this contract.
export function select(M,frame,spec){
  if(!spec.nearest)return target(M,frame,spec.remote)
  const chief=frame.units.find(t=>!t.side&&t.type==='leader')
  if(!chief)return
  return frame.units.filter(t=>t.side&&t.type==='leader')
    .sort((a,b)=>M.distance(chief,a)-M.distance(chief,b))[0]
}
export function raid(M,ctx,model,{controller,start,spec},log){
  const parent=previousDriver(M,ctx,model,controller)
  let goal,crew=new Set()
  return v=>{
    if(v.round<start||v.round>=start+spec.span)return parent(v)
    const frame=sighting(M,v)
    if(!frame.units.some(u=>!u.side&&u.type==='leader'))return parent(v)
    goal??=select(M,frame,spec)?.id
    const lord=frame.units.find(t=>t.id===goal)
    if(!lord)return parent(v)
    const queue=dispatch(M,M.v4Visible(v),frame,lord,crew,spec.ratio)
    crew=new Set(queue.map(t=>t.u.id))
    let driver,pending,checked=false,again=false,n=0
    const send=(action,reason,extra={})=>{
      const e={stage:'sentry',round:v.round,goal,reason,action,...extra}
      log.push(e);ctx.notify(e)
      return action
    }
    return {next(live=v){
      if(!driver&&n++<54){
        const s=M.v4Visible(live),t=s.units.find(u=>u.id===goal)
        if(t){
          if(pending){
            const a=pending
            pending=null
            if(M.preview(s,a.id,a.target,a.attack))return send(a,'fire')
          }
          if(s.units.some(u=>!u.side&&!u.acted&&u.hp>0&&M.distance(u,t)<=u.mp+M.stats(u).reach)){
            const {choice:q,total}=plan(M,live,s,t,2,32)
            if(q){
              if(!checked){
                checked=true
                const b=boost(M,s,front(M,s),graph(M,live,s,t))
                if(b)return send(b.action,'support',{group:b.group})
              }
              const a={kind:'attack',id:q.u.id,target:t.id,attack:q.attack}
              if(q.here)return send(a,'fire',{total,hp:t.hp})
              pending=a
              return send({kind:'move',id:q.u.id,x:q.from.x,y:q.from.y,z:0},'deploy',{total,hp:t.hp})
            }
          }
          while(queue.length){
            const q=queue.shift(),u=s.units.find(p=>p.id===q.u.id)
            if(!u||u.acted||!u.mp)continue
            const z=step(M,s,lord,q)
            if(!z)continue
            pending=z.pending
            return send(z.action,'advance',{eta:q.eta})
          }
          const points=s.commands?.[0]
          if(!again&&spec.march&&points&&!points.used&&points.points>=M.commandTypes.march.cost){
            again=true
            const nearby=s.units.filter(u=>!u.side&&crew.has(u.id)&&!u.acted&&u.hp>0&&M.distance(u,t)>10)
            const groups=nearby.map(u=>({u,all:M.recipients(s,u.id,'march').filter(a=>crew.has(a.id))}))
              .sort((a,b)=>b.all.length-a.all.length)
            const group=groups[0]
            if(group?.all.length>=2){
              const route=dispatch(M,s,sighting(M,live),lord,crew,1)
              queue.push(...route.filter(t=>group.all.some(u=>u.id===t.u.id)))
              return send({kind:'order',order:'march',id:group.u.id},'march',{group:group.all.map(t=>t.id)})
            }
          }
        }
      }
      driver??=parent(live)
      return driver.next(live)
    }}
  }
}
export function run(opts={}){
  const jobs=[['near',7,.5,true],['before',6,.5,false],['after',8,.5,false],
    ['small',7,.3,false],['large',7,.7,false]]
  return trials(raid,jobs.map(([arm,start,ratio,nearest])=>({id:'2-52',arm,start,
    spec:{span:15,remote:true,ratio,nearest,march:false}})),revision,opts)
}
if(import.meta.main)run(choices())
