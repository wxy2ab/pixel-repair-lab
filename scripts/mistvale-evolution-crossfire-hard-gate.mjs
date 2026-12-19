// Let the previous commander recruit and supply normally. On a risky
// release, stop its queue and form a firing line around shared aim points.
import {version} from './mistvale-evolution-jobs.mjs'
import {landings} from './mistvale-evolution-contact-field.mjs'
import {sighting} from './mistvale-evolution-rendezvous-sight.mjs'
import {travel} from './mistvale-evolution-march-field.mjs'
import {parent,covering,send} from './mistvale-evolution-crossfire-hard-policy.mjs'
import {trials,options} from './mistvale-evolution-crossfire-hard-games.mjs'
const revision=version([import.meta.url,...['crossfire-hard-source','crossfire-hard-games',
 'crossfire-hard-policy','march-field','contact-field','rendezvous-sight'].map(t=>'mistvale-evolution-'+t+'.mjs')])
const mobile=u=>!u.side&&u.type!=='leader'&&!u.acted&&!u.guard&&!u.z&&!u.transport&&u.hp>0&&u.mp>0
const shield=(M,u)=>['armor','line'].includes(M.formation(u))
export function safe(M,v,a,radius){
  if(a?.kind!=='move')return true
  const s=M.v4Visible(v),lord=s.units.find(u=>!u.side&&u.type==='leader'),u=s.units.find(t=>t.id===a.id)
  if(!lord||!u||u===lord)return true
  const d=M.distance
  if(d(a,lord)<=radius+(shield(M,u)?1:0)||d(a,lord)<d(u,lord))return true
  const targets=s.units.filter(t=>t.side>0&&!t.guard&&t.hp>0&&(!s.fog||M.explored(s,t)))
  const all=s.units.filter(t=>!t.side&&u.id!==t.id&&t.hp>0&&!t.guard)
  return targets.some(t=>d(a,t)<=M.stats(u).reach&&all.filter(z=>d(z,t)<=M.stats(z).reach+1).length>=2)
}
export function gates(M,v,radius){
  const f=sighting(M,v),chief=f.units.find(u=>!u.side&&u.type==='leader')
  if(!chief)return []
  const travelTime=travel(f,chief)
  return f.homes.filter(h=>h.side).flatMap(home=>{
    const line=travelTime.path(home)
    if(!line.length)return []
    const where=line.find(p=>M.distance(chief,p)>=radius+1)??line.at(-1)
    return [{where,home}]
  })
}
export function relocate(M,s,who,lanes,radius){
  const chief=s.units.find(u=>!u.side&&u.type==='leader'),u=s.units.find(t=>t.id===who)
  if(!chief||!u||!mobile(u))return
  const allies=s.units.filter(t=>t.id!==who&&!t.side&&t.hp>0&&!t.guard)
  const visible=s.units.filter(t=>t.side>0&&t.hp>0&&!t.guard&&(!s.fog||M.explored(s,t)))
  const d=M.distance,tiles=M.mapOf(s).tiles,wall=shield(M,u),r=M.stats(u)
  const allyReach=new Map(allies.map(t=>[t,M.stats(t).reach]))
  function score(p){
    const deep=d(chief,p)
    if(deep<=1||deep>radius+wall)return -100
    const support=allies.filter(t=>d(t,p)<=2)
    const cover=wall?support.filter(t=>allyReach.get(t)>=3).length:support.filter(t=>shield(M,t)).length
    const joint=lanes.map(({where})=>{
      const near=allies.filter(t=>d(where,t)<=allyReach.get(t)).length
      const short=Math.max(0,d(where,p)-r.reach)
      return (short===0?4:0)-1.6*short+Math.min(3,near)*.6
    })
    const danger=visible.filter(t=>d(t,p)<=M.stats(t).reach).length
    return Math.max(-12,...joint)+.13*M.groundPower(u,tiles[p.y][p.x])+
      Math.min(3,support.length)*.7+Math.min(2,cover)*1.45-1.5*danger-
      Math.abs(deep-(wall?radius:radius+1-r.reach))*1.3
  }
  const options=landings(M,s,u.id,{root:true}).filter(p=>!p.z&&(p.hold||!p.special))
    .map(p=>({p,score:score(p)-.1*p.cost})).sort((a,b)=>b.score-a.score)
  const t=options[0],current=options.find(t=>t.p.hold)
  if(!current||!t||t.p.hold||t.score<=current.score+1.4)return
  const {x,y}=t.p
  return {kind:'move',id:who,x,y,z:0}
}
export function limit(M,ctx,model,{controller,start,spec},log){
  let events=[]
  const original=parent(M,{...ctx,notify:e=>events.push(e)},model,controller)
  const guarded=v=>{
    const driver=original(v)
    const active=v.round>=start&&v.round<start+spec.hold
    let roster,lanes
    return {next(live=v){
      if(!roster){
        const a=driver.next(live)
        if(!active||safe(M,live,a,spec.radius)){
          events.forEach(ctx.notify)
          events=[]
          return a
        }
        events=[]
        const s=M.v4Visible(live)
        lanes=gates(M,live,spec.radius)
        roster=s.units.filter(mobile).sort((a,b)=>+shield(M,b)-+shield(M,a)||M.stats(b).reach-M.stats(a).reach)
          .map(t=>t.id)
      }
      while(roster.length){
        const a=relocate(M,M.v4Visible(live),roster.shift(),lanes,spec.radius)
        if(a)return send(ctx,log,v.round,a,'lane',{gates:lanes.map(t=>t.where)})
      }
      return send(ctx,log,v.round,{kind:'end'},'defer')
    }}
  }
  return spec.max?covering(M,ctx,guarded,start,spec,log):guarded
}
export function run({group='gate',...opts}={}){
  const jobs={gate:[5,2,0],close:[4,3,5],far:[6,1,3]}
  const [radius,hold,max]=jobs[group]
  const ids=['4-65','1-20','6-39','1-119','2-103','5-50','1-53','1-125']
  return trials(limit,ids.map(id=>({id,arm:group,offset:0,spec:{radius,hold,max,span:4,lord:25,cost:.6}})),revision,opts)
}
if(import.meta.main)run(options())
