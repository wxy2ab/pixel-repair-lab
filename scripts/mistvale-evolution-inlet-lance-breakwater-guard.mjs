// Operate inside the ordinary protected active observer. Never ask the
// incumbent for a trial order: build its turn exactly once, at handoff.
import {publicField} from './mistvale-evolution-detach-lanes.mjs'
import {place} from './mistvale-evolution-contact-field.mjs'

export const plans=Object.freeze({
  screen:Object.freeze({name:'screen',start:6,last:40,turns:3,steps:3}),
  focus:Object.freeze({name:'focus',start:6,last:40,turns:3,steps:3})
})
const ground=u=>u.hp>0&&!u.guard&&!u.transport&&!u.z
const front=(M,u)=>['armor','line'].includes(M.formation(u))
const mobile=u=>!u.acted&&u.mp>0&&u.type!=='leader'
const move=(u,p)=>({kind:'move',id:u.id,x:p.x,y:p.y,z:0})
const round=n=>+n.toFixed(4)
const enabled=(v,q)=>v.side===0&&v.phase==='playing'&&v.round>=q.start&&v.round<=q.last
const same=(u,t)=>t&&u.x===t.x&&u.y===t.y&&!t.z
const empty=()=>({moved:new Set(),fired:new Set(),cover:false,aim:null,target:null})

// Only the live movement menu establishes legality. A quotation excludes
// arrivals whose encounter, pickup or combat might change the next order.
function cells(b,u){
  const {M,v,s,f}=b
  if(!mobile(u))return []
  const map=M.mapOf(s)
  return M.moves(v,u.id,false).filter(p=>p.cost>0&&p.cost<=u.mp&&f.safe(p)&&
    p.path?.length&&p.path.every(f.safe)&&!['v','k'].includes(f.tiles[p.y][p.x])&&
    !s.units.some(t=>same(p,t))&&!M.wildAt?.(s,p)&&!M.defensePreview?.(s,u,p)&&
    !same(p,map.treasure)&&!map.loot?.some(t=>same(p,t))&&
    !map.economy?.sources?.some(t=>same(p,t))&&!s.eco?.caches?.some(t=>same(p,t)))
}
function field(M,v){
  const s=M.v4Visible(v)
  if(!s.units.some(u=>u.side&&ground(u)))return null
  const f=publicField(M,s),units=s.units.filter(u=>ground(u)&&f.safe(u))
  const own=units.filter(u=>!u.side),foes=units.filter(u=>u.side)
  if(!foes.length||!own.some(u=>u.type==='leader'))return null
  const stats=new Map(units.map(u=>[u.id,M.stats(u)])),r=u=>stats.get(u.id)
  const ray=(a,t)=>M.sight(s,a,t,f.tiles)
  const important=t=>t.type==='leader'||t.hero||r(t).reach>=2||r(t).heal>0
  const rays=[]
  for(const t of own.filter(important))for(const a of foes){
    const d=M.distance(a,t)
    if(d>r(a).reach||!ray(a,t))continue
    const physical=d>=2&&r(a).attacks.some(w=>!w.magic&&w.reach>=d)
    const cover=physical?own.filter(u=>M.canScreen(a,t,u)):[]
    rays.push({a,t,physical,cover,value:t.type==='leader'?5:t.hero?3:1.5})
  }
  return {M,v,s,f,r,ray,own,foes,rays}
}
// Immediate visible fire only. Keep one best weapon per enemy. This is a
// conservative pressure heuristic, not a simulation of the next enemy turn.
function danger(b,board,u){
  const {M,foes,ray,r}=b
  let total=0
  for(const a of foes){
    const gap=M.distance(a,u)
    if(gap>r(a).reach||!ray(a,u))continue
    let best=0
    for(const w of r(a).attacks)if(w.reach>=gap){
      const h=M.forecast(board,a,u,w)
      best=Math.max(best,M.expected(h.attacker))
    }
    total+=best
  }
  return total
}
function shelter(b,seq){
  const {M,s,r,own,rays}=b
  const open=rays.filter(t=>t.physical&&!t.cover.length)
  if(!open.length||seq.cover)return null
  let best=null
  for(const u of own){
    if(!mobile(u)||!front(M,u)||seq.moved.has(u.id)||seq.fired.has(u.id)||u.hp<r(u).hp*.42)continue
    if(!open.some(t=>M.distance(t.t,u)<=u.mp+1))continue
    const leaving=rays.filter(t=>t.cover.length===1&&t.cover[0]===u)
    for(const p of cells(b,u)){
      const a={...u,x:p.x,y:p.y,z:0}
      const protects=t=>M.canScreen(t.a,t.t,a)
      if(leaving.some(t=>!protects(t)))continue
      const gains=open.filter(t=>t.t!==u&&protects(t))
      if(!gains.length)continue
      const board=place(s,u.id,p),pressure=danger(b,board,a)
      const heal=own.some(t=>t!==u&&r(t).heal>0&&M.distance(a,t)===1)
      if(pressure>=u.hp*(heal ? .94 : .78))continue
      const evade=M.evasion(board,a),delta=evade-M.evasion(s,u)
      const score=gains.reduce((x,t)=>x+6*t.value,0)+3*heal+.09*delta-.24*pressure-.4*p.cost
      if(score<3||score<=(best?.score??0))continue
      best={action:move(u,p),why:'screen',score:round(score),pressure:round(pressure),evade,
        protects:[...new Set(gains.map(t=>t.t.id))],support:heal}
    }
  }
  return best
}
function barrage(b,q,seq,room){
  const {M,s,r,own,foes,rays,ray}=b
  const pressing=q.name==='focus',shots=[]
  const crew=own.filter(u=>!u.acted&&u.type!=='leader'&&!seq.fired.has(u.id)&&r(u).reach>=2)
  if(!crew.length)return null
  const targets=foes.map(t=>{
    const weight=Math.max(0,...rays.filter(e=>e.a===t).map(e=>e.value))
    const leader=t.type==='leader'&&s.config?.victory==='leaders'
    return {t,weight,leader,priority:12*leader+weight+2*!!t.hero+(r(t).reach>=2)+4*(1-t.hp/r(t).hp)}
  }).filter(z=>!seq.aim||seq.aim.target===z.t.id)
    .sort((a,b)=>b.priority-a.priority).slice(0,8)
  for(const u of crew){
    if(seq.aim&&seq.aim.id!==u.id)continue
    const reach=r(u).reach
    const near=targets.filter(({t})=>M.distance(u,t)<=reach+(pressing?u.mp:0))
    if(!near.length)continue
    const positions=[null]
    if(pressing&&!seq.aim&&room>=2&&mobile(u)&&!seq.moved.has(u.id)&&
      !rays.some(t=>t.cover.length===1&&t.cover[0]===u)){
      const options=[]
      for(const p of cells(b,u)){
        const eligible=near.filter(({t})=>M.distance(p,t)>=2&&M.distance(p,t)<=reach&&ray(p,t))
        if(!eligible.length)continue
        const a={...u,x:p.x,y:p.y,z:0}
        const guarded=own.some(g=>g!==u&&front(M,g)&&M.distance(a,g)===1)
        const exposed=foes.some(t=>M.distance(a,t)===1)
        if(exposed)continue
        const score=eligible[0].priority+2*guarded+.08*M.evasion(s,a)-.3*p.cost
        options.push({p,score})
      }
      positions.push(...options.sort((a,b)=>b.score-a.score).slice(0,4).map(z=>z.p))
    }
    for(const p of positions){
      const board=p?place(s,u.id,p):s,a=p?board.units.find(t=>t.id===u.id):u
      const pressure=p?danger(b,board,a):0
      if(p&&pressure>=u.hp*.6)continue
      for(const {t,leader,weight,priority} of near){
        const d=M.distance(a,t)
        if(d<2||d>reach||!ray(a,t))continue
        for(const [attack,w] of r(a).attacks.entries()){
          if(w.reach<d)continue
          const hit=M.preview(board,a.id,t.id,attack)
          if(!hit)continue
          const odds=M.exchangeOdds(a,t,hit)
          if(odds.loss>.04||odds.revive>.08||odds.taken>u.hp*.28)continue
          const value=odds.dealt+odds.kill*(leader?48:13)-odds.taken-28*odds.loss+
            .9*priority+(seq.target===t.id?8:0)-(p?2+.28*pressure+.3*p.cost:0)
          if(value<3)continue
          shots.push({u,t,weight,leader,attack,p,odds,value})
        }
      }
    }
  }
  // Count only teammates able to fire from their current hex. Two plans
  // needing the same future firing cell are never credited as a pair.
  const support=new Map()
  for(const a of shots)if(!a.p){
    if(!support.has(a.t.id))support.set(a.t.id,new Set())
    support.get(a.t.id).add(a.u.id)
  }
  let best=null
  for(const {u,t,weight,leader,attack,p,odds,value} of shots){
    const team=support.get(t.id),allies=(team?.size??0)-Number(!!team?.has(u.id))
    const finish=odds.kill>=.42||leader||seq.target===t.id||seq.aim
    if(!finish&&!(pressing?allies||weight>0:weight>0&&!p))continue
    if(!pressing&&!seq.cover&&!leader&&!weight)continue
    const score=value+Math.min(2,allies)*3
    if(score<=(best?.score??0))continue
    best={action:p?move(u,p):{kind:'attack',id:u.id,target:t.id,attack},
      why:p?'aim':seq.aim?'fire':allies?'focus':'strike',target:t.id,allies,
      score:round(score),damage:round(odds.dealt),counter:round(odds.taken),kill:round(odds.kill)}
  }
  return best
}
function choose(M,v,q,seq,room){
  if(!enabled(v,q))return null
  const b=field(M,v)
  if(!b)return null
  if(seq.aim)return barrage(b,q,seq,room)
  return q.name==='screen'?shelter(b,seq)??barrage(b,q,seq,room):
    barrage(b,q,seq,room)??shelter(b,seq)
}
export function propose(M,v,q=plans.screen){
  return choose(M,v,q,empty(),q.steps)
}
export function guard(build,q=plans.screen){
  if(!Object.hasOwn(plans,q?.name)||![q.steps,q.turns].every(n=>Number.isInteger(n)&&n>=1&&n<=3))
    throw Error('Invalid breakwater plan')
  return (M,ctx,base,record)=>{
    const ordinary=build?build(M,ctx,base,record):base
    let bursts=0
    return initial=>{
      if(bursts>=q.turns||!enabled(initial,q))return ordinary(initial)
      const seq=empty()
      // When there is no proposal preserve even turn-construction timing.
      // On the intervention path always price against the actual next view.
      if(!choose(M,initial,q,seq,q.steps))return ordinary(initial)
      let issued=0,driver
      return {next(v=initial){
        if(driver)return driver.next(v)
        const intent=issued<q.steps&&v.round===initial.round&&v.seat===initial.seat&&
          choose(M,v,q,seq,q.steps-issued)
        if(!intent){
          driver=ordinary(v)
          return driver.next(v)
        }
        if(!issued++)bursts++
        const {action:a,why}=intent
        if(a.kind==='move')seq.moved.add(a.id)
        else {seq.fired.add(a.id);seq.target=a.target}
        if(why==='screen')seq.cover=true
        seq.aim=why==='aim'?{id:a.id,target:intent.target}:null
        if(typeof ctx?.notify==='function')
          ctx.notify({stage:'breakwater',round:v.round,plan:q.name,...intent})
        return a
      }}
    }
  }
}
export const player=guard
