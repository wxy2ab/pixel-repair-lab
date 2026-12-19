// After reaching a vacated castle, inspect both flanks instead of
// returning all scouts to a goal they have already explored.
import {search} from './mistvale-evolution-estuary-hard.mjs'
import {keys as before,drive as earlier} from './mistvale-evolution-estuary-hard-reinvest.mjs'
import {edge} from './mistvale-evolution-estuary-hard-trail.mjs'
import {rush} from './mistvale-evolution-estuary-hard-charge.mjs'
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {situation} from './mistvale-evolution-toll-position.mjs'
import {rebuild,repairs} from './mistvale-evolution-cairn-rebuild.mjs'

export const keys=[...before,'a7fe615ca5c230df873a8c4d4ad51a88a04d0f8fa1e9bbca828d19e284deab50']
export function menu(prior){
  const t=prior.filter(t=>t.arm.startsWith('estuary-reinvest-')&&t.report.kills)
    .sort((a,b)=>b.report.alive-a.report.alive)[0]
  const kill=t.report.own.find(t=>t.removed)
  const choices=[]
  for(const wait of [2,1])for(const kind of ['rider','bow','single'])for(const sign of [-1,1])
    choices.push({focus:t.q,at:kill.round+wait,sign,kind,save:0})
  return choices
}
export function drive(M,ctx,spec,record,risk,q){
  const P=masked(visible(M)),base=earlier(M,ctx,spec,record,risk,q.focus)
  const retired=new Set(),scanned=new Set()
  let watch
  const hunt=rush(P,ctx,base,q)
  const sweep=live=>{
    const round=live.round
    let turn,n=0,refills=0
    const moved=new Set()
    function scout(v){
      const b=situation(P,v)
      if(!b)return
      const {s}=b,c=P.v7Context(s)
      const unseen=c.ranked.filter(t=>!retired.has(t.side))
      if(!unseen.length||unseen.some(t=>t.lord))return
      const home=c.map.spawns.find(u=>u.type==='leader'&&u.side===unseen[0].side)
      if(!home)return
      const value=u=>{
        const r=P.stats(u),distance=P.distance(u,home)
        return 2.5*r.mp+r.reach*2-distance+(q.kind==='bow'?5*r.reach:0)+(q.kind==='single'?-3*r.mp:0)
      }
      const scouts=c.line.filter(u=>u.hp>0&&!u.acted&&!u.guard&&!u.transport&&!u.z)
        .sort((a,b)=>value(b)-value(a))
      for(const u of scouts){
        const leg=[6*q.sign,-6*q.sign,11*q.sign,-11*q.sign]
        const point=leg.map(n=>edge(c.map,home,n)).find(p=>!scanned.has(p.x+'/'+p.y)&&!P.explored(s,p))
        if(!point)return
        const d=P.distance(u,point)
        const marker=point.x+'/'+point.y
        if(d<=2){scanned.add(marker);continue}
        if(!moved.has(u.id)&&u.mp){
          const list=P.moves(v,u.id,false).filter(p=>!p.z&&p.path?.length&&p.cost<=u.mp&&P.distance(p,point)<d)
          const score=p=>P.distance(p,point)-.1*p.cost
          const p=list.sort((a,b)=>score(a)-score(b))[0]
          if(p){
            moved.add(u.id)
            const known=!s.fog||P.explored(s,p)
            if(known&&P.defensePreview?.(s,u,p)?.failed)continue
            return P.v11Orders.move(u,p)
          }
        }
        if(refills<=5&&u.mp<P.stats(u).mp){
          const a=P.usable(s,u,'elixir')?P.v11Orders.item(u,'elixir'):!s.bag.elixir&&P.v11Orders.craft(s,'elixir',25)
          if(a){
            if(a.kind==='use'){moved.delete(u.id);refills++}
            return a
          }
        }
      }
    }
    return {next(v=live){
      if(watch){
        if(!P.v4Visible(v).units.some(u=>u.id===watch.id&&u.hp>0))retired.add(watch.side)
        watch=null
      }
      if(!turn&&round>=q.at&&n++<48){
        const a=scout(v)
        if(a){ctx.notify({stage:'sweep',round,action:a});return a}
      }
      turn??=(round>=q.at?hunt:base)(v)
      const a=turn.next(v)
      if(a.kind==='attack')watch=P.v4Visible(v).units.find(u=>u.side&&u.id===a.target&&u.type==='leader')
      return a
    }}
  }
  return rebuild(M,ctx,sweep,record,{...repairs.split,start:q.at})
}
await search({url:new URL(import.meta.url),main:import.meta.main,round:'sweep',keys,menu,drive,stop:3})
