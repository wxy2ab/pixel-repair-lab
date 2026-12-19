// Re-evaluate the exposed area on each activation. On the way there,
 // scout the edge of fog or have a frontliner screen an existing back row.
import {inspect} from './mistvale-evolution-inlet-tide-board.mjs'
import {zones} from './mistvale-evolution-inlet-tide-zone.mjs'
import {distance} from './mistvale-evolution-inlet-tide-field.mjs'
import {early} from './mistvale-evolution-inlet-tide-strike-early-policy.mjs'
import {drive} from './mistvale-evolution-inlet-hex-rescue-reserve.mjs'
import {situation} from './mistvale-evolution-toll-position.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {visible} from './mistvale-evolution-harbor-clear.mjs'

export const tactics=['scout','guard','left','right','escort','raid']
const wall=(M,u)=>['line','armor'].includes(M.formation(u))
const coord=p=>[p.x,p.y+(p.x&1)*.5]
const count=(a,f)=>a.reduce((n,t)=>n+Number(f(t)),0)
export function footprint(board,zone,p){
  const {w,h,ground}=board
  let mass=0,fog=0,bridge=0
  for(let y=Math.max(0,p.y-3);y<Math.min(h,p.y+4);y++)
    for(let x=Math.max(0,p.x-3);x<Math.min(w,p.x+4);x++){
      const d=distance(coord(p),coord({x,y}))
      if(d>3)continue
      const j=y*w+x
      mass+=zone.cells[j]/(1+.25*d)
      fog+=+(ground[j]==='?')
      bridge+=+(ground[j]==='b')
    }
  return {mass,fog,bridge}
}
export function deploy(M,v,b,board,z,mode,moved){
  const {s,lord,friends,foes}=b,d=M.distance
  const g=z.sides[0]
  const idx=board.groups[1].home
  const target=foes.find(t=>t.u.type==='leader')?.u??{x:idx%board.w,y:Math.floor(idx/board.w),z:0}
  const defensive=mode==='guard'||mode==='escort'
  const flank=mode==='left'?-1:mode==='right'?1:0
  const candidates=friends.filter(u=>!u.acted&&u.mp>0&&!moved.has(u.id)).map(u=>{
    const r=M.stats(u),front=wall(M,u)
    const priority=defensive?front*8+(r.heal??0)*.3+Math.min(4,r.reach):r.mp+ +(r.mobility.fly)*2
    return {u,r,front,priority}
  }).sort((a,b)=>b.priority-a.priority||a.u.id-b.u.id)
  const dx=target.x-lord.x,dy=target.y-lord.y,n=Math.max(1,d(lord,target))
  const mem=new Map()
  for(const {u,r,front} of candidates){
    moved.add(u.id)
    const start=d(u,target),at=d(u,lord)
    if(foes.some(t=>d(t.u,u)<=r.reach+1))continue
    const scout=!defensive&&!front&&!r.heal
    let best
    function value(p){
      const key=p.y*board.w+p.x
      if(!mem.has(key))mem.set(key,footprint(board,g,p))
      const {fog,mass,bridge}=mem.get(key),tile=board.ground[key]
      const escorts=friends.filter(t=>t!==u&&d(t,p)<=2)
      const rear=front&&escorts.some(t=>M.stats(t).reach>=2&&d(t,target)>d(p,target))
      const healer=front&&escorts.some(t=>M.stats(t).heal>0)
      const protectedBack=!front&&escorts.some(t=>wall(M,t)&&d(t,target)<d(p,target))
      const good='fhck'.includes(tile)
      const danger=count(foes,t=>d(p,t.u)<=t.r.reach+t.r.mp)
      const lateral=((p.x-lord.x)*dy-(p.y-lord.y)*dx)/n
      const gap=distance(coord(p),g.at)
      const room=defensive?Math.max(0,d(p,lord)-(mode==='guard'?3:7)):0
      const coverage=(g.inbound+.14)*mass*(front?24:15)-gap*(defensive?.95:.38)
      const destination=(start-d(p,target))*(mode==='raid'?3.5:defensive?.85:1.9)
      return destination+coverage-2.2*room+.95*good+.06*bridge+(scout?.18:.035)*fog-
        (front?1.2:scout?1.7:3.1)*Math.min(danger,4)+1.8*rear+1.2*healer+1.65*protectedBack+
        .35*Math.min(3,escorts.length)-(flank?.75:.14)*Math.abs(lateral-5*flank)
    }
    const hold=value(u)
    for(const p of M.moves(v,u.id,false)){
      if(p.z||!p.path?.length||p.cost>u.mp)continue
      const k=p.y*board.w+p.x
      if(board.ground[k]!=='?'&&(M.wildAt?.(s,p)||M.defensePreview?.(s,u,p)))continue
      if(d(p,target)>start+1||defensive&&d(p,lord)>Math.max(at,8))continue
      const gain=value(p)-hold-.06*p.cost
      if(gain>.6&&(!best||gain>best.gain))best={gain,p}
    }
    if(best)return {step:'deploy',action:M.v11Orders.move(u,best.p),gain:best.gain,
      role:front?'front':scout?'scout':'support',area:g.index,mass:g.mass,inbound:g.inbound}
  }
}
export function driver(model,q,mode){
  if(!tactics.includes(mode))throw Error('Unknown staging policy')
  return (M,ctx,base,record)=>{
    const P=masked(visible(M))
    const post=drive(q)(M,ctx,base,record)
    let memory
    return view=>{
      if(view.round>q.at+3)return post(view)
      const board=inspect(M,view)
      if(!board||board.groups.length!==2)return post(view)
      const z=zones(model,board,memory)
      memory=z.memory
      const moved=new Set()
      const until=mode==='guard'?q.at-1:q.start-1
      const count=mode==='scout'?1:mode==='raid'?3:2
      let staged=0,turn
      return {next(v=view){
        if(!turn){
          if(v.round>=q.start){
            const e=early(M,v,'approach')
            if(e){ctx.notify({stage:'tide',round:v.round,step:'rally',...e});return e.action}
          }
          if(v.round<=until&&staged<count){
            const b=situation(P,v)
            const e=b&&deploy(P,v,b,board,z,mode,moved)
            if(e){
              ctx.notify({stage:'tide',round:v.round,...e})
              staged++;return e.action
            }
          }
          turn=post(v)
        }
        return turn.next(v)
      }}
    }
  }
}
