// Opportunistic rear-first, guard-second plans. Count distinct attackers,
// weighting known mobile firing origins by their distance travelled. This
// estimates cover, not a guaranteed shot or a prediction of the enemy order.
import {landings,begin} from './mistvale-evolution-contact-field.mjs'
import {reserve,accepts} from './mistvale-evolution-pressure-hold.mjs'
const front=(M,u)=>['armor','line'].includes(M.formation(u))
const alive=u=>u.hp>0&&!u.guard&&!u.transport&&!u.z
const key=p=>p.x+','+p.y
export function support(M,v,moved,original){
  if(!moved.size||!['move','end'].includes(original?.kind))return
  const s=M.v4Visible(v),known=p=>!s.fog||M.explored(s,p),d=M.distance
  const units=s.units.filter(u=>alive(u)&&known(u)),us=units.filter(u=>!u.side)
  const targets=us.filter(u=>moved.has(u.id)&&(!front(M,u)||u.type==='leader'))
  if(!targets.length)return
  const guards=us.filter(u=>front(M,u)&&!u.acted&&u.mp>0&&u.type!=='leader'&&
    targets.some(t=>d(t,u)<=u.mp+1))
  if(!guards.length)return
  const threats=[]
  for(const f of units){
    if(!f.side)continue
    const r=M.stats(f),weapons=r.attacks.filter(a=>!a.magic&&a.reach>=2)
    const reach=Math.max(0,...weapons.map(t=>t.reach))
    if(reach&&targets.some(t=>d(f,t)<=reach+r.mp))threats.push({f,weapons,reach})
  }
  if(!threats.length)return
  const choices=[]
  for(const u of guards){
    if(us.some(t=>t.type==='leader'&&threats.some(r=>M.canScreen(r.f,t,u))))continue
    for(const p of landings(M,s,u.id,{root:true})){
      if(p.special||p.hold||p.z||!targets.some(t=>d(p,t)===1))continue
      choices.push({u,p,guard:{...u,x:p.x,y:p.y},value:0,lines:[]})
    }
  }
  if(!choices.length)return
  const map=M.mapOf(s),tiles=(map.layers?.[0]??map).tiles
  let mask
  function ray(a,b){
    mask??=s.fog?tiles.map((row,y)=>Array.from(row,(tile,x)=>known({x,y,z:0})?tile:'m')):tiles
    return M.sight(s,a,b,mask)
  }
  const next=new Map()
  for(const {f,weapons,reach} of threats){
    if(!next.has(f.side))next.set(f.side,begin(M,s,f.side,s.round))
    const board=next.get(f.side)
    const origins=landings(M,board,f.id).filter(p=>!p.z&&!p.special)
    for(const t of targets){
      const shots=[]
      for(const p of origins){
        const gap=d(p,t)
        if(gap<2||gap>reach||!ray(p,t))continue
        const power=Math.max(0,...weapons.filter(a=>a.reach>=gap).map(a=>a.damage*a.strikes))
        const weight=p.hold?3:1/(1+p.cost)
        shots.push({p,weight,power,protected:us.some(u=>M.canScreen(p,t,u))})
      }
      if(!shots.length)continue
      const total=shots.reduce((n,r)=>n+r.weight,0)
      for(const c of choices){
        if(d(c.p,t)!==1)continue
        let covered=0,denied=0,exposed=0
        for(const {p,weight,power,protected:safe} of shots){
          if(safe)continue
          const amount=power*weight/total
          exposed+=amount
          if(key(c.p)===key(p)||p.path.some(q=>key(q)===key(c.p)))denied+=amount
          else if(M.canScreen(p,t,c.guard))covered+=amount
        }
        if(!covered)continue
        const r=M.stats(t),priority=t.type==='leader'?2:r.heal||r.reach>=3?1.3:1
        c.value+=priority*(.25*covered+.1*denied)
        c.lines.push({foe:f.id,target:t.id,exposed,covered,denied})
      }
    }
  }
  let best
  for(const c of choices){
    const {u,p,guard,lines}=c
    if(!lines.length||tiles[p.y][p.x]==='w')continue
    const value=c.value*Math.min(1,u.hp/M.stats(u).hp+.25)+.015*(M.evasion(s,guard)-M.evasion(s,u))-.08*p.cost
    if(value<.8||best&&value<=best.value)continue
    best={value,lines,action:{kind:'move',id:u.id,x:p.x,y:p.y,z:0}}
  }
  if(best&&original.id===best.action.id&&key(original)===key(best.action))return
  return best
}
export function follow(M,ctx,log=[]){
  let since
  return initial=>{
    let driver=ctx.fallback(initial)
    if(initial.side||initial.round<4||initial.round>32||since!==undefined&&initial.round>=since+5)return driver
    const moved=new Set(),held=[]
    let pending=false
    const view=v=>held.reduce((s,order)=>reserve(s,order),v)
    return {next(v=initial){
      const state=view(v)
      driver??=ctx.fallback(state)
      let a=driver.next(state)
      if(held.some(t=>!accepts(M,v,a,t.id))){
        held.length=0
        driver=ctx.fallback(v)
        a=driver.next(v)
      }
      if(pending&&!held.length&&['move','end'].includes(a?.kind)){
        pending=false
        const pick=support(M,state,moved,a)
        if(pick){
          const {action,lines,value}=pick,opening=since===undefined
          since??=v.round
          const event={stage:'screen',round:v.round,original:a,action,lines,value,opening}
          log.push(event)
          ctx.notify?.(event)
          held.push({id:action.id,round:v.round},...Array.from(new Set(lines.map(t=>t.target)),id=>({id,round:v.round})))
          driver=null
          return action
        }
      }
      if(a?.kind==='move'){
        moved.add(a.id)
        pending=true
      }
      return a
    }}
  }
}
