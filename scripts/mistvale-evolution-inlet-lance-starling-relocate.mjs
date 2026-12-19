// Leave the public starting stronghold before a refill-assisted strike.
// Choose either direction along the map edge. No hidden destination,
// rolled combat, or enemy inventory is read by this controller.
import {landings} from './mistvale-evolution-contact-field.mjs'
import {publicField} from './mistvale-evolution-detach-lanes.mjs'
import {hunt} from './mistvale-evolution-inlet-scout-hunt.mjs'
export const programs=[
  {start:4,turn:1},{start:4,turn:-1},{start:6,turn:1},{start:6,turn:-1},
  ...[1,-1].flatMap(turn=>[0,1].flatMap(rank=>['bow','fast'].map(role=>({turn,start:4,rank,role}))))
].map((q,i)=>({...q,name:'perimeter'+i}))
const alive=u=>u.hp>0&&!u.guard&&!u.transport&&!u.z
export function waypoint(home,width,height,turn){
  if(![1,-1].includes(turn))throw Error('Invalid direction')
  const x=width-1,y=height-1
  const corners=[{x:0,y:0},{x,y:0},{x,y},{x:0,y}]
  const nearest=corners.map((p,k)=>({k,d:(p.x-home.x)**2+(p.y-home.y)**2})).sort((a,b)=>a.d-b.d)[0].k
  return {...corners[(nearest+4+turn)%4],z:0}
}
export function steer(M,v,q){
  if(v.round<q.start||v.round>q.start+6||v.side!==0||v.phase!=='playing'||
    v.config.sides<3||v.config.victory!=='leaders'||!v.fog)return
  const s=M.v4Visible(v),d=M.distance,chief=s.units.find(u=>!u.side&&u.type==='leader'&&alive(u))
  if(!chief||chief.acted||!chief.mp)return
  const map=M.mapOf(s),home=map.spawns.find(t=>!t.side&&t.type==='leader')
  if(!home||d(chief,home)>=15)return
  const f=publicField(M,s),w=f.tiles[0].length,h=f.tiles.length
  const goal=waypoint(home,w,h,q.turn)
  const foes=s.units.filter(u=>u.side&&alive(u)&&f.safe(u))
  const score=p=>{
    const border=Math.min(p.x,w-1-p.x,p.y,h-1-p.y)
    const evasion=M.evasion(s,{...chief,x:p.x,y:p.y})
    let danger=0
    for(const t of foes){
      const r=M.stats(t),gap=d(t,p)-r.reach
      danger+=gap<=0?120:gap<=r.mp?36:gap<=2*r.mp?6:0
    }
    return 1.8*Math.min(15,d(p,home))-1.7*d(p,goal)-1.9*border+.08*evasion-danger
  }
  let chosen,top=score(chief)+1
  for(const p of landings(M,v,chief.id,{root:true})){
    if(p.special||p.hold||p.z||p.cost<=0||p.cost>chief.mp||!f.safe(p)||!p.path.every(f.safe))continue
    const n=score(p)
    if(n>top){chosen=p;top=n}
  }
  if(chosen)return {kind:'move',id:chief.id,x:chosen.x,y:chosen.y,z:0}
}
export function relocate(q){
  return (M,ctx,base,record)=>{
    const force=q.role?hunt({lead:null,start:6,rank:q.rank,role:q.role,horn:true})(M,ctx,base,record):base
    return initial=>{
      let turn
      return {next(v=initial){
        if(!turn){
          const a=steer(M,v,q)
          if(a){
            turn={pending:true}
            ctx.notify({stage:'perimeter',arm:q.name,round:v.round,action:a})
            return a
          }
        }
        if(!turn||turn.pending)turn=force(v)
        return turn.next(v)
      }}
    }
  }
}
