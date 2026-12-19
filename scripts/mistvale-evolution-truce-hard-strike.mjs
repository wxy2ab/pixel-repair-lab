// Delay the first local fight and send a mobile detachment to the more
// distant public fort. The controller is not told where a missing lord
// has moved. It can turn to a different goal once the fort is explored.
import {version} from './mistvale-evolution-jobs.mjs'
import {campaign,options} from './mistvale-evolution-truce-hard-games.mjs'
import {strategy,lanes} from './mistvale-evolution-truce-hard-policy.mjs'
import {front} from './mistvale-evolution-rally-field-policy.mjs'
import {stock} from './mistvale-evolution-concert-hard-wind.mjs'
import {send} from './mistvale-evolution-crossfire-hard-policy.mjs'
import {approach} from './mistvale-evolution-outrider-wing.mjs'
import {shots,actions} from './mistvale-evolution-sequence-volley.mjs'
const revision=version([import.meta.url,'mistvale-evolution-truce-hard-wing.mjs',...['truce-hard-games','truce-hard-policy','concert-hard-wind',
  'outrider-wing','sequence-volley','rally-field-policy','crossfire-hard-policy'].map(t=>'mistvale-evolution-'+t+'.mjs')])
export function target(M,c,preference,locked){
  const rows=c.ranked.filter(t=>t.goal)
  const found=rows.find(t=>t.side===locked)
  if(found)return found
  const known=rows.filter(t=>!!t.lord)
  const ordered=rows.slice().sort((a,b)=>M.distance(b.goal,c.chief)-M.distance(a.goal,c.chief))
  return (preference==='near'?ordered.at(-1):preference==='visible'&&known.length?known[0]:ordered[0])
}
export function column(M,c,goal,spec,moved,team){
  const d=M.distance
  const line=c.line.filter(t=>!t.acted&&t.hp>0&&!t.z&&!t.guard&&!t.transport&&t.mp>0)
  const guards=c.line.filter(t=>t.hp>0&&d(t,c.chief)<=9)
    .sort((a,b)=>d(a,c.chief)-d(b,c.chief)).slice(0,spec.keep)
  const cost=u=>{
    const r=c.range.get(u),time=(d(u,goal)-r.reach)/r.mp
    const shift=spec.flank*Math.sign((goal.x-c.chief.x)*(u.y-c.chief.y)-(goal.y-c.chief.y)*(u.x-c.chief.x))
    return time-1.2*team.has(u.id)-.15*r.reach+.15*(1-u.hp/r.hp)-.6*shift
  }
  return line.filter(t=>!guards.includes(t)&&!moved.has(t.id)&&t.hp>c.range.get(t).hp*.25&&
    (!spec.free||!c.meta.get(t)?.reach||team.has(t.id))).sort((a,b)=>cost(a)-cost(b))
}
export function raid(M,ctx,model,task,log){
  const {spec,start}=task,prior=strategy(M,ctx,model,task,log)
  let locked,seq=0
  const team=new Set()
  return live=>{
    const elapsed=live.round-start
    if(elapsed<spec.supply||elapsed>=spec.until)return prior(live)
    let driver,n=0,trades=0,used=false,pending
    const moved=new Set()
    return {next(v=live){
      const emit=(a,reason,info={})=>send(ctx,log,v.round,a,reason,info)
      if(!driver&&n++<50){
        const s=M.v4Visible(v)
        if(s.units.some(t=>!t.side&&t.type==='leader'&&t.hp>0)){
          if(pending){
            const a=pending;pending=null
            if(M.preview(s,a.id,a.target,a.attack))return emit(a,'confirm')
          }
          if(!used&&trades++<6){
            const a=stock(M,s,spec.gold)
            if(a)return emit(a,'supply',{coins:s.gold[0]})
          }
          if(elapsed>=spec.launch){
            const c=front(M,s),r=target(M,c,spec.style,locked)
            if(r){
              const {goal,lord,side}=r
              locked=side
              const info={goal:[goal.x,goal.y],visible:!!lord,side}
              if(lord){
                const q=shots(M,v,lord.id)
                if(q?.best.length){
                  if(q.buff)return emit(q.buff,'surge',info)
                  const idx=(spec.order?.[seq++]??0)%q.best.length
                  const [a,b]=actions(q.best[idx],lord.id)
                  pending=b
                  return emit(a,'opening',{...info,target:lord.id,hp:lord.hp,count:q.best.length})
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
              if(!used&&moved.size>=spec.quorum&&M.usable(s,c.chief,'tailwind')){
                const n=moved.size
                moved.clear();used=true
                return emit(M.v11Orders.item(c.chief,'tailwind'),'wind',{...info,n})
              }
            }
          }
        }
      }
      driver??=prior(v)
      return driver.next(v)
    }}
  }
}

import {build,sets} from './mistvale-evolution-truce-hard-wing.mjs'
export const lines=[[2,0,0],[2,1,0],[1,1,0]]
export function run(opts={}){
  const proposals=lines.map((order,i)=>{
    const t=build(sets.tide[3],i,'strike')
    t.spec.order=order
    return t
  })
  return campaign(raid,proposals,revision,opts)
}
if(import.meta.main)run(options())
