// Early vision can matter more than moving a whole column. Commit one
// durable vanguard to the nearest public avenue. Keep every other actor
// with the parent controller except the first, newly viable joint shot.
import {version} from './mistvale-evolution-jobs.mjs'
import {landings} from './mistvale-evolution-contact-field.mjs'
import {sighting} from './mistvale-evolution-rendezvous-sight.mjs'
import {parent,covering,send} from './mistvale-evolution-crossfire-hard-policy.mjs'
import {options,trials} from './mistvale-evolution-crossfire-hard-games.mjs'
const revision=version([import.meta.url,...['crossfire-hard-games','crossfire-hard-policy',
 'rendezvous-sight','contact-field'].map(t=>'mistvale-evolution-'+t+'.mjs')])
export function peek(M,v,style){
  const s=M.v4Visible(v),d=M.distance,f=sighting(M,v)
  const chief=f.units.find(u=>!u.side&&u.type==='leader')
  if(!chief||!s.fog)return
  const foes=f.units.filter(t=>t.side>0)
  const aims=foes.length?foes:f.homes.filter(t=>t.side)
  const axis=aims.sort((a,b)=>d(chief,a)-d(chief,b))[0]
  if(!axis||d(axis,chief)<=6)return
  const own=s.units.filter(u=>!u.side&&!u.guard&&!u.z&&!u.transport&&u.hp>0&&u.type!=='leader'&&!u.acted&&u.mp)
  const ranges=own.map(u=>({u,r:M.stats(u),gap:d(u,axis)}))
  let best
  for(const {u,r,gap} of ranges){
    if(u.hp<.68*r.hp||gap<=r.reach||u.mp<3)continue
    for(const p of landings(M,s,u.id,{root:true})){
      if(p.z||p.hold||p.special||p.cost!==u.mp)continue
      const advance=gap-d(p,axis),depth=d(chief,p)
      if(advance<2||depth>14)continue
      const supports=ranges.filter(t=>t.u!==u&&d(t.u,p)<=t.r.reach+t.u.mp).length
      if(supports<2)continue
      const x=u.x,y=u.y
      const frontier=[[-1,0],[1,0],[0,-1],[0,1]].filter(([i,j])=>f.tiles[p.y+j]?.[p.x+i]==='?').length
      const value=2*advance+.5*depth+frontier+.07*M.groundPower(u,f.tiles[p.y][p.x])+
        .3*Math.min(5,supports)+(style==='hard'?.22*u.hp+.07*M.evasion(s,{...u,x:p.x,y:p.y}):1.5*r.mp)
      if(!best||value>best.value)best={value,frontier,supports,depth,from:[x,y],
        action:{kind:'move',id:u.id,x:p.x,y:p.y,z:0}}
    }
  }
  return best
}
export function scout(M,ctx,model,{controller,start,spec},log){
  const old=parent(M,ctx,model,controller)
  return live=>{
    if(live.round!==start)return old(live)
    const move=peek(M,live,spec.style)
    if(!move)return old(live)
    const next=covering(M,ctx,old,start,spec,log)
    let sent=false,driver
    return {next(v=live){
      if(!sent){
        sent=true
        const {action,...measures}=move
        return send(ctx,log,v.round,action,'scout',measures)
      }
      driver??=next(v)
      return driver.next(v)
    }}
  }
}
export function run(opts={}){
  const jobs=[['1-20',-1],['4-65',-1],['6-39',0],['1-125',-2],['4-65',0],['2-103',-1]]
  return trials(scout,jobs.map(([id,offset])=>({id,offset,arm:offset===0?'now':'advance',
    spec:{style:offset===0?'fast':'hard',max:2,cost:.8,lord:28,span:1}})),revision,opts)
}
if(import.meta.main)run(options())
