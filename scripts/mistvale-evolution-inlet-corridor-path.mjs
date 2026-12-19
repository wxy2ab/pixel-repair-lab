// Static public-board approach to the current lord. A mover may stop
// before a ford, but cannot rest mid-crossing or combine two half turns.
import {assign} from './mistvale-evolution-detach-lanes.mjs'

const front=(M,u)=>['line','armor'].includes(M.formation(u))
const ground=u=>!u.z&&!u.guard&&!u.transport&&u.hp>0
const empty=()=>({visible:0,attackers:0,slots:0,focus:0,threat1:0,threat2:0,threat3:0,
  damage1:0,damage2:0,damage3:0,guards:0,cover:0,screen:0,unknown:0})

// Keep a local cache only for one public position. No map identity or seed.
function field(M,s,lord){
  const map=M.mapOf(s),layer=map.layers?.[0]??map,{w,h,tiles}=layer,d=M.distance
  const key=p=>p.y*w+p.x
  const inside=p=>!p.z&&p.x>=0&&p.x<w&&p.y>=0&&p.y<h
  const seen=new Uint8Array(w*h),cells=new Array(w*h)
  function known(p){
    if(!inside(p))return false
    if(!s.fog)return true
    const i=key(p)
    if(!seen[i])seen[i]=M.explored(s,p)?1:2
    return seen[i]===1
  }
  const occupied=new Set(s.units.filter(u=>u.hp>0&&known(u)).map(key))
  function cell(p){
    if(!known(p))return
    const i=key(p)
    if(cells[i]!==undefined)return cells[i]
    const code=tiles[p.y][p.x]
    // Water depth uses all six banks in terrainInfo. Do not even call
    // terrainInfo for uncertain water or read an unexplored tile.
    if(code==='m'||s.fog&&code==='w'&&M.neighbors(p.x,p.y).some(q=>inside(q)&&!known(q)))
      return cells[i]=null
    const t={x:p.x,y:p.y,z:0}
    return cells[i]={i,t,code,gap:d(lord,t),occupied:occupied.has(i),den:!!M.wildAt?.(s,t)}
  }
  function links(at){
    return at.edges??=M.neighbors(at.t.x,at.t.y).map(cell).filter(t=>t&&!t.occupied)
  }
  // Only the public cells on potential firing rays are needed. Missing
  // rows and cells are opaque to the engine's two-sided hex sight test.
  const rows=s.fog?[]:tiles
  let radius=0
  function sight(at){
    if(at.gap===1)return true
    if(at.clear!==undefined)return at.clear
    if(s.fog&&at.gap>radius){
      radius=at.gap
      for(let y=Math.max(0,lord.y-radius);y<=Math.min(h-1,lord.y+radius);y++){
        const row=rows[y]??=[]
        for(let x=Math.max(0,lord.x-radius);x<=Math.min(w-1,lord.x+radius);x++)
          row[x]=known({x,y,z:0})?tiles[y][x]:'m'
      }
    }
    return at.clear=M.sight(s,at.t,lord,rows)
  }
  return {cell,known,inside,links,sight,size:w*h}
}

// Bounded Dijkstra. On land the earliest arrival dominates subsequent
// ones. On transit-only terrain, keep an independent arrival per turn.
function visit(M,s,f,u,rank,mp,turns,reach,emit){
  const from=f.cell(u),limit=mp*turns
  if(!from||from.gap>limit+reach)return
  const queues=Array.from({length:limit+1},()=>[])
  const best=new Int32Array(f.size*turns).fill(-1)
  const cost=new Map()
  function offer(cell,time,transit){
    if(time>limit||time+cell.gap>limit+reach)return
    if(transit&&(!mp||time%mp===0))return
    const id=cell.i+(transit?Math.floor(time/mp)*f.size:0)
    if(best[id]!==-1&&best[id]<=time)return
    best[id]=time
    queues[time].push({cell,id,transit})
  }
  offer(from,0,false)
  for(let time=0;time<=limit;time++)for(const {cell,id,transit} of queues[time]){
    if(best[id]!==time)continue
    if(!transit&&cell.gap<=reach)emit(cell,time?Math.ceil(time/mp):1,time)
    if(time===limit)continue
    const spent=time%mp,boundary=time-spent+mp
    for(const next of f.links(cell)){
      if(time+1+next.gap>limit+reach)continue
      let rule=cost.get(next.i)
      if(rule===undefined){
        const p=next.t,info=M.terrainInfo(s,p.x,p.y,u,0,rank)
        if(!Number.isInteger(info.cost)||info.cost<1||info.cost>mp)rule=null
        else{
          const fort=M.defensePreview?.(s,u,p)
          const stop=!!fort||next.code==='v'&&s.villages?.[M.villageKey(p)]!==u.side
          const crossing=!!info.transit||next.den
          rule=fort?.failed||stop&&crossing?null:{step:info.cost,stop,crossing}
        }
        cost.set(next.i,rule)
      }
      if(!rule)continue
      const {step,stop,crossing}=rule
      if(time+step<=boundary)offer(next,stop?boundary:time+step,crossing)
      // Deliberately wait on the last dry tile when the entire crossing
      // cannot fit, even if this first water step alone would have fit.
      if(!transit&&spent&&boundary<limit&&(crossing||time+step>boundary))
        offer(next,stop?boundary+mp:boundary+step,crossing)
    }
  }
}

export function pressure(M,v){
  const out=empty(),view=M.v4Visible?M.v4Visible(v):v
  const units=view.units.filter(u=>u.hp>0&&(!view.fog||!u.side||M.explored(view,u)))
  const lord=units.find(u=>!u.side&&u.type==='leader'&&ground(u))
  if(!lord)return out
  const s=Object.create(view,{units:{value:units,enumerable:true}})
  const board=field(M,s,lord),home=board.cell(lord)
  if(!home)return out
  const foes=units.filter(u=>u.side&&ground(u)),guards=units.filter(u=>!u.side&&ground(u)&&u!==lord&&front(M,u))
  out.visible=foes.length
  out.guards=guards.filter(u=>M.distance(lord,u)===1).length
  const available=new Set()
  for(const p of M.neighbors(lord.x,lord.y)){
    if(!board.inside(p))continue
    if(!board.known(p)){out.unknown++;continue}
    const c=board.cell(p)
    if(c&&!c.occupied&&!c.den&&M.canStand(s,p,lord))available.add(c.i)
  }
  out.cover=available.size
  const waves=[[],[],[]],rays=new Map()
  for(const u of foes){
    const rank=M.stats(u),mp=rank.mp,reach=rank.reach
    if(!Number.isSafeInteger(mp)||mp<0||M.distance(u,lord)>3*mp+reach)continue
    let first=4
    visit(M,s,board,u,rank,mp,3,reach,(c,turn)=>{
      if(!board.sight(c))return
      const at={...u,...c.t,order:undefined,acted:false}
      let value=0
      for(const w of rank.attacks){
        if(w.reach<c.gap)continue
        if(!w.magic&&c.gap>=2)rays.set(c.i,at)
        const hit=M.forecast(s,at,lord,w)
        if(hit?.attacker)value=Math.max(value,M.expected(hit.attacker))
      }
      if(!(value>0&&Number.isFinite(value)))return
      first=Math.min(first,turn)
      waves[turn-1].push({id:u.id,cell:c.i,value})
    })
    for(let t=first;t<=3;t++)out['threat'+t]++
  }
  const edges=[]
  let damage=0
  for(let t=1;t<=3;t++){
    if(waves[t-1].length){
      edges.push(...waves[t-1])
      const slots=assign(edges)
      damage=slots.reduce((s,e)=>s+e.value,0)
      if(t===1)out.slots=slots.length
    }
    out['damage'+t]=Math.round(100*damage)/100
  }
  out.attackers=out.threat1
  out.focus=out.damage1
  const screens=new Set()
  if(rays.size&&available.size)for(const u of guards){
    if(u.acted||!Number.isSafeInteger(u.mp)||u.mp<1)continue
    visit(M,s,board,u,M.stats(u),u.mp,1,1,c=>{
      if(!available.has(c.i)||screens.has(c.i))return
      const guard={...u,...c.t}
      for(const shot of rays.values())if(M.canScreen(shot,lord,guard)){
        screens.add(c.i)
        break
      }
    })
  }
  out.screen=screens.size
  return out
}
