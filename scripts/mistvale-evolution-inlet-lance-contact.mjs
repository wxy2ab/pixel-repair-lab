// Maximum-weight assignment of distinct legal firing hexes. One dummy
// column per soldier permits a unit to hold. We choose only the first order
// then re-price everything against the actual visible board.
export function assign(rows){
  if(!rows.length)return []
  const keys=[...new Set(rows.flatMap(r=>r.map(t=>t.key)))]
  const n=rows.length,m=keys.length+n
  const offers=rows.map(r=>{
    const map=new Map()
    for(const a of r){
      if(!Number.isFinite(a.value))throw Error('Invalid offer')
      if(a.value>(map.get(a.key)?.value??0))map.set(a.key,a)
    }
    return keys.map(k=>map.get(k))
  })
  // Rectangular Hungarian algorithm on negative net values.
  const u=new Float64Array(n+1),v=new Float64Array(m+1)
  const match=new Int32Array(m+1),prior=new Int32Array(m+1)
  for(let i=1;i<=n;i++){
    match[0]=i
    const used=new Uint8Array(m+1),min=new Float64Array(m+1).fill(Infinity)
    let b=0
    do{
      used[b]=1
      const a=match[b]
      let gap=Infinity,next=0
      for(let j=1;j<=m;j++){
        if(used[j])continue
        const cost=-(offers[a-1][j-1]?.value??0)-u[a]-v[j]
        if(cost<min[j]){min[j]=cost;prior[j]=b}
        if(min[j]<gap){gap=min[j];next=j}
      }
      for(let j=0;j<=m;j++){
        if(used[j]){u[match[j]]+=gap;v[j]-=gap}
        else min[j]-=gap
      }
      b=next
    }while(match[b])
    do{
      const j=prior[b]
      match[b]=match[j];b=j
    }while(b)
  }
  const out=[]
  for(let j=1;j<=keys.length;j++){
    const q=match[j]&&offers[match[j]-1][j-1]
    if(q)out.push(q)
  }
  return out.sort((a,b)=>b.value-a.value)
}
const suitable=u=>!u.guard&&!u.acted&&!u.transport&&!u.z&&u.type!=='leader'&&u.hp>0
export function windowOf(P,v,c,lord){
  const {s}=c,rows=[]
  for(const u of c.line){
    if(!suitable(u))continue
    const r=c.range.get(u)
    if(P.distance(u,lord)>u.mp+r.reach)continue
    const choices=[]
    for(const p of [u,...(u.mp?P.moves(v,u.id,true):[])]){
      if(p.z||P.distance(p,lord)>r.reach||!P.inReach(s,p,lord,r.reach))continue
      if(p!==u&&(P.wildAt(s,p)||P.defensePreview(s,u,p)?.failed))continue
      const copy=p===u?u:{...u,x:p.x,y:p.y}
      for(const [attack,weapon] of r.attacks.entries()){
        if(weapon.reach<P.distance(copy,lord))continue
        if(p===u&&!P.preview(s,u.id,lord.id,attack))continue
        const odds=P.exchangeOdds(copy,lord,P.forecast(s,copy,lord,weapon))
        const {kill,dealt,loss,taken}=odds
        const defense=P.terrainInfo(s,p.x,p.y,u,0,r).defense
        const value=dealt+kill*lord.hp*.65-.13*taken-5*loss+.016*defense+(p===u?.45:0)
        if(value>0)choices.push({key:p.x+','+p.y,u,p,attack,dealt,loss,taken,kill,value})
      }
    }
    if(choices.length)rows.push(choices)
  }
  const hits=assign(rows),sum=k=>hits.reduce((x,y)=>x+y[k],0)
  return {hits,head:hits[0],dealt:sum('dealt'),taken:sum('taken'),risk:sum('loss'),hp:lord.hp}
}
export function ready(plan,margin=1.15){
  if(!plan?.head)return false
  return plan.head.kill>=.8||plan.dealt>=plan.hp*margin+plan.risk*2.5
}
