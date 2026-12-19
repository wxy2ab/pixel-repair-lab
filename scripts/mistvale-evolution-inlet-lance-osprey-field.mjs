// Public end-of-turn counterpressure. Only projected enemy turns run in
// detached views. No new terrain, inventory, random stream or enemy AI.
import {publicField,assign} from './mistvale-evolution-detach-lanes.mjs'
import {begin,landings} from './mistvale-evolution-contact-field.mjs'

const clean=x=>Math.round(10000*x)/10000||0
const sum=(xs,f)=>xs.reduce((n,x)=>n+f(x),0)
const cap=n=>Math.min(n,4)
const live=u=>u.hp>0&&!u.z&&!u.guard&&!u.transport
const tile=(s,M,p)=>M.mapOf(s).tiles[p.y][p.x]
export function frame(M,v){
  if(v.phase!=='playing'||v.side!==0)return
  const lord=v.units.find(u=>!u.side&&u.type==='leader'&&live(u))
  if(!lord)return
  const us=v.units.filter(u=>!u.side&&live(u)),them=v.units.filter(u=>u.side>0&&live(u)&&(!v.fog||M.explored(v,u)))
  const units=v.units.filter(u=>!u.side||!v.fog||M.explored(v,u))
  const s=Object.create(Object.getPrototypeOf(v),{...Object.getOwnPropertyDescriptors(v),
    units:{value:units,enumerable:true}})
  return {M,s,us,them,lord,field:null}
}
function response(M,s,side){
  // Timed effects in the seat-relative board use its local round clock.
  const wrap=Number((s.seat??0)+side>=s.config.sides)
  const units=wrap?s.units.map(u=>u.effects?{...u,effects:u.effects.map(e=>({...e,until:e.until+1}))}:u):s.units
  const v=Object.create(Object.getPrototypeOf(s),{...Object.getOwnPropertyDescriptors(s),
    units:{value:units,enumerable:true}})
  return begin(M,v,side,s.round+wrap)
}
function lines(f,s,lord,rivals){
  const {M}=f,edges=[],sides=new Map()
  const field=f.field??=publicField(M,s)
  if(!field.safe(lord))return []
  for(const a of rivals){
    if(!field.safe(a))continue
    if(!sides.has(a.side))sides.set(a.side,response(M,s,a.side))
    const b=sides.get(a.side),u=b.units.find(t=>t.id===a.id),t=b.units.find(z=>z.id===lord.id)
    const rank=M.stats(u),range=rank.reach
    for(const p of landings(M,b,u.id)){
      if(!field.safe(p)||!p.path.every(field.safe)||M.distance(p,t)>range||!M.sight(b,p,t,field.tiles))continue
      if(!p.hold&&(M.defensePreview?.(b,u,p)?.failed||M.wildAt?.(b,p)))continue
      const moved=p.hold?u:{...u,x:p.x,y:p.y,mp:u.mp-p.cost}
      const projected=p.hold?b:{...b,units:b.units.map(z=>z.id===u.id?moved:z)}
      const d=M.distance(moved,t)
      let best
      for(const [i,w] of rank.attacks.entries()){
        if(d>w.reach)continue
        const profile=M.forecast(projected,moved,t,w)
        const odds=M.exchangeOdds(moved,t,profile)
        const value=odds.dealt+odds.kill*lord.hp*.45
        if(!best||best.value<value)best={value,id:u.id,side:a.side,cell:p.x+'/'+p.y,
          x:p.x,y:p.y,weapon:i,damage:odds.dealt,kill:odds.kill,loss:odds.loss,hold:p.hold}
      }
      if(best)edges.push(best)
    }
  }
  return assign(edges)
}
export function sketch(f,s=f.s){
  const {M}=f,d=M.distance,lord=s.units.find(u=>u.id===f.lord.id)
  const others=s.units.filter(u=>!u.side&&u.id!==lord.id&&live(u))
  const next=others.filter(u=>d(u,lord)===1),guards=next.filter(u=>['line','armor'].includes(M.formation(u)))
  const close=others.filter(u=>d(u,lord)<=2)
  const rivals=[],sides=new Set()
  let gap=12,ring=0,raw=0,direct=0,threat=0
  for(const u of f.them){
    const k=M.stats(u),distance=d(u,lord),eta=distance-k.reach
    gap=Math.min(gap,eta)
    if(eta<=2*k.mp)ring++
    if(eta>k.mp)continue
    rivals.push(u);sides.add(u.side)
    if(eta<=0&&M.inReach(s,u,lord,k.reach))direct++
    const power=Math.max(...k.attacks.map(w=>w.strikes*w.damage))
    raw+=power
    threat+=power/(1+Math.max(0,eta))
  }
  const keep=tile(s,M,lord)==='k',evade=M.evasion(s,lord)
  const rough=raw*.36+threat*.22+ring*2-evade*.4-next.length*1.6-guards.length*3-(keep?8:0)-gap
  return {lord,rivals,next,guards,close,keep,evade,rough,raw,direct,ring,gap,sides:sides.size}
}
export function measure(f,s=f.s,a=sketch(f,s)){
  const {lord,rivals,next,guards,close,keep,evade,raw,direct,ring,gap,sides}=a,{M}=f
  const picks=rivals.length?lines(f,s,lord,rivals):[]
  const r=M.stats(lord),hp=lord.hp,damage=sum(picks,t=>t.damage)
  const peak=Math.max(0,...picks.map(t=>t.damage)),kill=Math.max(0,...picks.map(t=>t.kill))
  const guard=guards.length>0
  const x=[1,cap(rivals.length),cap(direct),sides,hp/r.hp,next.length/6,+guard,
    cap(damage/hp),cap(picks.length),kill,cap(peak/hp),cap(picks.filter(t=>t.hold).length),
    cap(raw/(hp*2)),Math.min(6,ring)/3,gap/6,evade/60,+keep,hp/70,
    +!!s.fog,s.config.sides-2,+(s.config.victory==='leaders'),+!!lord.gear,
    +(lord.gear==='phoenix'),Math.min(8,close.length)/4,Math.min(2,s.round/20),
    cap(sum(picks,t=>t.loss)),+!!s.config.townLimits?.actions]
  if(!x.every(Number.isFinite))throw Error('Nonfinite end view')
  return {x:x.map(clean),danger:rivals.length,damage:clean(damage),hp,picks:picks.map(p=>({
    id:p.id,x:p.x,y:p.y,damage:clean(p.damage),kill:clean(p.kill)}))}
}
