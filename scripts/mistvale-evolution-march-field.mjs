// Travel times are hypotheses, never movement orders. Only the public
// snapshot is available, including '?' where a tile is still unknown.
import {gap} from './mistvale-evolution-rendezvous-zones.mjs'
import {frontDesign} from './mistvale-evolution-rendezvous-front.mjs'

export function travel(s,from){
  const {w,h,tiles}=s,n=w*h,id=p=>p.y*w+p.x,start=id(from)
  const cost=new Int32Array(n).fill(1e8),prev=new Int32Array(n).fill(-1)
  const q=[[start]]
  cost[start]=0
  for(let i=0;i<q.length;i++){
    const cells=q[i]
    if(!cells)continue
    for(const v of cells){
      if(cost[v]!==i)continue
      const x=v%w,y=(v-x)/w,dy=(x&1)?1:-1
      for(let k=0;k<6;k++){
        const a=x+(k<2?0:k<4?-1:1),b=y+(k===0?-1:k===1?1:k%2?dy:0)
        if(a<0||a>=w||b<0||b>=h)continue
        const t=tiles[b][a],u=b*w+a
        if(t==='m')continue
        const fee=t==='?'?3:from.fly?2:t==='w'?12:t==='f'?2*(from.woods??2):
          t==='h'?2*(from.hills??2):2
        const total=i+fee
        if(!Number.isSafeInteger(total)||cost[u]<=total)continue
        cost[u]=total;prev[u]=v
        ;(q[total]??=[]).push(u)
      }
    }
  }
  function path(p){
    const a=[]
    for(let k=id(p);k!==-1;k=prev[k]){
      a.push({x:k%w,y:Math.floor(k/w)})
      if(k===start)return a.reverse()
    }
    return []
  }
  return {at:p=>Math.min(100,cost[id(p)]/2),path}
}

export function marchDesign(history,seat,base=frontDesign(history,seat)){
  const s=history.at(-1),d=gap,fields=new Map()
  const field=u=>{
    if(!fields.has(u))fields.set(u,travel(s,u))
    return fields.get(u)
  }
  const old=new Map()
  for(const h of history.slice(0,-1))for(const t of h.units)
    if(!old.has(t.id))old.set(t.id,{v:t,elapsed:s.round-h.round})
  const home=s.homes.find(p=>!p.side)
  const average=a=>a.reduce((n,b)=>n+b,0)/Math.max(1,a.length)
  const speed=(u,p)=>{
    const a=old.get(u.id)
    return a&&a.elapsed?(d(a.v,p)-d(u,p))/a.elapsed:0
  }
  function army(side,target){
    const h=s.homes.find(t=>t.side===side)
    const units=s.units.filter(t=>t.side===side)
    const lord=units.find(t=>t.type==='leader')??h
    const fighters=units.filter(t=>t.type!=='leader')
    const weight=u=>d(u,target)-.8*u.reach-.33*u.mp-.6*speed(u,target)
    const front=fighters.slice().sort((a,b)=>weight(a)-weight(b)).slice(0,6)
    const a=front[0]??lord,b=front[1]??a
    const pool=front.length?front:[{...lord,reach:2,mp:5,hp:40,maxHp:40}]
    const march=pool.map(u=>({u,map:field(u),progress:speed(u,target)}))
    const moving=march.filter(t=>t.progress>0)
    const main=field(lord)
    const along=main.at(target)
    const stats=[fighters.length,front.length,moving.length,average(march.map(t=>t.progress)),
      d(a,target),d(b,target),d(a,b),d(lord,h),d(a,lord),along,along-d(lord,target),
      pool.filter(t=>t.reach>=2).length,pool.filter(t=>t.fly).length]
    const cache=new Map()
    function arrival(p){
      const key=p.y*s.w+p.x
      if(cache.has(key))return cache.get(key)
      const rows=march.map(({u,map,progress})=>{
        const raw=map.at(p),left=Math.max(0,raw-u.reach)
        const toward=speed(u,p),mp=Math.max(1,u.mp)
        const eta=left/mp
        const slow=left/Math.max(1,.5*mp+.35*toward+.15*progress)
        const detour=Math.min(40,raw+d(p,target)-d(u,target))
        return {u,raw,eta,slow,toward,detour,air:d(p,u)}
      }).sort((a,b)=>a.eta-b.eta)
      const one=rows[0],two=rows[1]??one,three=rows[2]??two
      const timing=rows.map(t=>t.slow).sort((a,b)=>a-b)
      const slow=timing[1]??timing[0]
      const tile=s.tiles[p.y][p.x],to=main.at(p),back=d(p,target)
      const x=[d(lord,p),to,to-d(lord,p),d(h,p),back,to+back-along,
        Math.min(...rows.map(t=>t.air)),one.raw,one.eta,two.eta,three.eta,two.eta-one.eta,
        timing[0],slow,one.toward,two.toward,one.raw-one.air,two.raw-two.air,
        one.detour,two.detour,Math.min(...rows.map(t=>t.detour)),one.u.reach,two.u.reach,
        rows.filter(t=>t.eta<=1).length,rows.filter(t=>t.eta<=2).length,
        rows.filter(t=>t.air<=3).length,rows.filter(t=>t.toward>0).length,
        average(rows.map(t=>t.toward)),average(rows.map(t=>Math.min(8,t.slow))),
        +(tile==='?'),+(tile==='w'),+('hfbck'.includes(tile)),+('krv'.includes(tile))]
      const info={x,to,eta:two.eta,slow,first:one.eta,detour:two.detour,three:three.eta}
      cache.set(key,info)
      return info
    }
    return {lord,a,b,arrival,stats}
  }
  const fronts=base.fronts.map(f=>{
    const {side}=f,enemy=s.homes.find(t=>t.side===side)
    const us=army(0,enemy),them=army(side,home)
    const candidates=f.plans.map(({x,...p})=>p)
    const seen=new Set(candidates.map(t=>[t.own.x,t.own.y,t.foe.x,t.foe.y].join(',')))
    // Add routes from the actual vanguard and its nearest support. Paths
    // through water/fog are estimates and never grant a legal move.
    function line(a,b,kind,fractions){
      const path=field(a).path(b)
      if(path.length<4)return
      for(const frac of fractions){
        const i=Math.round(frac*(path.length-3))
        const own=path[i],foe=path[i+2]
        const key=[own.x,own.y,foe.x,foe.y].join(',')
        if(!seen.has(key)){
          seen.add(key)
          candidates.push({side,kind,own,foe})
        }
      }
    }
    line(us.a,them.a,'advance',[.12,.32,.5,.68,.88])
    line(us.b,them.b,'support',[.25,.5,.75])
    line(us.a,them.lord,'approach',[.38,.68,.9])
    line(us.lord,them.a,'guard',[.1,.32,.62])
    const total=field(us.lord).at(them.lord)
    const plans=candidates.map(p=>{
      const a=us.arrival(p.own),b=them.arrival(p.foe)
      const x=[s.players,s.round,s.fog,s.city,s.limited,s.leaders,+(side+seat<s.players),
        ...us.stats,...them.stats,...a.x,...b.x,d(p.own,p.foe),
        a.to/(a.to+b.to||1),a.to+b.to-total,Math.abs(a.to-b.to),
        Math.abs(a.eta-b.first),Math.abs(b.eta-a.first)]
      for(const k of ['first','eta','slow','three','detour']){
        x.push(a[k]-b[k],Math.abs(a[k]-b[k]),Math.max(a[k],b[k]),Math.min(a[k],b[k]))
      }
      for(const name of ['balance','track','away','home','push','hold','flank','siege','lane',
        'advance','support','approach','guard'])x.push(+(p.kind===name))
      return {...p,x,eta:Math.max(a.eta,b.eta),lag:Math.abs(a.eta-b.eta)}
    })
    const earliest=Math.min(...plans.map(p=>p.eta)),lag=Math.min(...plans.map(p=>p.lag))
    for(const p of plans){
      p.x.push(p.eta-earliest,p.lag-lag,earliest,plans.filter(q=>q.eta<p.eta).length/plans.length,
        plans.filter(q=>q.lag<p.lag).length/plans.length)
      delete p.eta;delete p.lag
    }
    return {...f,plans}
  })
  return {...base,fronts}
}
