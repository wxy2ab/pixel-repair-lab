// A two-stage escort. First engage the enemy that can reach a protected
// fighter. Then choose the guard's cell from the *actual* post-shot board.
// Bait invites a single approach to a cell covered by a friendly shooter.
import {landings} from './mistvale-evolution-contact-field.mjs'
import {publicField} from './mistvale-evolution-detach-lanes.mjs'

const front=(M,u)=>['line','armor'].includes(M.formation(u))
const leader=u=>u.type==='leader'
const action=(u,p)=>({kind:'move',id:u.id,x:p.x,y:p.y,z:0})
const better=(a,b)=>!a||a.score<b.score?b:a
const position=(u,p)=>p.hold?u:{...u,x:p.x,y:p.y,mp:u.mp-p.cost}
const view=(s,units)=>Object.create(s,{units:{value:units,enumerable:true}})

function frame(M,v){
  if(v.side!==0||v.phase!=='playing')return
  const units=v.units.filter(u=>!u.z&&(!v.fog||M.explored(v,u))&&u.hp>0&&!u.guard&&!u.transport)
  const own=units.filter(u=>!u.side),chief=own.find(leader)
  if(!chief)return
  const foes=units.filter(u=>u.side&&own.some(a=>M.distance(a,u)<=10))
  if(!foes.length)return
  const s=view(v,units),field=publicField(M,s)
  const stats=new Map(units.map(u=>[u.id,M.stats(u)])),rank=u=>stats.get(u.id)
  const long=u=>rank(u).reach>=2
  const back=u=>leader(u)||long(u)||rank(u).heal>0
  const targets=foes.filter(field.safe)
  if(!targets.length)return
  const supports=p=>own.filter(a=>a.id!==p.id&&M.distance(a,p)===1)
  const guard=(u,t)=>own.some(a=>a.id!==u.id&&M.canScreen(t,u,a))
  const known=(a,b)=>M.distance(a,b)===1||M.sight(s,a,b,field.tiles)
  const cells=u=>landings(M,s,u.id,{root:true}).filter(p=>
    !p.special&&field.safe(p)&&(p.hold||p.cost>0&&p.cost<=u.mp&&p.path.length>0))
  function cover(u){
    const support=supports(u)
    return M.evasion(s,u)*.1+M.groundPower(u,field.tiles[u.y][u.x])*.09+
      (support.some(a=>rank(a).heal)?3:0)+(support.some(a=>front(M,a))?1:0)
  }
  // For a projected landing the public engine accounts for the actual
  // buffs, gear, defence, formation, terrain, weapon and counterattack.
  // For opponents still outside range, use a discounted approach estimate.
  function risk(u,ignore){
    const bySide=new Map()
    for(const t of targets){
      if(t===ignore)continue
      const r=rank(t),d=M.distance(t,u)
      if(d>r.mp+r.reach)continue
      let peak=0
      for(const w of r.attacks){
        const steps=Math.max(0,d-w.reach)
        if(steps>r.mp)continue
        if(!steps&&known(t,u)){
          const shot=M.forecast(s,t,u,w)
          peak=Math.max(peak,M.expected(shot.attacker))
        }else{
          const screen=w.reach>1&&!w.magic&&guard(u,t)
          peak=Math.max(peak,(screen?.75:1)*w.damage*w.strikes*.65/(1+.42*Math.max(1,steps)))
        }
      }
      bySide.set(t.side,(bySide.get(t.side)??0)+peak)
    }
    // Rival factions do not jointly commit all their pieces.
    return Math.max(0,...bySide.values())
  }
  return {M,s,own,chief,targets,field,rank,back,long,known,cells,cover,risk,guard}
}

// A guard can cover multiple valuable units or block the only direct
// landing for a melee attacker. Reward only newly covered approaches,
// charging lost coverage elsewhere as well as the guard's own exposure.
function protect(f,focus,used){
  const {M,own,chief,targets,field,rank,back,cells,cover,risk}=f
  const wards=own.filter(u=>back(u)&&field.safe(u))
  const pairs=[]
  for(const u of wards)for(const t of targets){
    const d=M.distance(t,u),r=rank(t)
    if(d<2||d>r.reach+r.mp)continue
    const arrow=r.attacks.some(w=>!w.magic&&w.reach>=2)
    const value=(u===chief?17:u.id===focus?13:7)*(arrow?1:.65)/(1+.29*Math.max(0,d-r.reach))
    pairs.push({u,t,value})
  }
  if(!pairs.length)return
  let best
  for(const a of own){
    if(a.acted||!a.mp||leader(a)||used.has(a.id)||!front(M,a)||!field.safe(a)||a.hp<.35*rank(a).hp)continue
    const lines=pairs.filter(q=>a!==q.u&&M.distance(q.u,a)<=a.mp+1&&
      !own.some(g=>g!==a&&M.canScreen(q.t,q.u,g)))
    if(!lines.length)continue
    const before=cover(a)
    for(const p of cells(a)){
      if(p.hold)continue
      const at=position(a,p)
      let gain=0
      for(const {u,t,value} of lines)
        gain+=value*(Number(M.canScreen(t,u,at))-Number(M.canScreen(t,u,a)))
      if(gain<3)continue
      const threat=risk(at)
      if(threat>.87*a.hp)continue
      const score=gain+cover(at)-before-.23*threat-.38*p.cost
      if(score>3)best=better(best,{score,action:action(a,p),why:'shield'})
    }
  }
  return best
}

// Choose only approaches where the expected enemy landing is in
// friendly fire, the decoy is unlikely to die and a second faction cannot
// immediately join the attack. No predicted opposing move is executed.
function lure(f){
  const {M,s,own,chief,targets,field,rank,long,cells,cover,risk,known}=f
  const bows=own.filter(u=>long(u)&&!leader(u)&&field.safe(u))
  if(!bows.length||targets.some(t=>M.distance(t,chief)<=rank(t).reach+1))return
  const arcs=new Map()
  function covering(b,at,q){
    if(M.distance(b,q)<=rank(b).reach&&known(b,q))return true
    if(b.acted||M.distance(b,q)>rank(b).reach+2)return false
    // A short, currently legal sidestep can create the angle next turn.
    // Exclude paths that would run through the planned decoy or approach.
    if(!arcs.has(b.id))arcs.set(b.id,cells(b).filter(p=>!p.hold&&p.cost<=2))
    return arcs.get(b.id).some(p=>M.distance(p,q)<=rank(b).reach&&known(p,q)&&
      p.path.every(v=>M.distance(v,at)>0&&M.distance(v,q)>0))
  }
  let best
  for(const a of own){
    if(a.acted||!a.mp||leader(a)||a.hp<.75*rank(a).hp||!field.safe(a))continue
    if(!['rider','wing'].includes(M.formation(a))&&rank(a).mp<7)continue
    const initial=cover(a)
    for(const p of cells(a)){
      if(p.hold||p.cost<a.mp-1)continue
      const at=position(a,p),incoming=targets.filter(t=>M.distance(t,at)<=rank(t).mp+rank(t).reach)
      if(incoming.length!==1)continue
      const t=incoming[0],d=M.distance(at,t)
      if(rank(t).reach!==1||d<2||d>=M.distance(t,a)||d>=M.distance(t,chief))continue
      const approach=M.neighbors(at.x,at.y,0).filter(q=>field.safe(q)&&M.distance(q,t)===d-1&&
        !s.units.some(u=>!M.distance(u,q))&&M.canStand(s,q,t))
      if(!approach.length)continue
      const cross=approach.map(q=>bows.filter(b=>a!==b&&covering(b,at,q)).length)
      const fire=Math.min(...cross)
      if(!fire)continue
      const cost=risk(at)
      if(cost>.35*a.hp)continue
      const score=5*fire+cover(at)-initial-.4*cost+.25*(M.distance(t,chief)-d)
      if(score>3)best=better(best,{score,action:action(a,p),why:'bait'})
    }
  }
  return best
}

function shoot(f,style,focus,required){
  const {M,s,own,chief,targets,rank,field,long,known,cells,cover,risk}=f
  let best
  const threats=targets.filter(t=>focus==null||t.id===focus).map(t=>{
    const r=rank(t),priority=leader(t)?2:M.distance(chief,t)<=r.mp+r.reach?1.5:
      own.some(u=>long(u)&&M.distance(u,t)<=r.mp+r.reach)?1.16:1
    return {t,priority}
  })
  if(!threats.length)return
  for(const u of own){
    if(u.acted||leader(u)||!field.safe(u)||required!=null&&u.id!==required)continue
    const mobile=['wing','rider'].includes(M.formation(u))
    if(required==null&&!long(u)&&!front(M,u)&&!(style==='bait'&&mobile))continue
    const r=rank(u)
    if(!threats.some(({t})=>M.distance(t,u)<=r.reach+u.mp))continue
    if(front(M,u)&&required==null&&targets.some(t=>M.canScreen(t,chief,u)))continue
    const start=cover(u)
    for(const p of cells(u)){
      if(required!=null&&!p.hold)continue
      const at=position(u,p)
      for(const {t,priority} of threats){
        const d=M.distance(at,t)
        if(d>r.reach||!known(at,t))continue
        for(const [attack,w] of r.attacks.entries()){
          if(d>w.reach)continue
          const preview=p.hold?M.preview(s,u.id,t.id,attack):M.forecast(s,at,t,w)
          if(!preview)continue
          const x=M.exchangeOdds(at,t,preview)
          if(x.loss>.09)continue
          const lethal=t.gear==='phoenix'?0:x.kill
          const threat=p.hold?0:risk(at,lethal>.8?t:null)
          if(threat+x.taken>.78*u.hp&&!p.hold)continue
          const coverGain=p.hold?0:cover(at)-start
          const score=priority*(x.dealt+19*lethal)-.94*x.taken-35*x.loss+
            coverGain-(style==='screen'?.68:.38)*threat-.28*p.cost+
            (focus===t.id?4:0)+(d>1?2:0)
          if(score>8)best=better(best,{score,target:t.id,why:p.hold?'fire':'aim',
            action:p.hold?{kind:'attack',id:u.id,target:t.id,attack}:action(u,p)})
        }
      }
    }
  }
  return best
}
export function escort(style){
  if(style!=='screen'&&style!=='bait')throw Error('Unknown escort style')
  return (M,ctx,base,record)=>live=>{
    let driver,target,aim,shooter,shots=0,covered=false,decoy=false
    const used=new Set()
    function propose(v){
      const f=frame(M,v)
      if(!f||v.round!==live.round)return
      if(aim!=null)return shoot(f,style,target,aim)
      if(!shots&&style==='screen'&&!covered){
        const block=protect(f,null,used)
        if(block?.score>=13)return block
      }
      if(shots<2){
        const hit=shoot(f,style,target,null)
        if(hit)return hit
      }
      if(!covered&&style==='screen')return protect(f,shooter,used)
      if(!decoy&&style==='bait'&&!shots)return lure(f)
    }
    return {next(v=live){
      if(!driver){
        const plan=propose(v)
        if(plan){
          const {action:a,why}=plan
          used.add(a.id)
          if(why==='aim'){target=plan.target;aim=a.id}
          if(why==='fire'){target=a.target;aim=null;shooter=a.id;shots++}
          if(why==='shield')covered=true
          if(why==='bait')decoy=true
          const event={stage:'escort',why,style,round:v.round,action:a}
          ctx.notify(event)
          return a
        }
      }
      driver??=base(v)
      return driver.next(v)
    }}
  }
}
