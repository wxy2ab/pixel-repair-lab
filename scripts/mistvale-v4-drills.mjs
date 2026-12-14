// One worker leases one scratch chapter until the next call. Build the whole
// map before newGame so villages, income, caches and guardians agree on sites.
import {M} from './mistvale-v4-runtime.mjs'

export function drill(index){
  if(!Number.isInteger(index)||index<0||index>=100000)throw RangeError('Invalid training index')
  const seed=561000000+index,m=M.frontMap(seed)
  const {race,enemyRace}=m.frontMeta,{w,h,tiles}=m,mid=w>>1
  const variant=['field','fort','escort','crossing','supply','relay','fort','field'][index%8]
  const recruit=!['field','relay'].includes(variant)
  const cave=variant==='crossing'||variant==='relay'
  const courier=variant==='escort'||variant==='relay'
  const pos=(x,y,z=0)=>({x,y,z})
  const set=(p,t)=>{
    const rows=m.layers[p.z].tiles,row=rows[p.y]
    rows[p.y]=row.slice(0,p.x)+t+row.slice(p.x+1)
  }
  // A regular chapter cannot carry the book-only lord flags from frontMap.
  // Use its faction rosters, and let newGame assign legal ranks and HP.
  m.spawns=m.spawns.map(({type,side,branch,x,y,z})=>({type,side,branch,x,y,z}))
  m.realms=[0]
  if(recruit){
    m.gold=[20+index%13,12+index%9]
    m.recruits=M.rosterFor(race)
    m.enemies=M.rosterFor(enemyRace)
    m.fieldCap=9+index%4
    m.enemyLimit=7+index%3
    for(const home of m.spawns.filter(u=>u.type==='leader')){
      const cells=M.neighbors(home.x,home.y).filter(p=>!m.spawns.some(u=>!M.distance(u,p))&&
        !'vk'.includes(tiles[p.y][p.x]))
      for(const p of cells.slice(0,3))set(p,'c')
    }
  }
  if(cave){
    const lower=Array.from({length:5},(_,y)=>Array.from({length:w},(_,x)=>
      y===2?'r':y===0||y===4?'m':(x+index+y)%4?'h':'.').join(''))
    m.layers.push({z:1,w,h:5,tiles:lower})
    m.realms.push(1)
    for(const x of [3,w-4]){
      const a=pos(x,x===3?h-3:2),b=pos(x,2,1)
      if(m.spawns.some(u=>!M.distance(u,a)))a.y--
      set(a,'r')
      m.portals.push({a,b,kind:'cave'})
    }
    if(!courier){
      m.mission='beacons'
      m.beacons=[pos(mid-1,h-3),pos(mid,2,1),pos(mid+1,2)]
      for(const p of m.beacons)set(p,'v')
    }
  }
  if(courier){
    delete m.beacons
    m.mission='courier'
    m.landmarks=[pos(3,2),cave?pos(mid,2,1):pos(mid,h-3),pos(w-3,2)]
    for(const p of m.landmarks)set(p,'r')
  }
  if(cave||courier)m.limit=10+Number(cave)*3+index%3
  const reserved=new Set([...m.spawns,...m.waves.flatMap(w=>w.spawns),...(m.landmarks??[]),
    ...m.portals.map(p=>p.a)].map(M.villageKey))
  const spots=[]
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const p=pos(x,y)
    if('.rhf'.includes(tiles[y][x])&&!reserved.has(M.villageKey(p)))spots.push(p)
  }
  function cache(x,y,item){
    const goal=pos(x,y)
    spots.sort((a,b)=>M.distance(a,goal)-M.distance(b,goal))
    return {...spots.shift(),item}
  }
  const item=['cloak','prism','boots','bell','potion','medal'][Math.floor(index/8)%6]
  m.treasure=cache(w-4,h-2,'crown')
  m.loot=[cache(3,h-3,item),cache(mid+1,2,'purse'),cache(3,1,'fragment'),
    cache(mid,h-3,'fragment'),cache(w-4,2,'fragment')]
  const meta={...m.frontMeta,seed,variant,recruit,layers:m.layers.length,item,task:m.mission}
  m.frontMeta=meta
  if(index>=6000){
    meta.fog=Math.floor(index/8)%3?'partial':'all'
    M.setupFog(m,meta.fog)
  }
  M.chapters[12]=m
  const s=M.newGame(12,seed,[],variant==='supply'?{[item]:1,potion:1}:undefined)
  return {s,meta}
}
