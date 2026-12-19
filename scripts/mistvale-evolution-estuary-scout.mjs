// Forward observer, reserve gunner, mobile command post. The score uses
// the starting keep as a scouting destination only while it is uncharted.
// Each seat has its own state and reassigns roles on every new observation.
import {publicField} from './mistvale-evolution-detach-lanes.mjs'
import {interrupt,styles} from './mistvale-evolution-estuary-contact.mjs'
import {shelter,responses} from './mistvale-evolution-cairn-shelter.mjs'

const ready=u=>u.hp>0&&!u.acted&&u.mp>0&&!u.z&&!u.guard&&!u.transport
const wall=(M,u)=>['armor','line'].includes(M.formation(u))
const coord=p=>({x:p.x,y:p.y,z:0})
export function post(M,c,home,q){
  const {s,chief,foes,range,line,map}=c,d=M.distance
  if(!ready(chief))return
  const field=publicField(M,s)
  const axes=map.spawns.filter(t=>t.type==='leader'&&t.side)
  const score=p=>{
    const away=d(home,p)
    const detour=Math.min(16,...axes.map(t=>Math.max(0,d(p,t)+away-d(home,t))))
    const exposure=foes.reduce((n,t)=>n+Math.max(0,2*range.get(t).mp+range.get(t).reach-d(p,t)),0)
    const guard=line.filter(t=>d(p,t)===1&&wall(M,t)).length
    const terrain=M.evasion(s,{...chief,...coord(p)})
    const far=Math.min(q.radius,away)
    return 7*far+1.8*detour-10*exposure+.28*terrain+3*guard-2*Math.max(0,away-q.radius)
  }
  let best=score(chief)+3,chosen
  for(const p of M.moves(s,chief.id,false)){
    if(!p.cost||p.z||!p.path.every(field.safe)||!field.safe(p)||M.wildAt?.(s,p)||M.defensePreview?.(s,chief,p))continue
    const value=score(p)
    if(value>best){chosen=p;best=value}
  }
  if(chosen)return M.v11Orders.move(chief,chosen)
}
export function scout(M,c,q){
  const {s,chief,foes,range,line,ranked}=c,d=M.distance
  if(ranked.some(t=>t.lord)||foes.some(t=>d(chief,t)<=range.get(t).mp+range.get(t).reach))return
  const paths=[]
  for(const t of ranked){
    if(!t.goal)continue
    const troops=line.filter(ready).map(u=>{
      const r=range.get(u),gun=Number(r.reach>=2),fly=Number(!!r.mobility?.fly)
      const reward=q.runner==='bow'?16*gun+2*r.reach:7*fly-7*gun-9*wall(M,u)
      return {u,t,score:reward+2.5*r.mp-1.6*d(u,t.goal)-.4*d(chief,t.goal)+2*t.region}
    })
    paths.push(...troops)
  }
  const field=publicField(M,s)
  let best
  for(const {u,t,score} of paths.sort((a,b)=>b.score-a.score).slice(0,4)){
    const goal=t.goal,before=d(u,goal)
    for(const p of M.moves(s,u.id,false)){
      if(p.z||!p.cost||!p.path.every(field.safe)||!field.safe(p)||M.wildAt?.(s,p)||M.defensePreview?.(s,u,p))continue
      const after=d(p,goal),reveal=after<=M.visionRadius(s,u,p)
      if(after>=before||reveal&&s.round<q.reveal)continue
      const threats=foes.filter(t=>d(p,t)<=range.get(t).mp+range.get(t).reach).length
      const value=score+3*(before-after)-10*threats+14*reveal+.09*M.evasion(s,{...u,...coord(p)})
      if(!best||value>best.value)best={u,p,value}
    }
  }
  if(best)return M.v11Orders.move(best.u,best.p)
}
function observe(M,v){
  const s=M.v4Visible(v)
  if(s.units.some(t=>!t.side&&t.hp>0&&t.type==='leader'))return M.v7Context(s)
}
export function mobilize(M,ctx,base,record,q){
  const attack=q.strike?interrupt(M,ctx,base,record,q.strike):base
  return live=>{
    const {round}=live
    if(round<2||round>15||!live.fog||live.config.victory!=='leaders'||M.townLimits(live).actions)return attack(live)
    const posts=q.shift&&round>=q.shift,forward=q.runner&&round<=q.until
    if(!posts&&!forward)return attack(live)
    let shifted=false,scouted=false,driver
    return {next(v=live){
      if(!shifted&&posts){
        shifted=true
        const c=observe(M,v),home=c?.map.spawns.find(t=>t.type==='leader'&&!t.side)
        const a=home&&post(M,c,home,q)
        if(a){
          ctx.notify({stage:'post',why:'shift',round,action:a})
          return a
        }
      }
      if(!scouted&&forward){
        scouted=true
        const c=observe(M,v),a=c&&scout(M,c,q)
        if(a){
          ctx.notify({stage:'scout',why:q.runner,round,action:a})
          return a
        }
      }
      driver??=attack(v)
      return driver.next(v)
    }}
  }
}
const {strike}=styles.contact
export const variants={
  flight:{shift:4,radius:9,strike},
  flank:{shift:6,radius:6,strike,guard:responses.brace},
  eyes:{runner:'fast',until:8,reveal:5,strike},
  reach:{runner:'bow',until:8,reveal:5,strike},
  roam:{shift:5,radius:8,runner:'bow',until:10,reveal:5,strike}
}
export function compose(M,ctx,base,record,risk,q){
  const move=mobilize(M,ctx,base,record,q)
  return q.guard?shelter(M,ctx,move,risk,q.guard,record):move
}
