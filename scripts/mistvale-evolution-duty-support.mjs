// Re-read the board after the two primary moves. Do not count an
// attempted decoy as a guaranteed enemy response, or a second adjacent
// healer as extra regeneration. The original turn has already run.
import {landings} from './mistvale-evolution-contact-field.mjs'
import {matrix} from './mistvale-evolution-role-matrix.mjs'

export function followLine(M,live,plan,roles,kind){
  const s=M.v4Visible(live),map=M.mapOf(s),d=M.distance
  const units=s.units.filter(u=>u.hp>0&&!u.guard&&!(u.z??0))
  const friends=units.filter(t=>!t.side),enemies=units.filter(t=>t.side)
  const byId=id=>friends.find(t=>t.id===id)
  const wall=byId(plan.guard),rear=byId(plan.gun)
  if(!wall||!rear||d(wall,rear)!==1)return null
  const foe=plan.goals[0]?.foe??enemies.find(t=>t.id===plan.target)
  if(!foe)return null
  const tiles=(map.layers?.[0]??map).tiles
  const cover=(u,p)=>M.groundPower(u,tiles[p.y][p.x])
  const threats=enemies.map(u=>({u,r:M.stats(u)}))
  const exposed=p=>threats.filter(({u,r})=>d(u,p)<=r.reach+r.mp)
  const safe=p=>!threats.some(({u,r})=>d(u,p)<=r.reach)
  const line=d(wall,foe)
  let best
  for(const job of roles){
    if(job.role!==kind)continue
    const u=byId(job.id)
    if(!u||u===wall||u===rear||u.acted||!u.mp||u.transport)continue
    if(kind==='medic'){
      if(!job.heal||d(u,wall)===1)continue
      if(friends.some(f=>f!==u&&f!==wall&&d(f,wall)===1&&M.stats(f).heal>=job.heal))continue
      if(friends.some(f=>f!==u&&d(f,u)===1&&f.hp<M.stats(f).hp))continue
    }else if(kind==='harrier'){
      if(job.hpRatio<.8||job.mobility<7||!threats.length||line<3)continue
    }else continue
    for(const p of landings(M,s,u.id,{root:true})){
      if(p.hold||p.special||p.z||tiles[p.y][p.x]==='w'||!safe(p))continue
      const reach=exposed(p)
      let value,pressure=null
      if(kind==='medic'){
        if(d(p,wall)!==1||d(p,foe)<=line||reach.length>exposed(u).length+1)continue
        const shield=M.canScreen(foe,{...u,x:p.x,y:p.y},wall)
        value=job.heal+1.4*shield+.5*(d(p,rear)===1)-1.5*reach.length
      }else{
        // One lateral unit offers a diversion away from our rear. It
        // needs a friendly follow-up and a short route back on a later
        // turn. Do not assume a pursuer or spend tomorrow's movement now.
        const flank=d(p,wall),toRear=d(p,rear)
        if(flank<2||flank>3||toRear<3||toRear>M.stats(rear).reach+2||
          d(p,foe)>line+1||d(p,foe)<line-2||reach.length!==1)continue
        const [{u:v,r}]=reach
        if(d(v,u)<=d(v,p)||d(v,p)>=d(v,rear)||d(v,p)<=r.reach+1||
          d(v,rear)>r.mp+r.reach+2)continue
        if(!M.neighbors(p.x,p.y,0).some(q=>q.x>=0&&q.y>=0&&q.x<tiles[0].length&&q.y<tiles.length&&
            d(q,wall)<flank&&(!s.fog||M.explored(s,q))&&'.rfhb'.includes(tiles[q.y][q.x])&&
            !units.some(t=>!d(t,q))))continue
        pressure=v.id
        value=1.3+Math.min(3,d(v,rear)-d(v,p))-.45*flank
      }
      value+=.04*(cover(u,p)-cover(u,u))-.05*p.cost
      if(value>.5&&(!best||value>best.value))best={kind,value,pressure,
        action:{kind:'move',id:u.id,x:p.x,y:p.y,z:0}}
    }
  }
  return best
}

// One legal attack per member. Allocate the front's exchanges and
// the rear's high-value target separately, using updated HP after each.
export function lineStrike(M,live,plan,roles,id){
  const s=M.v4Visible(live),actor=s.units.find(t=>t.id===id&&!t.side)
  if(!actor||actor.hp<=0||actor.acted||actor.guard)return null
  const job=roles.find(t=>t.id===id)
  if(!job||job.role==='recover')return null
  const board=matrix(M,s),enemies=new Map(board.foes.map(t=>[t.id,t]))
  const front=s.units.find(t=>t.id===plan.guard&&!t.side&&t.hp>0)
  const rear=s.units.find(t=>t.id===plan.gun&&!t.side&&t.hp>0)
  if(!front||!rear||M.distance(front,rear)!==1)return null
  const atRisk=new Map()
  for(const p of board.pairs)if(p.reverse.potential&&p.b>0&&(p.a===plan.gun||p.a===plan.guard))
    atRisk.set(p.b,Math.max(atRisk.get(p.b)??0,p.reverse.dealt))
  let best
  for(const p of board.pairs){
    const f=p.forward,target=enemies.get(p.b)
    if(p.a!==id||p.b<=0||!target||!f.legal||f.action.kind!=='attack'||f.loss>.19)continue
    if(id===plan.gun&&!M.canScreen(target,rear,front))continue
    const ready=M.preview(s,id,p.b,f.action.attack)
    if(!ready)continue
    const key=Number(job.target===p.b)+Number(plan.target===p.b)
    const gain=f.net+12*f.kill-24*f.loss
    if(gain<=0)continue
    const value=gain+key*2+.48*(atRisk.get(p.b)??0)+
      (id===plan.guard&&plan.x.promotionLeft>0&&plan.x.promotionLeft<=4?2:0)
    if(!best||value>best.value)best={action:f.action,value,kill:f.kill,loss:f.loss,
      expected:f.net,priority:key,pressure:atRisk.get(p.b)??0}
  }
  return best
}
