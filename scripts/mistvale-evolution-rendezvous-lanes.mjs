// Determine where two fronts might meet along a public corridor. Unknown
// terrain always has the same *assumed* cost, never an engine lookup.
// Paths are hypotheses, not legal orders. The live field validates orders.
import {zones,gap,value} from './mistvale-evolution-rendezvous-zones.mjs'

export function corridor(s,start,end){
  const {w,h,tiles}=s
  const index=p=>p.y*w+p.x
  const root=index(start),dest=index(end)
  const prev=new Int32Array(w*h).fill(-1),cost=new Int32Array(w*h).fill(1e8)
  const queue=[[root]]
  cost[root]=0
  for(let t=0;t<queue.length&&t<=cost[dest];t++){
    const list=queue[t]
    if(!list)continue
    for(const i of list){
      if(cost[i]!==t||i===dest)continue
      const x=i%w,y=Math.floor(i/w),b=y+(x&1)
      for(const [qx,qy] of [[x,y-1],[x+1,b-1],[x+1,b],[x,y+1],[x-1,b],[x-1,b-1]]){
        if(qx<0||qx>=w||qy<0||qy>=h)continue
        const k=qy*w+qx,l=tiles[qy][qx]
        if(l==='m')continue
        const fee=l==='w'?7:'fh'.includes(l)?4:l==='?'?3:2
        const next=t+fee
        if(cost[k]<=next)continue
        prev[k]=i;cost[k]=next
        ;(queue[next]??=[]).push(k)
      }
    }
  }
  if(cost[dest]===1e8)return []
  const line=[]
  for(let i=dest;i!==-1;i=prev[i])line.push({x:i%w,y:Math.floor(i/w)})
  return line.reverse()
}
export function laneDesign(history,order){
  const basic=zones(history),s=history.at(-1)
  if(!basic)return null
  const {plans,context,baseline}=basic
  const last=history.at(-2)
  const us=s.units.filter(t=>!t.side),ours=us.find(u=>u.type==='leader')??s.homes.find(u=>!u.side)
  // FFA rotates side labels while the public spawn list retains physical
  // order. Index units by the relative label, never the array position.
  const groups=Array.from({length:s.players},(_,i)=>s.units.filter(t=>t.side===i))
  const ownOrder=order.slice(1).filter(Boolean).length
  const speed=(u,v)=>{
    const old=last?.units.find(t=>t.id===u.id)
    return old?gap(old,v)-gap(u,v):0
  }
  const extra=[],options=[]
  const open=!s.limited&&s.leaders
  for(let side=1;side<s.players;side++){
    const foes=groups[side],home=s.homes.find(t=>t.side===side)
    const chief=foes.find(t=>t.type==='leader')??home
    const line=corridor(s,ours,chief)
    const early=+order[side]
    const selected=plans.filter(t=>t.side===side)
    const group=selected[0].x.slice(0,-24)
    const dist=gap(ours,chief)
    const force=(group,a,b)=>{
      const d=gap(a,b)
      const list=group.filter(u=>u.type!=='leader')
      return [Math.max(0,...list.map(u=>speed(u,b))),Math.max(0,...list.map(u=>d-gap(u,b))),
        Math.min(10,...list.map(u=>(gap(u,b)-u.reach)/u.mp)),list.filter(u=>u.fly).length,
        list.filter(u=>u.mp+u.reach>=10).length,
        list.filter(u=>gap(u,b)<d-4).length,list.filter(u=>gap(u,a)<=4).length]
    }
    const march=force(us,ours,chief),response=force(foes,chief,ours)
    const flags=[dist,early,ownOrder,+open,early*open,line.length,
      line.filter(p=>s.tiles[p.y][p.x]==='?').length,
      line.filter(p=>'bfh'.includes(s.tiles[p.y][p.x])).length,...march,...response]
    if(side===baseline.side)extra.push(...flags)
    // Keep original hypotheses, and include several fronts on a route
    // which may bend around cliffs and rivers. Avoid duplicate pairs.
    const candidates=selected.map(({x,...p})=>p)
    if(line.length>=4)for(const f of [0,.18,.34,.5,.66,.82,1]){
      const a=Math.round((line.length-3)*f)
      candidates.push({own:line[a],foe:line[a+2],side,kind:'lane'})
    }
    const seen=new Set()
    for(const p of candidates){
      const {own,foe}=p
      const key=[own.x,own.y,foe.x,foe.y].join(',')
      if(seen.has(key))continue
      seen.add(key)
      const left=gap(ours,own),right=gap(chief,foe),mid=Math.abs(left-right)
      const local=(units,q)=>{
        const tile=s.tiles[q.y][q.x]
        return [Math.min(64,...units.map(t=>gap(q,t))),Math.min(10,...units.map(t=>gap(q,t)/t.mp)),
          units.filter(t=>gap(q,t)<=3).length,units.filter(t=>gap(q,t)<=t.mp+t.reach).length,
          +(tile==='?'),+('fhbck'.includes(tile))]
      }
      const geometry=[left,right,mid,left/Math.max(1,left+right),gap(own,foe),+(p.kind==='lane'),
        early?right:left,early?left:right,open?(early?right:left):mid,
        gap(own,baseline.own),gap(foe,baseline.foe),+(side===baseline.side),...local(us,own),...local(foes,foe)]
      options.push({...p,x:[...group,...flags,...geometry]})
    }
  }
  return {baseline,context:[...context,...extra],plans:options}
}
export function lanePredict(model,design){
  const {baseline,context,plans}=design
  const [chance]=value(model.clock,context),[time,init]=value(model.when,context)
  const step=Math.max(1,Math.min(5,Math.round(time)))
  const candidates=plans.map(({x,...p})=>{
    const [score,utility]=value(model.locations,x)
    return {...p,score,utility,step,init}
  })
  candidates.sort((a,b)=>b.score+.35*b.utility-a.score-.35*a.utility)
  const zones=[]
  for(const p of candidates){
    if(zones.some(q=>p.side===q.side&&Math.max(gap(p.own,q.own),gap(p.foe,q.foe))<5))continue
    zones.push(p)
    if(zones.length===3)break
  }
  return {chance,baseline,zones}
}
export function orderOf(seat,players){
  // Relative initiative is visible in the turn order. No seat, identity,
  // coordinate or map ID is embedded in any learned model parameter.
  return Array.from({length:players},(_,side)=>side>0&&seat+side<players)
}
