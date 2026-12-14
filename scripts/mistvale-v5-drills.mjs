// Generated missions only. Each worker owns a single scratch chapter, so
// finish all trials on a board before requesting another one.
import {M} from './mistvale-v4-runtime.mjs'

const variants=['encircled','watch','flanks','estuary','tunnel','siege','fords','garrison']
const pos=(x,y,z=0)=>({x,y,z})

export function challenge(index){
  if(!Number.isInteger(index)||index<0||index>=100000)throw RangeError('Invalid challenge index')
  const seed=571000000+index,m=M.frontMap(seed)
  const {race,enemyRace}=m.frontMeta,{w,h,tiles}=m,mid=w>>1,cy=h>>1
  const k=index%8,block=Math.floor(index/8),variant=variants[k]
  const water=k===3||k===6,cave=k===4,courier=k===2||cave
  const recruit=(block+k)%3!==0
  const fog=['off','partial','off','partial','all'][(block+2*k)%5]
  const item=['cloak','potion','prism','bell','boots','elixir'][(block+k)%6]
  const paint=(p,t)=>{
    const rows=m.layers[p.z].tiles,row=rows[p.y]
    rows[p.y]=row.slice(0,p.x)+t+row.slice(p.x+1)
  }
  // Keep faction troops but drop identity flags specific to other books.
  m.spawns=m.spawns.map(({type,side,branch,x,y,z})=>({type,side,branch,x,y,z}))
  m.realms=[0]
  delete m.beacons
  delete m.required
  m.mission=['hold','hold','courier','beacons','courier','commander','villages','beacons'][k]
  m.defendKeep=[0,1,2,7].includes(k)
  m.limit=[6,10,10,10,13,9,10,11][k]+(block%2)
  const top=2,bottom=h-3
  const left=pos(2,top),south=pos(mid-1,bottom),north=pos(mid+1,top)
  const goals=[left,south,north]
  if(k===1){
    // Engine checks the three public posts at the starts of rounds 4, 7, 10.
    m.front='watch'
    m.landmarks=goals
  }
  if(k===3||k===7){
    m.beacons=k===7?goals:[south,north,pos(w-2,bottom)]
    if(k===7)m.beaconTurns=2
  }
  if(k===5){
    m.winches=true
    m.landmarks=[south,north,pos(w-2,cy)]
  }
  if(k===6)m.required=4
  if(water){
    // A channel with two ground crossings gives a flier and a tide unit a
    // direct approach while keeping the infantry route open.
    for(let y=0;y<h;y++)for(const x of [mid,mid+1]){
      const p=pos(x,y)
      if(!m.spawns.some(u=>!M.distance(u,p))&&!m.waves.some(w=>w.spawns.some(u=>!M.distance(u,p)))&&tiles[y][x]!=='v')
        paint(p,y===top||y===bottom?'b':'w')
    }
    const blue=m.spawns.filter(u=>!u.side&&u.type!=='leader')
    blue[0].type=k===3?'tidelance':'reefbow'
    blue[1].type=block%2?'skybow':'gryphon'
  }
  if(cave){
    m.layers.push({z:1,w,h:5,tiles:Array.from({length:5},(_,y)=>
      y===2?'r'.repeat(w):y===0||y===4?'m'.repeat(w):'.h'.repeat(w).slice(0,w))})
    m.realms.push(1)
    for(const x of [3,w-4]){
      const a=pos(x,x===3?bottom:top)
      if(m.spawns.some(u=>!M.distance(u,a)))a.y--
      paint(a,'r')
      m.portals.push({a,b:pos(x,2,1),kind:'cave'})
    }
  }
  if(courier){
    m.landmarks=[pos(3,top),cave?pos(mid,2,1):pos(mid,bottom),pos(w-3,top)]
    for(const p of m.landmarks)paint(p,'r')
  }
  const reserved=new Set([...m.spawns,...m.waves.flatMap(w=>w.spawns),...(m.landmarks??[]),
    ...(m.beacons??[]),...m.portals.flatMap(e=>[e.a,e.b])].map(M.villageKey))
  // Reserve placements before economy and guardian initialization. New
  // sentries never start on a pickup, portal, objective or another unit.
  function free(x,y,z=0){
    const layer=m.layers[z],goal=pos(x,y,z)
    let best,dist=Infinity
    for(let j=0;j<layer.h;j++)for(let i=0;i<layer.w;i++){
      const p=pos(i,j,z),d=M.distance(goal,p)
      if(d>=dist||reserved.has(M.villageKey(p))||!'.rfh'.includes(layer.tiles[j][i]))continue
      best=p
      dist=d
    }
    if(!best)throw Error('No free placement '+index)
    reserved.add(M.villageKey(best))
    return best
  }
  const homes=m.spawns.filter(u=>u.type==='leader')
  for(const home of homes)for(const p of M.neighbors(home.x,home.y))
    if(tiles[p.y][p.x]==='c')paint(p,'.')
  if(recruit){
    m.recruits=M.rosterFor(race)
    m.enemies=M.rosterFor(enemyRace)
    m.fieldCap=m.spawns.filter(u=>!u.side).length+1+block%2
    m.enemyLimit=6+block%2
    m.gold=[19+block%9,13+block%6]
    for(const home of homes){
      const cells=M.neighbors(home.x,home.y).filter(p=>!reserved.has(M.villageKey(p))&&
        !'kv'.includes(tiles[p.y][p.x]))
      for(const p of cells.slice(0,2))paint(p,'c')
    }
  }
  const raider=(p,type)=>({...p,type,side:1,branch:0})
  if(k===0){
    m.spawns.push(raider(free(3,cy-2),'archer'),raider(free(4,cy+2),'infantry'))
  }else if(cave){
    m.spawns.push(raider(free(mid+2,2,1),'miner'))
  }else{
    // Timed reinforcements pressure the unescorted flank. Air units can
    // cross a river without taking either of the visible bridges.
    const flank=block%2?1:h-2
    m.waves.push({round:3+block%2,spawns:[raider(free(mid,flank),water?'falcon':'rider')]})
  }
  m.treasure={...free(w-3,h-2),item:'crown'}
  m.loot=[{...free(3,cy),item},{...free(mid,top),item:'purse'},
    ...[free(3,1),free(mid,bottom),free(w-4,1)].map(p=>({...p,item:'fragment'}))]
  M.setupFog(m,fog)
  const meta={...m.frontMeta,seed,task:m.mission,variant,recruit,layers:m.layers.length,item,fog,
    defend:m.defendKeep,timed:!!(m.front==='watch'||m.beaconTurns),water}
  m.frontMeta=meta
  M.chapters[12]=m
  const s=M.newGame(12,seed,[],{[item]:1})
  if(k===0){
    const lord=s.units.find(u=>!u.side&&u.type==='leader')
    lord.hp=Math.ceil(lord.hp*(block%2?.7:.85))
  }
  return {s,meta}
}
