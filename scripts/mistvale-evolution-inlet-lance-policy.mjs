// A field army can start moving while the town is still being built.
// Keep the incumbent's opening and spend additional quotas on the march.
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {approach} from './mistvale-evolution-outrider-wing.mjs'
import {salvos} from './mistvale-evolution-tideline-hit-policy.mjs'
export const variants={
  stride:{start:2,limit:7,until:12,buy:false,screen:1,side:0,group:1},
  convoy:{start:3,limit:10,until:16,buy:true,screen:2,side:0,group:3},
  flank:{start:3,limit:8,until:14,buy:true,screen:2,side:1,group:2}
}
const active=u=>u&&!u.acted&&!u.transport&&!u.guard&&!u.z&&u.hp>0&&u.type!=='leader'
export function force(P,c,goal,q){
  const army=c.line.filter(active).map(u=>{
    const r=c.range.get(u),gap=P.distance(u,goal)
    const cost=Math.max(0,gap-r.reach-u.mp)/Math.max(1,r.mp)
    const power=Math.max(0,...r.attacks.map(w=>w.damage*w.strikes))
    const front=['armor','line'].includes(P.formation(u))
    return {id:u.id,front,home:P.distance(u,c.chief),range:r.reach,
      score:power+4*r.reach+1.3*r.mp-8*cost+5*u.hp/r.hp,mp:u.mp,step:r.mp,gap}
  })
  const reserve=army.filter(t=>t.home<=3).sort((a,b)=>+b.front- +a.front||a.score-b.score)
    .slice(0,Math.min(q.screen,Math.max(0,army.length-4)))
  return army.filter(t=>!reserve.includes(t)).sort((a,b)=>b.score-a.score).slice(0,q.limit)
}
// The main force focuses one keep until the commander is defeated. Reselect
// when a known site proves empty, or a commander actually threatens home.
export function target(P,c,focus,gone,q){
  const groups=c.ranked.filter(t=>t.goal&&!gone.has(t.side))
  const present=groups.filter(t=>t.lord)
  const alarm=present.find(t=>P.distance(t.lord,c.chief)<=8)
  if(alarm)return alarm
  const last=groups.find(t=>t.side===focus)
  if(last)return last
  const score=t=>{
    const g=t.lord??t.goal
    const reach=c.line.filter(active).map(u=>{
      const r=c.range.get(u)
      return (P.distance(u,g)-r.reach)/Math.max(1,r.mp)
    }).sort((a,b)=>a-b)
    return (reach[2]??reach[0]??12)+P.distance(g,c.chief)*.07-(t.lord?.hp?1:0)
  }
  const ordered=groups.map(t=>({t,v:score(t)})).sort((a,b)=>a.v-b.v)
  return (ordered[q.side]??ordered[0])?.t
}
export function player(build,q){
  if(!q)throw Error('Missing march parameters')
  return (M,ctx,base,record)=>{
    const P=masked(visible(M)),O=P.v11Orders
    const shoal=build(M,ctx,base,record),gone=new Set()
    let focus=0,last=null
    return initial=>{
      const r=initial.round
      if(r===1||r>q.until||!initial.config.townLimits?.actions)return shoal(initial)
      let steps=0,director,refills=0,orders=0,crew
      const moved=new Set(),fired=new Set()
      function act(v){
        const s=P.v4Visible(v)
        if(!s.units.some(t=>!t.side&&t.type==='leader'&&t.hp>0))return
        const c=P.v7Context(s)
        if(!c.chief)return
        if(last&&last.round===r&&!s.units.some(u=>u.id===last.id)&&(!s.fog||P.explored(s,last))){
          gone.add(last.side);focus=0;crew=null
        }
        last=null
        const t=target(P,c,focus,gone,q)
        if(!t)return
        const enemy=t.lord,g=enemy??t.goal
        if(!enemy&&P.explored(s,g)&&c.line.some(u=>P.distance(u,g)<=1)&&!s.fog)return
        if(focus!==t.side){crew=null;focus=t.side}
        const send=(action,why)=>{
          ctx.notify({stage:'lance',round:r,why,focus,action,team:crew?.map(t=>t.id)??[],
            funds:O.funds(s),actions:P.townCounts(s).actions})
          return action
        }
        // Quote the prerequisites before a craft; no assumed credit or
        // orders beyond the published limit. The first turn belongs to Shoal.
        if(q.buy&&r<=9&&!P.townBlocked(s,'actions')&&orders<4){
          const ready=P.economy.has(s,0,'sanctum',1,3)
          const supply=ready?(s.bag.tailwind??0)<2&&O.craft(s,'tailwind'):
            O.build(s,'sanctum',3,1)||P.capitalLevel(s,0)<2&&
            (O.build(s,'capital',2,1)||O.build(s,'academy',1))
          if(supply){orders++;return send(supply,'supply')}
        }
        if(r<q.start)return
        const pool=s.commands[0]
        if(enemy){
          const hit=salvos(P,s,c,enemy,v,{safe:false})
          if(hit){
            const {u,p,attack}=hit
            if(u!==p)return send(O.move(u,p),'aim')
            if(!pool.used&&pool.points>=P.commandTypes.charge.cost&&P.recipients(s,u.id,'charge').length)
              return send({kind:'order',id:u.id,order:'charge'},'charge')
            if(!fired.has(u.id)){
              const a=O.lesson(s,u,'flurry')||O.lesson(s,u,'focus')||
                !u.tonic&&(P.usable(s,u,'hawkbrew')?O.item(u,'hawkbrew'):!s.bag.hawkbrew&&O.craft(s,'hawkbrew'))
              if(a)return send(a,'prepare')
            }
            if(P.preview(s,u.id,enemy.id,attack)){
              last={round:r,id:enemy.id,side:enemy.side,x:enemy.x,y:enemy.y,z:0}
              fired.add(u.id)
              return send({kind:'attack',id:u.id,target:enemy.id,attack},'fire')
            }
          }
        }
        crew??=force(P,c,g,q)
        for(const [i,a] of crew.entries()){
          const u=c.line.find(t=>t.id===a.id)
          if(!active(u)||!u.mp||moved.has(u.id))continue
          moved.add(u.id)
          const order=approach(P,v,c,u,g,0,i%3===0?0:i%3===1?1.25:-1.25)
          if(order)return send(order,'march')
        }
        if(refills>=5)return
        const need=crew.map(a=>c.line.find(t=>t.id===a.id)).filter(active).filter(u=>{
          const a=c.range.get(u)
          return u.mp<a.mp&&P.distance(u,g)>a.reach
        })
        if(!need.length)return
        if((need.length>=q.group||enemy&&need.some(u=>P.distance(u,g)<=c.range.get(u).mp+c.range.get(u).reach))&&
          P.usable(s,c.chief,'tailwind')){
          moved.clear();refills++;return send(O.item(c.chief,'tailwind'),'wind')
        }
        if(enemy){
          const lead=need.find(u=>P.distance(u,g)<=c.range.get(u).mp+c.range.get(u).reach)
          if(lead){
            const a=P.usable(s,lead,'elixir')?O.item(lead,'elixir'):!s.bag.elixir&&O.craft(s,'elixir')
            if(a){
              if(a.kind==='use'){refills++;moved.delete(lead.id)}
              return send(a,'dash')
            }
          }
        }
      }
      return {next(v=initial){
        if(!director&&steps++<96){
          const a=act(v)
          if(a)return a
        }
        director??=shoal(v)
        return director.next(v)
      }}
    }
  }
}
