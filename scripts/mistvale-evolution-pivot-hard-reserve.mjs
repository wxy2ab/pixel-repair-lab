// Estimate relative strength with public, living units only. Distinguish
// a weak foe almost at our castle from a growing second front.
import {version} from './mistvale-evolution-jobs.mjs'
import {trials,choices,previousDriver} from './mistvale-evolution-pivot-hard-source.mjs'
import {front} from './mistvale-evolution-rally-field-policy.mjs'
import {landings} from './mistvale-evolution-contact-field.mjs'
const revision=version([import.meta.url,...['pivot-hard-source','rally-field-policy','contact-field'].map(t=>'mistvale-evolution-'+t+'.mjs')])
export function fronts(M,c){
  const d=M.distance,score=u=>u.hp+Math.max(0,...c.range.get(u).attacks.map(t=>t.damage*t.strikes))
  return [...Map.groupBy(c.foes,t=>t.side)].map(([side,list])=>{
    const lord=list.find(t=>t.type==='leader')
    const towards=list.toSorted((a,b)=>d(c.chief,a)-d(c.chief,b))
    const threat=t=>d(c.chief,t)-c.range.get(t).mp-c.range.get(t).reach
    const powerful=list.reduce((n,t)=>n+score(t),0)
    const near=towards.filter(t=>threat(t)<=2)
    return {side,lord,towards,powerful,near,visible:list.length,gap:d(c.chief,towards[0])}
  }).sort((a,b)=>b.powerful-a.powerful)
}
export function block(M,c,goal,u,risk,center){
  const dist=M.distance,here=dist(u,goal),s=c.s
  const r=c.range.get(u),guard=M.formation(u)==='armor'||M.formation(u)==='line'
  const map=M.mapOf(s)
  let best
  for(const p of landings(M,s,u.id,{root:true})){
    if(p.z||p.hold||p.cost!==u.mp||dist(p,goal)>=here||M.wildAt?.(s,p)||M.defensePreview?.(s,u,p)?.failed)continue
    const tile=map.tiles[p.y][p.x]
    let danger=0
    for(const t of c.foes){
      const f=c.range.get(t)
      const gap=dist(t,p)-f.reach
      if(gap<=f.mp)danger+=gap<=0?1:.45
    }
    const cover=c.units.filter(t=>t!==u&&dist(t,p)<=2).length
    const point=center?Math.max(0,dist(p,c.chief)-8):0
    const value=-5*Math.abs(dist(p,goal)-r.reach)-risk*danger*(guard?.6:1)+
      1.5*['h','f','k','c'].includes(tile)+.5*Math.min(5,cover)-point*2
    if(!best||value>best.value)best={action:{kind:'move',id:u.id,x:p.x,y:p.y,z:0},value,danger}
  }
  return best
}
export function reserve(M,ctx,model,{controller,start,spec},log){
  const old=previousDriver(M,ctx,model,controller)
  let watching
  return v=>{
    if(v.round<start||v.round>=start+spec.span||!v.units.some(t=>!t.side&&t.type==='leader'))return old(v)
    let driver
    const sent=new Set()
    return {next(live=v){
      if(!driver&&sent.size<spec.n){
        const s=M.v4Visible(live),c=front(M,s),d=M.distance
        let sides=fronts(M,c)
        const t=sides.find(z=>z.side===watching)??sides[0]
        if(t){
          watching=t.side
          const goal=spec.attack&&t.lord?t.lord:t.towards[0]
          const eta=u=>(d(u,goal)-c.range.get(u).reach)/Math.max(1,u.mp)
          const actors=c.line.filter(u=>u.hp>0&&!u.acted&&!u.guard&&!u.transport&&!u.z&&u.mp>0&&
            !sent.has(u.id)&&!c.meta.get(u).reach&&(!spec.center||d(c.chief,u)<=14))
          for(const u of actors.sort((a,b)=>eta(a)-eta(b))){
            const r=block(M,c,goal,u,spec.risk,spec.center)
            if(!r)continue
            sent.add(u.id)
            const e={stage:'sentry',round:v.round,reason:'pivot',goal:goal.id,side:t.side,power:t.powerful,
              visible:t.visible,near:t.near.length,gap:t.gap,...r}
            log.push(e);ctx.notify(e)
            return r.action
          }
        }
      }
      driver??=old(live)
      return driver.next(live)
    }}
  }
}
export function run(opts={}){
  const jobs=[['reinforce',13,9,8,false,true],['meet',12,11,7,false,true],
    ['main',13,16,10,true,false],['shield',15,6,9,false,true]]
  const plans=jobs.map(([arm,start,n,span,attack,center])=>({id:'2-52',arm,start,spec:{n,span,attack,center,risk:3}}))
  return trials(reserve,plans,revision,opts)
}
if(import.meta.main)run(choices())
