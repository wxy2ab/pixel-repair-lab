// Static movement-point costs, not a turn count. Only the known layer is
// searched. No travel orders, future occupation changes, refills, capture
// rewards or turn-dependent terrain changes are predicted. Confirm the
// first move with the real movement overlay and refresh after each order.
export function reverseField(M,s,u,goals,{traffic=true}={}){
  if(!u||u.hp<=0||!goals?.length)return null
  const z=u.z??0,map=M.mapOf(s),layer=map.layers?.[z]??(z===0?map:null)
  if(!layer)return null
  const {w,h,tiles}=layer,n=w*h
  function index(p){
    if(!p||(p.z??z)!==z||!Number.isInteger(p.x)||!Number.isInteger(p.y)||
        p.x<0||p.x>=w||p.y<0||p.y>=h)return -1
    return p.y*w+p.x
  }
  const cell=i=>({x:i%w,y:Math.floor(i/w),z})
  const known=p=>!s.fog||M.explored(s,p)
  if(index(u)<0||!known(u))return null
  const rank=M.stats(u),mp=rank.mp
  if(!Number.isInteger(mp)||mp<1)return null
  const fee=new Int32Array(n),transit=new Uint8Array(n),stop=new Uint8Array(n)
  if(traffic)for(const v of s.units){
    const i=index(v)
    if(i>=0&&v.id!==u.id&&known(v)&&v.hp>0)fee[i]=-1
  }
  // An occupied treasure post can be crossed but never used as a rest.
  // Probe only static post positions before reading a visible guard.
  if(s.wild?.length&&M.wildUnits){
    const board=s.fog?Object.create(s,{wild:{value:Array.from({length:s.wild.length},
      ()=>({phase:'waiting',hp:1}))}}):s
    for(const post of M.wildUnits(board)){
      if(index(post)<0||!known(post))continue
      const guard=s.wild[post.wild]
      if(guard.phase!=='waiting'&&guard.phase!=='angry')continue
      const p=guard.at??post,i=index(p)
      if(i>=0&&known(p))transit[i]=1
    }
  }
  // Read terrain lazily. Water depth depends on neighboring banks, so
  // reject ambiguous surface water without inspecting unexplored tiles.
  function price(i,p){
    if(fee[i])return fee[i]
    fee[i]=-1
    if(!known(p)||u.guard&&M.distance(u.guard,p)>3)return -1
    const tile=tiles[p.y][p.x]
    if(tile==='w'&&z!==1&&s.fog&&M.neighbors(p.x,p.y,z).some(q=>index(q)>=0&&!known(q)))return -1
    const info=M.terrainInfo(s,p.x,p.y,u,z,rank)
    if(!Number.isInteger(info.cost)||info.cost<=0||info.cost>mp)return -1
    const fort=M.defensePreview?.(s,u,p)
    if(fort?.failed)return -1
    // Arrivals here require a separate decision. Accept such a goal,
    // but never use an enemy village or fort as an ordinary shortcut.
    if(fort||tile==='v'&&s.villages?.[M.villageKey(p)]!==u.side)stop[i]=1
    if(info.transit)transit[i]=1
    return fee[i]=info.cost
  }
  const best=new Array(n),buckets=[[]],queued=new Float64Array(n).fill(Infinity)
  const run=new Float64Array(n).fill(Infinity)
  for(const goal of goals){
    const i=index(goal)
    if(i<0||!queued[i]||price(i,cell(i))<0||transit[i])continue
    queued[i]=0
    buckets[0].push({i,cost:0,goal:i,next:null,crossing:0})
  }
  if(!buckets[0].length)return null
  // Reverse Dijkstra pays for entering the current cell, not leaving the
  // predecessor. A later arrival at a transit cell may have a shorter
  // unbroken crossing. Keep its own successor chain for the far bank.
  for(let t=0;t<buckets.length;t++){
    const bucket=buckets[t]
    if(!bucket)continue
    for(const node of bucket){
      const {i,crossing}=node
      if(crossing>=run[i])continue
      run[i]=crossing
      if(!transit[i])best[i]=node
      const cost=t+fee[i]
      for(const p of M.neighbors(i%w,Math.floor(i/w),z)){
        const j=index(p)
        if(j<0||run[j]===0||price(j,p)<0||stop[j])continue
        const k=transit[j]?crossing+fee[i]:0
        if(k>=run[j]||k+fee[j]>mp||!k&&queued[j]<=cost)continue
        if(!k)queued[j]=cost
        ;(buckets[cost]??=[]).push({i:j,cost,goal:node.goal,next:node,crossing:k})
      }
    }
    buckets[t]=null
  }
  return {
    cost(p){return best[index(p)]?.cost??Infinity},
    goal(p){const node=best[index(p)];return node?cell(node.goal):null},
    route(p){
      const path=[]
      for(let node=best[index(p)]?.next;node;node=node.next)path.push(cell(node.i))
      return path
    }
  }
}
