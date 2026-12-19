// Public FFA snapshot. This is a fire-allocation estimate, never an
// instruction queue. Rescan after moves, reveals, purchases and each hit.
// No hidden terrain probes, invented purchases, skill casts or combat rolls.
// Shots are disjoint except explicit same-cell refreshes. Their damage is
// marginal expected HP removed in sequence. An individual loss estimate is
// the initial exchange risk, not the probability of loss over the full line.
// Geometry, auras and weapons are frozen at each independent public preview.
import {place} from './mistvale-evolution-contact-field.mjs'

const bounded=p=>Math.max(0,Math.min(1,p))
const add=(m,k,p)=>{if(p>0)m.set(k,(m.get(k)??0)+p)}
const find=(s,id)=>s.units.find(u=>u.id===id)
const stamp=p=>p.x+','+p.y
const fresh=['skyhorn','hourglass']
const maxUnits=8,width=5,sites=3

// Remaining HP => [last hit, last miss]. Each side has an independent
// miss streak. When the attacker dies the target's current damage freezes.
function strike(M,prior,w){
  const out=new Map(),c=(w.crit??0)/100,p=(w.precision??0)/100
  function mark(hp,k,mass){
    if(mass<=0)return
    let a=out.get(hp)
    if(!a)out.set(hp,a=[0,0])
    a[k]+=mass
  }
  for(const [hp,[a,b]] of prior){
    if(!hp){mark(0,0,a+b);continue}
    const hit=(a*w.chance+b*M.followup(w.chance))/100
    mark(hp,1,a+b-hit)
    mark(Math.max(0,hp-w.damage),0,hit*(1-c-p))
    if(c)mark(Math.max(0,hp-w.critDamage),0,hit*c)
    if(p)mark(Math.max(0,hp-w.precisionDamage),0,hit*p)
  }
  return out
}
function exchange(M,hp,cap,{attacker:a,defender:b,first}){
  let us=new Map([[hp,[1,0]]]),them=new Map([[cap,[1,0]]])
  const spent=new Map(),live=new Map()
  const deal=(out,mass)=>{
    for(const [left,[x,y]] of them)add(out,cap-left,mass*(x+y))
  }
  function counter(){
    us=strike(M,us,b)
    const killed=us.get(0)?.[0]??0
    if(killed){deal(spent,killed);us.delete(0)}
  }
  for(let i=0;i<Math.max(a.strikes,b?.strikes??0);i++){
    if(first&&i<b.strikes)counter()
    if(i<a.strikes)them=strike(M,them,a)
    if(!first&&b&&i<b.strikes)counter()
  }
  for(const [left,[a,b]] of us){
    add(live,left,a+b)
    deal(spent,a+b)
  }
  return {damage:spent,live,them}
}
// The first lethal exchange consumes a plume. HP above the revival
// boundary denotes an unspent plume. Excess damage never carries across.
function apply(prior,law,revive){
  const after=new Map()
  for(const [hp,p] of prior){
    if(!hp){add(after,0,p);continue}
    const floor=hp>revive?revive:0
    for(const [damage,q] of law)add(after,Math.max(floor,hp-damage),p*q)
  }
  return after
}
const mean=dist=>{let s=0;for(const [k,v] of dist)s+=k*v;return s}
function option(M,s,t,u,p,attack,refresh){
  const f=M.preview(s,u.id,t.id,attack)
  if(!f)return null
  const o=M.exchangeOdds(u,t,f)
  return {p,f,u,refresh,rank:o.dealt+t.hp*o.kill-.15*o.taken-8*o.loss,
    shot:{id:u.id,target:t.id,x:p.x,y:p.y,move:!p.hold,attack,refresh,loss:o.loss}}
}
function candidates(M,v,s,t,u,menus){
  const stats=M.stats(u)
  if(M.distance(u,t)>stats.reach+(u.acted?0:u.mp))return []
  let refresh=null
  if(u.acted){
    refresh=fresh.find(k=>s.bag?.[k]&&M.usable(s,u,k))
    if(!refresh)return []
    u={...u,acted:false,mp:0,hp:Math.min(stats.hp,u.hp+(refresh==='skyhorn'?12:0))}
    s={...s,units:s.units.map(a=>a.id===u.id?u:a)}
  }
  const entries=[]
  function tryAt(p){
    const gap=M.distance(p,t)
    if(gap>stats.reach)return
    const next=p.hold?s:place(s,u.id,p),a=p.hold?u:find(next,u.id)
    let best=null
    for(const [i,w] of stats.attacks.entries()){
      if(gap>w.reach)continue
      const q=option(M,next,t,a,p,i,refresh)
      if(q&&(!best||q.rank>best.rank))best=q
    }
    if(best)entries.push(best)
  }
  tryAt({x:u.x,y:u.y,z:0,hold:true,path:[]})
  if(!refresh&&u.mp){
    if(!menus.has(u.id))menus.set(u.id,M.moves(v,u.id,false))
    const known=p=>!p.z&&(!s.fog||M.explored(s,p))
    for(const p of menus.get(u.id)){
      if(!p.cost||p.cost>u.mp||!known(p)||!p.path.every(known)||M.distance(p,t)>stats.reach)continue
      if(M.wildAt?.(s,p)||M.defensePreview?.(s,u,p))continue
      tryAt(p)
    }
  }
  return entries.sort((a,b)=>b.rank-a.rank||Number(a.shot.move)-Number(b.shot.move)).slice(0,sites)
}
function compare(a,b){
  const delta=b.prob-a.prob
  const gain=b.damage-a.damage
  return Math.abs(delta)>1e-10?delta:Math.abs(gain)>1e-9?gain:a.used-b.used||a.shots.length-b.shots.length||a.loss-b.loss
}
function allocate(M,s,t,groups){
  const revive=t.gear==='phoenix'?Math.ceil(M.stats(t).hp/2):0,cap=t.hp+revive
  let beam=[{prob:0,damage:0,shots:[],hp:new Map([[cap,1]]),occupied:[],used:0,loss:0}]
  for(const group of groups){
    const out=[...beam]
    for(const q of group){
      const {u,p,shot}=q
      const kernel=exchange(M,u.hp,cap,q.f)
      // Repeat at the same spot only after an actual inventory refresh.
      // Carry the surviving attacker's HP into the second exchange.
      const item=!q.refresh&&fresh.find(k=>s.bag?.[k]&&M.usable(s,{...u,acted:true},k))
      let second
      if(item&&kernel.live.size&&!revive&&u.gear!=='phoenix'){
        second=new Map(kernel.damage)
        for(const [hp,mass] of kernel.live){
          const restored=item==='skyhorn'?Math.min(M.stats(u).hp,hp+12):hp
          const law=exchange(M,restored,cap,q.f).damage
          for(const [left,[x,y]] of kernel.them){
            const w=(x+y)*mass
            // Replace this survivor's first-shot outcome with two shots.
            if(!left)continue
            const initial=cap-left
            second.set(initial,(second.get(initial)??0)-w)
            for(const [d,m] of law)add(second,Math.min(cap,initial+d),w*m)
          }
        }
        for(const [d,m] of second)if(m<=0)second.delete(d)
      }
      const dest=stamp(p)
      for(const state of beam){
        if(state.prob>=1-1e-12||state.occupied.includes(dest)||p.path.some(x=>state.occupied.includes(stamp(x))))continue
        function extend(law,reload){
          const spend=q.refresh||reload
          if(spend&&state.shots.filter(a=>a.refresh===spend).length>=s.bag[spend])return
          const hp=apply(state.hp,law,revive),damage=cap-mean(hp)
          const single=reload?cap-mean(apply(state.hp,kernel.damage,revive)):damage
          const shots=state.shots.concat({...shot,damage:Math.max(0,single-state.damage)})
          if(reload)shots.push({...shot,move:false,refresh:reload,damage:Math.max(0,damage-single)})
          out.push({hp,damage,shots,occupied:state.occupied.concat(dest),prob:bounded(hp.get(0)??0),
            used:state.used+Number(!!spend),loss:state.loss+shot.loss})
        }
        extend(kernel.damage,null)
        if(second)extend(second,item)
      }
    }
    beam=out.sort(compare).slice(0,width)
  }
  const {damage,prob,shots}=beam[0]
  return {target:t.id,hp:t.hp,prob,damage:Math.max(0,Math.min(cap,damage)),shots}
}

export function scan(M,v){
  const s=M.v4Visible(v)
  if(s.phase!=='playing'||s.side!==0)return []
  const active=u=>u.hp>0&&!u.z&&!u.guard&&!u.transport&&(!s.fog||M.explored(s,u))
  const own=s.units.filter(u=>!u.side&&active(u))
  if(!own.some(u=>u.type==='leader'))return []
  const targets=s.units.filter(u=>u.side&&u.type==='leader'&&active(u))
  const out=[],menus=new Map()
  for(const t of targets){
    const groups=own.map(u=>candidates(M,v,s,t,u,menus)).filter(g=>g.length)
      .sort((a,b)=>b[0].rank-a[0].rank).slice(0,maxUnits)
    if(!groups.length)continue
    const attack=allocate(M,s,t,groups)
    if(attack.shots.length)out.push(attack)
  }
  return out.sort((a,b)=>b.prob-a.prob||b.damage-a.damage||a.target-b.target)
}
