// Allocate one physical firing cell per fighter. Edge weights are based
// on the public combat engine. A waiting fighter consumes no cell.
import {landings,place} from './mistvale-evolution-contact-field.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'

// Rectangular assignment with a private zero-value wait for every row.
// Returns original edge objects including the chosen weapon, not just ids.
export function assign(edges){
  const people=new Map(),cells=new Map(),by=[]
  for(const e of edges){
    if(!Number.isFinite(e.value))throw Error('Non-finite firing value')
    if(e.value<=0)continue
    if(!people.has(e.id)){people.set(e.id,people.size+1);by.push(new Map())}
    if(!cells.has(e.cell))cells.set(e.cell,cells.size+1)
    const row=by[people.get(e.id)-1],col=cells.get(e.cell)
    if(!row.has(col)||row.get(col).value<e.value)row.set(col,e)
  }
  const n=people.size,m=cells.size+n
  const left=new Float64Array(n+1),right=new Float64Array(m+1)
  const owner=new Int32Array(m+1),via=new Int32Array(m+1)
  for(let i=1;i<=n;i++){
    owner[0]=i
    const cost=new Float64Array(m+1).fill(Infinity),seen=new Uint8Array(m+1)
    let j=0
    do{
      seen[j]=1
      const actor=owner[j],row=by[actor-1]
      let delta=Infinity,next=0
      for(let k=1;k<=m;k++)if(!seen[k]){
        const w=-(row.get(k)?.value??0)-left[actor]-right[k]
        if(w<cost[k]){cost[k]=w;via[k]=j}
        if(cost[k]<delta){delta=cost[k];next=k}
      }
      for(let k=0;k<=m;k++){
        if(seen[k]){left[owner[k]]+=delta;right[k]-=delta}
        else cost[k]-=delta
      }
      j=next
    }while(owner[j])
    while(j){const k=via[j];owner[j]=owner[k];j=k}
  }
  const chosen=[]
  for(let j=1;j<=cells.size;j++){
    const e=owner[j]&&by[owner[j]-1].get(j)
    if(e)chosen.push(e)
  }
  return chosen
}
export function publicField(M,s){
  const map=M.mapOf(s),layer=map.layers?.[0]??map
  const inside=p=>!p.z&&p.x>=0&&p.y>=0&&p.x<layer.w&&p.y<layer.h
  const known=p=>inside(p)&&(!s.fog||M.explored(s,p))
  const safe=p=>known(p)&&(!s.fog||layer.tiles[p.y][p.x]!=='w'||
    M.neighbors(p.x,p.y,0).every(q=>!inside(q)||known(q)))
  const tiles=s.fog?Array.from({length:layer.h},(_,y)=>Array.from({length:layer.w},(_,x)=>
    known({x,y,z:0})?layer.tiles[y][x]:'m').join('')):layer.tiles
  return {safe,tiles}
}
const total=(a,k)=>a.reduce((v,t)=>v+t[k],0)
const active=u=>!u.side&&!u.acted&&!u.guard&&!u.transport&&!u.z&&u.hp>0&&u.type!=='leader'
export function reachable(M,s,lord){
  return s.units.filter(u=>active(u)&&M.distance(u,lord)<=u.mp+M.stats(u).reach)
}
export function lanes(M,s,lord,field,root){
  if(!field.safe(lord))return []
  const edges=[]
  for(const u of reachable(M,s,lord)){
    if(!field.safe(u))continue
    const r=M.stats(u)
    for(const p of landings(M,s,u.id,{root})){
      if(p.z||p.special||!field.safe(p))continue
      const gap=M.distance(p,lord)
      if(gap>r.reach||!M.sight(s,p,lord,field.tiles))continue
      const at=p.hold?u:{...u,x:p.x,y:p.y,mp:u.mp-p.cost}
      let best
      for(const [attack,w] of r.attacks.entries()){
        if(gap>w.reach)continue
        const odds=M.forecast(s,at,lord,w)
        const {dealt,taken,loss,kill}=M.exchangeOdds(at,lord,odds)
        const value=dealt+5*kill-.18*taken-4*loss-.025*p.cost
        if(value>0&&(!best||value>best.value))best={id:u.id,cell:p.x+'/'+p.y,p,attack,value,dealt,taken,kill,loss}
      }
      if(best)edges.push(best)
    }
  }
  return edges
}
// Moving an archer off a choke can give a previously blocked ally its
// first legal shot. Rebuild the remaining graph for each proposed opener.
// No assumption about the victim's future orders, HP, or combat rolls.
export function rankOpeners(edges,after){
  const allocated=assign(edges)
  const top=edges.slice().sort((a,b)=>b.value-a.value||a.id-b.id)
  const candidates=new Set([...allocated,...top.slice(0,4)])
  const used=new Set()
  for(const e of top){
    if(used.has(e.id))continue
    used.add(e.id)
    if(!e.p.hold)candidates.add(e)
  }
  let best=null
  for(const first of candidates){
    const rest=assign(after(first))
    const strikes=[first,...rest]
    const damage=total(strikes,'dealt')
    const score=total(strikes,'value')+.04*first.value
    if(!best||score>best.score)best={first,damage,score,slots:strikes.length,staticSlots:allocated.length}
  }
  return best
}
export function volley(M,s,lord,field){
  const P=masked(M,s)
  const edges=lanes(P,s,lord,field,true)
  if(!edges.length)return null
  return rankOpeners(edges,first=>{
    if(first.p.hold)return edges.filter(e=>e.id!==first.id)
    const board=place(s,first.id,first.p)
    const actor=board.units.find(u=>u.id===first.id)
    actor.acted=true
    actor.mp=0
    return lanes(P,board,lord,field,false)
  })
}
