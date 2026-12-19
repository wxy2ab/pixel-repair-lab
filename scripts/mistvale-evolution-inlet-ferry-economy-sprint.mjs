import {join} from 'node:path'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {home} from './mistvale-evolution-inlet-purse-data.mjs'
import {cli} from './mistvale-evolution-inlet-ferry-economy.mjs'
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {situation} from './mistvale-evolution-toll-position.mjs'
import {liveEdges} from './mistvale-evolution-inlet-ground-relay-policy.mjs'

const revision=version([...sources('mistvale-evolution-inlet-ferry-economy-sprint.mjs')])
export const root=join(home,'..','inlet-ferry-economy',revision)
export const plans={
  spear:{depart:4,burst:8,rate:2,tilt:0},
  arrow:{depart:4,burst:7,rate:4,tilt:0},
  column:{depart:3,burst:8,rate:1,tilt:1},
  skirmish:{depart:3,burst:7,rate:2,tilt:-2},
  express:{depart:2,burst:7,rate:3,tilt:0},
  pincer:{depart:3,burst:6,rate:4,tilt:2},
  flight:{depart:2,burst:6,rate:2,tilt:-1},
  siege:{depart:4,burst:8,rate:4,tilt:2}
}
export function enlistScore(r,q){
  const power=Math.max(...r.attacks.map(w=>w.damage*w.strikes))
  return (power+q.rate*4*r.reach+5*r.mp+18*Number(!!r.mobility.fly))/(10+r.cost)
}
function supply(P,v,b,q,goal){
  const {s}=b,O=P.v11Orders
  const wind=O.build(s,'sanctum',3,1)||O.build(s,'capital',2)||O.craft(s,'tailwind')
  if(wind)return wind
  if(s.round>q.depart)return
  const slots=P.recruitCells(v)
  if(!slots.length)return
  const offers=P.recruitTypes(s).map(type=>({type,r:P.stats(P.twilightUnit(s,{type,side:0}))}))
    .filter(t=>t.r.cost<=s.gold[0]-(s.round===1?0:7))
    .sort((a,b)=>enlistScore(b.r,q)-enlistScore(a.r,q))
  if(!offers.length)return
  const p=slots.sort((a,b)=>P.distance(a,goal)-P.distance(b,goal))[0]
  return {kind:'recruit',type:offers[0].type,x:p.x,y:p.y,z:p.z??0}
}
function rush(P,v,b,q,state,goal,target){
  const d=P.distance,{lord,friends,s}=b,pool=s.commands[0]
  const crew=friends.filter(u=>!u.z&&u.hp&&!u.transport&&!u.guard&&!u.acted)
    .sort((a,b)=>d(a,goal)-d(b,goal)||P.stats(b).mp-P.stats(a).mp)
  function order(type,units,minimum){
    if(pool.used||pool.points<P.commandTypes[type].cost)return
    const ids=new Set(units.map(u=>u.id))
    const first=friends.map(u=>({id:u.id,n:P.recipients(s,u.id,type).filter(t=>ids.has(t.id)).length}))
      .sort((a,b)=>b.n-a.n)[0]
    if(first&&first.n>=minimum)return {kind:'order',order:type,id:first.id}
  }
  const hits=target&&liveEdges(P,v,b,target)
  if(hits?.length){
    const score=h=>h.dealt+35*h.kill+(h.p.hold?2:0)
    const hit=hits.sort((a,b)=>score(b)-score(a))[0]
    const charge=order('charge',hits,1)
    if(charge)return charge
    return hit.p.hold?{kind:'attack',id:hit.id,target:target.id,attack:hit.attack}:
      P.v11Orders.move(crew.find(t=>t.id===hit.id),hit.p)
  }
  for(const u of crew){
    if(!u.mp||state.moved.has(u.id))continue
    state.moved.add(u.id)
    const gap=d(u,goal)
    let high=0,best
    for(const p of P.moves(v,u.id,false)){
      if(p.z||!p.path?.length||p.cost>u.mp||d(p,goal)>=gap)continue
      if((!s.fog||P.explored(s,p))&&(P.wildAt?.(s,p)||P.defensePreview?.(s,u,p)))continue
      const flank=((p.x-u.x)*(goal.y-u.y)-(p.y-u.y)*(goal.x-u.x))/gap
      const score=5*(gap-d(p,goal))+(gap>10?q.tilt:0)*flank-.15*p.cost
      if(score>high){high=score;best=p}
    }
    if(best)return P.v11Orders.move(u,best)
  }
  const spent=crew.filter(t=>t.mp+2<=P.stats(t).mp)
  if(!spent.length)return
  const stocks=s.bag.tailwind??0
  const march=order('march',spent,2)
  if(march){state.moved.clear();return march}
  const canReach=spent.filter(t=>d(t,goal)<=P.stats(t).reach+stocks*P.stats(t).mp)
  if(stocks&&(canReach.length>=3||s.round>=q.burst||target)&&P.usable(s,lord,'tailwind')){
    state.moved.clear()
    return {kind:'use',id:lord.id,item:'tailwind'}
  }
}
export function player(q){
  return (M,ctx,base,record)=>{
    const P=masked(visible(M))
    return view=>{
      if(view.round>11||view.config.victory!=='leaders'||view.config.sides!==2)return base(view)
      let turn,n=0
      const state={moved:new Set()}
      return {next(v=view){
        if(!turn&&n++<65){
          const b=situation(P,v)
          if(b?.lord){
            const target=b.foes.find(t=>t.u.type==='leader')?.u
            const goal=target??P.mapOf(b.s).spawns.find(t=>t.side&&t.type==='leader')
            const action=goal&&(supply(P,v,b,q,goal)||(v.round>=q.depart&&rush(P,v,b,q,state,goal,target)))
            if(action){
              record({stage:'procure',round:v.round,gold:v.gold[0],wind:v.bag.tailwind??0,seen:!!target})
              ctx.notify({stage:'procure',round:v.round,action,why:'sprint'})
              return action
            }
          }
        }
        turn??=base(v)
        return turn.next(v)
      }}
    }
  }
}
if(import.meta.main)cli(root,revision,plans,player)
