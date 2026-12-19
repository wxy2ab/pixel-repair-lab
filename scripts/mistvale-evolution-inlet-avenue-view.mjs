// Only the surface layer. Unknown hexes can carry an uncertain approach,
// never a terrain bonus or a known firing lane. No calls to M.moves (its
// legality overlay can see obstacles that the observer has not discovered).
const far=9
const small=(a,b)=>Math.min(a,b)
const active=u=>!u.guard&&!u.z&&!u.transport&&u.hp>0
export function board(M,s){
  const m=M.mapOf(s),{w,h,tiles}=m.layers?.[0]??m
  const inside=p=>p.x>=0&&p.y>=0&&p.x<w&&p.y<h
  const id=p=>p.y*w+p.x
  const cells=Array.from({length:w*h},(_,j)=>{
    const x=j%w,y=Math.floor(j/w),p={x,y,z:0}
    const known=!s.fog||M.explored(s,p)
    const near=M.neighbors(x,y).filter(inside).map(id)
    return {j,p,near,known,code:known?tiles[y][x]:null}
  })
  for(const c of cells)c.safe=c.known&&(c.code!=='w'||c.near.every(i=>cells[i].known))
  const sight=s.fog?Array.from({length:h},(_,y)=>cells.slice(w*y,w*(y+1)).map(c=>c.code??'m').join('')):tiles
  return {cells,id,sight}
}
// Small integer buckets, with unused MP discarded at a round boundary.
// A proxy starts at the public capital and gets a two-turn head start.
// It contributes uncertainty and direction, never a fictitious army.
export function arrival(M,s,field,u,proxy=false){
  const {cells,id}=field,n=cells.length
  const r=proxy?null:M.stats(u),speed=Math.max(1,r?.mp??5),credit=proxy?Math.min(2,s.round-1):0
  const end=(5+credit)*speed
  const cost=new Float32Array(n),defense=new Float32Array(n)
  const best=new Float32Array(n).fill(Infinity),eta=new Float32Array(n).fill(far)
  const buckets=Array.from({length:end+1},()=>[])
  function read(j){
    if(cost[j])return
    const c=cells[j]
    if(!c.safe){cost[j]=2;defense[j]=30;return}
    const t=M.terrainInfo(s,c.p.x,c.p.y,proxy?null:u,0,r)
    cost[j]=t.cost
    defense[j]=t.transit?-1:t.defense
  }
  const root=id(u)
  read(root)
  buckets[0].push(root);best[root]=0
  for(let a=0;a<=end;a++)for(const j of buckets[a]){
    if(best[j]!==a)continue
    if(defense[j]>=0||j===root)eta[j]=Math.max(0,a/speed-credit)
    if(a===end)continue
    for(const k of cells[j].near){
      if(best[k]<=a+1)continue
      read(k)
      const d=cost[k]
      if(!Number.isInteger(d)||d<1||d>speed)continue
      const left=speed-a%speed
      const b=a+d+(left<d?left:0)
      if(b> end||b>=best[k])continue
      best[k]=b;buckets[b].push(k)
    }
  }
  const lord=u.type==='leader'
  return {eta,defense,u,proxy,lord,side:u.side,reach:r?.reach??1,speed,
    wall:!proxy&&['line','armor'].includes(M.formation(u)),medic:!!r?.heal,
    power:proxy?0:Math.max(0,...r.attacks.map(a=>a.strikes*a.damage))*Math.min(1,u.hp/r.hp)}
}
function ready(t,c){
  return Math.min(t.eta[c.j],...c.near.map(j=>t.eta[j]))
}
// A ranged unit may contribute from a reachable standing tile only if
// its line to this contact is clear. A healer needs an adjacent tile.
function support(M,s,field,t,c){
  let best=ready(t,c)
  if(t.reach<=1||best===0||!c.known)return best
  const seen=new Set([c.j,...c.near])
  let queue=c.near
  for(let d=2;d<=t.reach;d++){
    const next=[]
    for(const j of queue)for(const k of field.cells[j].near){
      if(seen.has(k))continue
      seen.add(k);next.push(k)
      const p=field.cells[k]
      if(t.eta[k]<best&&p.known&&M.sight(s,p.p,c.p,field.sight))best=t.eta[k]
    }
    queue=next
  }
  return best
}
function assess(M,s,field,own,foes,site){
  const {c,a,b,score}=site
  const due=Math.max(a,b)+.5
  let screen=far,heal=far,shot=far,fast=far,cover=0,ours=0,theirs=0,enemyCover=0,lord=far
  let walls=0,supports=0,hostile=0,estimated=0
  const sides=new Set()
  for(const t of own){
    const start=t.eta[c.j]
    if(t.lord)lord=start
    if(t.wall){
      screen=small(screen,start)
      if(start<=due){walls++;cover=Math.max(cover,t.defense[c.j])}
    }
    if(t.medic)heal=small(heal,ready(t,c))
    if(t.speed>=7)fast=small(fast,start)
    const fire=support(M,s,field,t,c)
    if(!t.lord&&t.reach>=2){
      shot=small(shot,fire)
      if(fire<=due)supports++
    }
    if(fire<=due)ours+=t.power
  }
  for(const t of foes){
    if(support(M,s,field,t,c)>due)continue
    sides.add(t.side)
    if(t.proxy){estimated++;continue}
    hostile++;theirs+=t.power
    if(t.eta[c.j]<=due)enemyCover=Math.max(enemyCover,t.defense[c.j])
  }
  return {x:c.p.x,y:c.p.y,score,known:+c.safe,eta:Math.max(a,b),lead:b-a,
    confirmed:+!!hostile,guessed:estimated,pressure:sides.size,hostile,walls,supports,
    cover,enemyCover,ours,theirs,screen,heal,shot,fast,lord,
    exposed:+(!walls&&supports>0),unhealed:+(walls>0&&heal>due),backed:+(walls>0&&heal<=due),
    vulnerable:+(!walls&&lord<=due),advantage:+(cover>=45&&screen<=b),
    choke:c.near.filter(j=>field.cells[j].safe&&own.every(t=>t.eta[j]===far)).length}
}
const features=['known','eta','lead','confirmed','guessed','pressure','hostile','walls','supports',
  'cover','enemyCover','ours','theirs','screen','heal','shot','fast','lord','exposed',
  'unhealed','backed','vulnerable','advantage','choke']
export function corridor(M,v){
  const s=M.v4Visible(v),field=board(M,s)
  const units=s.units.filter(u=>active(u)&&(!u.side||field.cells[field.id(u)].known))
  const own=[],foes=[]
  for(const u of units)(u.side?foes:own).push(arrival(M,s,field,u))
  const seen=new Set(foes.map(t=>t.side))
  for(const u of M.mapOf(s).spawns){
    if(u.type==='leader'&&u.side&&!u.z&&!seen.has(u.side))foes.push(arrival(M,s,field,u,true))
  }
  const sites=[]
  for(const c of field.cells){
    let a=far,b=far
    for(const t of own)a=small(a,t.eta[c.j])
    if(a>5)continue
    for(const t of foes)b=small(b,t.eta[c.j])
    if(b>5)continue
    // Estimate simultaneous arrival, keeping a narrow band of alternatives.
    const score=Math.max(a,b)+.28*Math.abs(a-b)
    sites.push({c,a,b,score})
  }
  sites.sort((a,b)=>a.score-b.score||a.c.j-b.c.j)
  const zone=sites.slice(0,12).filter(t=>t.score<=sites[0].score+.85)
    .map(t=>assess(M,s,field,own,foes,t))
  const summary={found:+!!zone.length,width:zone.length,visible:foes.filter(t=>!t.proxy).length}
  for(const k of features){
    const x=zone.reduce((sum,t)=>sum+t[k],0)/Math.max(1,zone.length)
    if(!Number.isFinite(x))throw Error('Nonfinite corridor '+k)
    summary[k]=Number(x.toFixed(5))
  }
  return {zone,summary}
}
