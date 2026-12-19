// Recompute legal approach lanes after vacating a keep or plugging a gap.
// A shorter enemy list alone is insufficient. Require both lower projected
// firing pressure and lower risk learned on actual preceding end positions.
import {frame,sketch,measure} from './mistvale-evolution-inlet-lance-osprey-field.mjs'
import {predict} from './mistvale-evolution-inlet-lance-osprey-risk.mjs'
import {focus,finish} from './mistvale-evolution-inlet-lance-osprey-focus.mjs'
import {publicField} from './mistvale-evolution-detach-lanes.mjs'

const fixed=x=>+x.toFixed(6)
const live=u=>!u.acted&&u.mp>0
const same=(p,q)=>p.x===q.x&&p.y===q.y&&!q.z
const at=(v,id)=>v.units.find(t=>t.id===id)
function ordinary(f,u,p){
  const {M,s}=f
  if(!p.path?.length||p.cost<=0||p.cost>u.mp||p.z||!same(p,p.path.at(-1)))return false
  const field=f.field??=publicField(M,s),map=M.mapOf(s)
  return p.path.every(q=>field.safe(q)&&'.rhfcb'.includes(field.tiles[q.y][q.x])&&
    !M.wildAt?.(s,q)&&!M.defensePreview?.(s,u,q)&&!(map.treasure&&same(q,map.treasure))&&
    ![map.loot,map.economy?.plots,map.economy?.sources,s.eco?.caches].some(xs=>xs?.some(z=>same(q,z))))
}
function position(f,u,p){
  const units=f.s.units.map(t=>t.id===u.id?{...t,x:p.x,y:p.y,z:0,mp:u.mp-p.cost}:t)
  // response() detaches the configuration before querying enemy movement.
  return Object.create(Object.getPrototypeOf(f.s),{...Object.getOwnPropertyDescriptors(f.s),
    units:{value:units,enumerable:true}})
}
function estimate(net,q){
  const [attack,lost,later]=predict(net,q.x).map(fixed)
  return {attack,lost,later,load:q.x[7],shooters:q.picks.length,max:q.x[9]}
}
export function improvement(a,b,price){
  if(b.load>=a.load-.075||b.max>a.max+.12||b.lost>a.lost+.01)return -1
  return fixed(.57*(a.lost-b.lost)+.12*(a.later-b.later)+.13*(a.attack-b.attack)+
    .18*(Math.min(1.6,a.load)-Math.min(1.6,b.load))+.13*(a.max-b.max)-price)
}
function candidates(f,v,a,board,kind){
  const {M,lord}=f,d=M.distance,retreat=kind==='evade',menu=[]
  const guards=f.us.filter(u=>u!==lord&&live(u)&&d(u,lord)<=u.mp+3)
    .sort((u,w)=>d(u,lord)-d(w,lord)||w.hp-u.hp).slice(0,5)
  for(const u of retreat?(live(lord)?[lord]:[]):guards){
    for(const p of M.moves(v,u.id,false)){
      if(!ordinary(f,u,p))continue
      const blocked=board.picks.filter(t=>same(p,t))
      const adjacent=d(p,lord)===1
      if(!retreat&&!adjacent&&!blocked.length)continue
      const s=position(f,u,p),b=sketch(f,s)
      const screen=!retreat&&adjacent&&['armor','line'].includes(M.formation(u))
      const price=retreat?(a.keep?.085:.03)+.012*p.cost+Math.max(0,a.close.length-b.close.length)*.01:
        .012+Math.max(0,.75-u.hp/M.stats(u).hp)*.07
      const priority=a.rough-b.rough+(screen?9:0)+blocked.reduce((n,t)=>n+t.damage,0)-price*20
      menu.push({u,p,s,b,priority,price})
    }
  }
  return menu.sort((a,b)=>b.priority-a.priority).slice(0,retreat?5:4)
}
function redirect(f,v,a,q,before,net,kind){
  let best=null
  for(const {s,b,u,p,price} of candidates(f,v,a,q,kind)){
    const result=measure(f,s,b),after=estimate(net,result)
    const score=improvement(before,after,price)
    if(score<(kind==='evade'?.10:.045)||best&&best.score>=score)continue
    best={action:{kind:'move',id:u.id,x:p.x,y:p.y,z:0},kind,score,before,after}
  }
  return best
}
function punish(f,v,a,q,before){
  const {M,lord}=f
  const pool=f.us.filter(u=>u!==lord&&!u.acted)
  for(const t of q.picks.slice().sort((x,y)=>y.damage-x.damage).slice(0,2)){
    const enemy=at(f.s,t.id)
    if(!enemy||!a.rivals.includes(enemy))continue
    const ready=pool.filter(u=>M.distance(u,enemy)<=M.stats(u).reach)
    if(ready.length<2)continue
    const fire=focus(M,v,enemy,ready)
    if(!fire||fire.kill<.65||fire.loss>.3)continue
    return {action:fire.action,kind:'focus',pool:fire.pool,kill:fixed(fire.kill),
      first:fixed(fire.firstKill),loss:fixed(fire.loss),score:fixed(fire.kill-fire.loss),before}
  }
}
export function second(M,v,p){
  const target=at(v,p.action.target)
  if(!target||!target.side||target.hp<=0||v.fog&&!M.explored(v,target))return null
  return finish(M,v,target,v.units.filter(u=>!u.side&&u.id!==p.action.id&&p.pool.includes(u.id)))
}
export function trigger(a){
  return a?.kind==='end'||a?.kind==='attack'||a?.kind==='skill'
}
export function propose(M,v,a,net){
  if(!trigger(a)||v.phase!=='playing'||v.side!==0)return null
  const end=a.kind==='end'
  const lord=v.units.find(t=>!t.side&&t.type==='leader')
  if(!lord||!end&&(a.id!==lord.id||!live(lord)))return null
  const f=frame(M,v)
  if(!f||!f.them.length)return null
  const now=sketch(f)
  if(!now.rivals.length)return null
  const q=measure(f,f.s,now),before=estimate(net,q)
  if(before.load<.39||before.lost<.08&&before.load<.70)return null
  // Preserve a strong immediate attack. For other commitments consider
  // neutralizing the attacker while the chief still has movement points.
  if(!end&&a.kind==='attack'){
    const t=at(f.s,a.target),fight=t&&M.preview(f.s,lord.id,t.id,a.attack)
    if(!fight||t.type==='leader'||M.exchangeOdds(lord,t,fight).kill>.60)return null
  }
  const ctx={n:v.config.sides,goal:v.config.victory,hp:q.hp,round:v.round,keep:+now.keep,
    mobile:+live(lord),count:before.shooters,risk:before.lost,load:before.load,phase:a.kind}
  const evade=redirect(f,v,now,q,before,net,'evade')
  if(!end){
    const initiative=punish(f,v,now,q,before)??(evade?.score>=.20?evade:null)
    return initiative?{ctx,initiative}:null
  }
  const escort=redirect(f,v,now,q,before,net,'escort')
  if(!escort&&!evade)return null
  const initiative=escort&&(!evade||escort.score>=evade.score*.7)?escort:evade
  return {ctx,initiative,...(escort?{escort}:{}),...(evade?{evade}:{})}
}
