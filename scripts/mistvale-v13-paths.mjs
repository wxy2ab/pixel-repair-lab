// Node-only movement accelerator. The game and its original routes() remain
// authoritative on dynamic or layered terrain. We only reuse *terrain* data,
// never troops, fog, current ownership, command queues or private observations.
const cached=new WeakMap()

function layout(M,map){
  const {w,h}=map,n=w*h
  const cells=Array.from({length:n},(_,i)=>{
    const x=i%w,y=Math.floor(i/w)
    // Economy keys always contain a layer, surface village keys never do.
    return {x,y,z:0,key:x+','+y,fort:'0:'+x+','+y,village:map.tiles[y][x]==='v',
      neighbors:M.neighbors(x,y).filter(p=>p.x>=0&&p.x<w&&p.y>=0&&p.y<h).map(p=>p.y*w+p.x)}
  })
  const scratch={cells,profiles:new WeakMap(),costs:new Uint16Array(n),prev:new Int32Array(n),
    wild:new Uint8Array(n),found:new Int32Array(n),buckets:[]}
  cached.set(map,scratch)
  return scratch
}

// The engine uses the same movement table for each rank.mobility object.
// Ask terrainInfo for costs and transit restrictions instead of duplicating
// rules for archers, aquatic troops, fords, fliers or rocky ground.
function profile(M,s,u,rank,{cells,profiles}){
  const cost=new Uint8Array(cells.length),pass=new Uint8Array(cells.length)
  for(let i=0;i<cells.length;i++){
    const p=cells[i],info=M.terrainInfo(s,p.x,p.y,u,0,rank)
    if(!Number.isFinite(info.cost))continue
    if(!Number.isInteger(info.cost)||info.cost<1||info.cost>255)return null
    cost[i]=info.cost
    pass[i]=!!info.transit
  }
  const grid={cost,pass}
  profiles.set(rank.mobility,grid)
  return grid
}

export function surfaceMoves(M,s,u,avoidLoss,omitPath){
  if((!s.config&&s.chapter!==999)||s.domains||s.shifts||s.campaign||u.guard||u.transport||u.z||
      !Number.isInteger(u.mp)||u.mp<=0||u.mp>255||
      !u.side&&(s.hired?.includes('nemi')||s.hired?.includes('sira')))return
  const map=M.mapOf(s)
  if(map.layers?.length!==1||map.layers[0].tiles!==map.tiles||map.portals?.length)return
  const rank=M.stats(u)
  if(!rank.mobility)return
  const space=cached.get(map)??layout(M,map)
  const grid=space.profiles.get(rank.mobility)??profile(M,s,u,rank,space)
  if(!grid)return
  const {cost,pass}=grid,{cells,buckets,costs,prev,wild,found}=space
  const w=map.w,start=u.y*w+u.x,limit=u.mp
  costs.fill(65535)
  wild.fill(0)
  for(const p of s.units)costs[p.y*w+p.x]=0
  for(const p of M.wildUnits?.(s)??[])wild[p.y*w+p.x]=1
  for(let t=0;t<=limit;t++)(buckets[t]??=[]).length=0
  buckets[0].push(start)
  const forts=s.eco?.forts
  let n=0
  // Edge weights depend only on the entered hex. A first discovery
  // therefore already has its cheapest incoming edge. Keep bucket order,
  // neighbor order and *discovery* order for exact AI tie-breaking.
  for(let t=0;t<limit;t++){
    for(const i of buckets[t]){
      const cell=cells[i]
      if(t){
        if(cell.village&&s.villages[cell.key]!==u.side)continue
        const fort=forts?.[cell.fort]
        if(fort&&fort.side!==u.side)continue
      }
      for(const j of cell.neighbors){
        const step=cost[j]
        if(costs[j]!==65535||!step||t+step>limit)continue
        costs[j]=t+step
        prev[j]=i
        buckets[t+step].push(j)
        if(!pass[j]&&!wild[j])found[n++]=j
      }
    }
  }
  const result=[]
  for(let k=0;k<n;k++){
    const i=found[k],p=cells[i]
    if(avoidLoss&&forts?.[p.fort]&&M.defensePreview(s,u,p)?.failed)continue
    const path=[]
    if(!omitPath){
      for(let j=i;j!==start;j=prev[j]){
        const q=cells[j]
        path.push({x:q.x,y:q.y,z:0})
      }
      path.reverse()
    }
    result.push({x:p.x,y:p.y,z:0,cost:costs[i],path})
  }
  return result
}
