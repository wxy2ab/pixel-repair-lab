// Short tactical search only after a real firing opportunity. The
// controller has no access to the simulator, its RNG or prior outcomes.
import {begin,landings,place} from './mistvale-evolution-contact-field.mjs'
import {group,plans,choose} from './mistvale-evolution-maneuver-policy.mjs'
import {staged} from './mistvale-evolution-maneuver-stage.mjs'
import {reserve,accepts} from './mistvale-evolution-pressure-hold.mjs'

const same=(p,q)=>p.x===q.x&&p.y===q.y&&(p.z??0)===(q.z??0)
const get=(s,id)=>s.units.find(u=>u.id===id&&u.hp>0)
const step=(id,p)=>({kind:'move',id,x:p.x,y:p.y,z:0})
const maskOf=(M,s)=>{
  const map=M.mapOf(s),tiles=(map.layers?.[0]??map).tiles
  return s.fog?tiles.map((row,y)=>Array.from(row,(tile,x)=>M.explored(s,{x,y,z:0})?tile:'m')):tiles
}
const front=(M,g)=>['armor','line'].includes(M.formation(g))
// Count one attack per enemy. A shooter can choose a flank, switch
// targets or decline a bad exchange. Do not add mutually exclusive hits.
export function combine(options){
  const sorted=options.filter(r=>r.risk>0).sort((a,b)=>b.risk-a.risk)
  const pressure=key=>sorted.map(q=>q[key]).sort((a,b)=>b-a)
    .reduce((total,v,j)=>total+v/(1+j*.65),0)
  return {total:pressure('risk'),back:pressure('back'),front:pressure('front'),
    worst:sorted[0]??null,actors:sorted.length}
}
export function danger(M,state,foes,id,gid,attack,odds,mask){
  const s={...state,units:state.units.map(u=>u.id===id?
    {...u,acted:true,mp:0,hp:Math.max(1,u.hp-Math.round(odds.taken))}:u)}
  const replies=[],d=M.distance
  const targets=[get(s,id),get(s,gid)]
  const cache=new Map()
  for(const enemy of foes){
    const chance=enemy.id===attack.target?1-odds.kill:1
    if(chance<.001)continue
    const stats=M.stats(enemy)
    if(!targets.some(u=>d(u,enemy)<=stats.reach+stats.mp))continue
    if(!cache.has(enemy.side)){
      const seat=s.seat??0
      const next=(seat+enemy.side)%s.gold.length
      cache.set(enemy.side,begin(M,s,enemy.side,s.round+Number(next<seat)))
    }
    const board=cache.get(enemy.side)
    const cells=landings(M,board,enemy.id).filter(p=>!p.z&&!p.special)
    const best={id:enemy.id,back:0,front:0,risk:0}
    for(const target of targets){
      const back=target.id===id,field=back?'back':'front'
      // Explore unobstructed crossfire, holding, terrain and side shots.
      const positions=cells.filter(p=>d(p,target)<=stats.reach&&M.sight(board,p,target,mask))
      const priority=p=>3*p.hold-.2*p.cost+.09*M.groundPower(enemy,mask[p.y][p.x])+
        3*(d(p,target)>1&&!M.canScreen(p,target,targets[1]))+Number(d(p,target)===1)
      positions.sort((a,b)=>priority(b)-priority(a))
      for(const p of positions.slice(0,5)){
        const pos=p.hold?board:place(board,enemy.id,p)
        for(const j of M.stats(get(board,enemy.id)).attacks.keys()){
          const shot=M.preview(pos,enemy.id,target.id,j)
          if(!shot)continue
          const result=M.exchangeOdds(get(pos,enemy.id),get(pos,target.id),shot)
          const risk=chance*Math.max(0,result.dealt+17*result.kill-.52*result.taken-9*result.loss)
          if(!Number.isFinite(risk))throw Error('Invalid public reply')
          best[field]=Math.max(best[field],risk)
          if(risk>best.risk)Object.assign(best,{risk,target:target.id,attack:j,x:p.x,y:p.y,
            screened:back&&!shot.attacker.magic&&M.canScreen(p,target,targets[1])})
        }
      }
    }
    replies.push(best)
  }
  return combine(replies)
}
function volley(M,s,id,victim,attack){
  const shot=M.preview(s,id,victim.id,attack.attack)
  if(!shot)return
  const o=M.exchangeOdds(get(s,id),victim,shot)
  return {dealt:o.dealt,taken:o.taken,kill:o.kill,loss:o.loss,
    net:o.dealt-o.taken+14*o.kill-16*o.loss}
}
function resting(M,s,g,shooter){
  const friends=s.units.filter(u=>!u.side&&u.hp>0&&u.id!==g.id&&u.id!==shooter)
  return {help:friends.reduce((n,u)=>n+(M.distance(u,g)<=1?(M.stats(u).heal??0):0),0),
    company:friends.filter(u=>M.distance(u,g)<=2).length}
}
export function value(base,solo,joint,attackDelta,charge){
  // Make it worth protecting the hitter but account for casualties on
  // both units. A cheap redirection onto a fragile guard is a bad trade.
  const cost=v=>v.total+.33*v.back+.17*v.front
  return {gain:attackDelta+cost(base)-cost(joint)-charge,
    cover:cost(solo)-cost(joint),safer:base.back-joint.back}
}
// Shortlist pairs before expanding replies. A pair uses a legal move of
// the hitter, the same attack, then a legal adjacent move of the guard.
export function pairs(M,team,intent){
  const {s,roles,foes,chief}=team,{attack,role,move}=intent
  if(role==='screen'||role==='lord')return
  const {id,target}=attack,d=M.distance
  const u=get(s,id),victim=get(s,target)
  const guards=roles.filter(t=>t.role==='screen'&&!t.u.acted&&t.u.mp>0&&
    t.u.hp>=.42*t.r.hp&&d(t.u,u)<=u.mp+t.u.mp+1).map(t=>t.u)
  if(!guards.length)return
  const mask=maskOf(M,s),reach=M.stats(u).attacks[attack.attack].reach
  const positions=landings(M,s,id,{root:true}).filter(p=>!p.special&&!p.z&&d(p,victim)<=reach&&M.sight(s,p,victim,mask))
  const root=positions.find(p=>move?same(move,p):p.hold)
  if(!root)return
  const oldBoard=root.hold?s:place(s,id,root)
  const original=volley(M,oldBoard,id,victim,attack)
  if(!original||original.loss>.32)return
  const enemies=foes.filter(t=>d(t.u,root)<=t.r.mp+t.r.reach+3)
    .sort((a,b)=>b.power/(1+Math.max(0,d(b.u,root)-b.r.reach))-a.power/(1+Math.max(0,d(a.u,root)-a.r.reach)))
    .map(t=>t.u)
  if(!enemies.some(e=>e.id!==target||original.kill<.96))return
  const shortlist=[],before=new Map()
  for(const p of positions){
    const board=p.hold?s:place(s,id,p)
    const odds=volley(M,board,id,victim,attack)
    if(!odds||odds.net+1.5<original.net||odds.kill+.04<original.kill||odds.loss>original.loss+.03)continue
    const shooter=get(board,id)
    for(const guard of guards){
      if(d(guard,p)>guard.mp+1)continue
      const gid=guard.id
      if(!before.has(gid))before.set(gid,resting(M,s,guard,id))
      const prior=before.get(gid)
      for(const q of landings(M,board,gid)){
        if(q.hold||q.z||q.special||d(q,p)!==1)continue
        const next={...guard,x:q.x,y:q.y}
        const attention=enemies.filter(e=>(e.id!==target||odds.kill<.96)&&
          d(e,p)<=M.stats(e).mp+M.stats(e).reach&&d(e,q)<d(e,p))
        if(!attention.length)continue
        if(enemies.some(e=>M.canScreen(e,chief,guard)&&!M.canScreen(e,chief,next)))continue
        const shield=attention.filter(e=>M.canScreen(e,shooter,next)&&
          M.stats(e).attacks.some(a=>!a.magic&&a.reach>=2)).length
        const after=resting(M,board,next,id)
        const charge=.22*(p.cost-root.cost)+.26*q.cost+.25*(prior.help-after.help)+
          .25*(Math.min(3,prior.company)-Math.min(3,after.company))
        const score=odds.net-original.net-charge+2.6*shield+.6*attention.length+
          .07*M.groundPower(next,mask[q.y][q.x])+.07*M.groundPower(shooter,mask[p.y][p.x])
        shortlist.push({p,q,gid,odds,board,score,shield,charge})
      }
    }
  }
  if(!shortlist.length)return
  // Preserve an option at the original firing square where possible.
  shortlist.sort((a,b)=>b.score-a.score)
  const choices=[],used=new Set()
  const first=shortlist.find(t=>same(t.p,root))
  for(const c of first?[first,...shortlist]:shortlist){
    const key=c.gid+'/'+c.p.x+'/'+c.p.y
    if(used.has(key))continue
    choices.push(c);used.add(key)
    if(choices.length>=4)break
  }
  let best
  const baseline=new Map()
  for(const {p,q,gid,odds,board,shield,charge} of choices){
    const guard=get(s,gid)
    const ranked=enemies.filter(e=>[root,p,q,guard].some(t=>d(e,t)<=M.stats(e).mp+M.stats(e).reach)).slice(0,4)
    const key=gid+'-'+ranked.map(e=>e.id).join('/')
    const risk=(v,o)=>danger(M,v,ranked,id,gid,attack,o,mask)
    if(!baseline.has(key))baseline.set(key,risk(oldBoard,original))
    const base=baseline.get(key)
    if(base.back<2)continue
    const changed=!same(root,p)
    const solo=changed?risk(board,odds):base
    const joint=risk(place(board,gid,q),odds)
    const {gain,cover,safer}=value(base,solo,joint,odds.net-original.net,charge)
    if(![gain,cover,safer].every(Number.isFinite))throw Error('Invalid joint plan')
    if(cover<.25||safer<.6||gain<1.25||best&&best.gain>=gain)continue
    const x={gain,cover,safer,changed:+changed,shield,actors:base.actors,pressure:base.total,
      risk:base.back,shift:joint.front-base.front,attack:odds.net-original.net,
      loss:odds.loss,kill:odds.kill,charge,hp:guard.hp/M.stats(guard).hp,
      archer:+(role==='archer'),distance:d(guard,q),reach,round:s.round,
      players:s.gold.length,fog:+!!s.fog,eliminate:+(s.config?.victory==='eliminate')}
    best={role,attack,prior:move??attack,fire:p.hold?attack:step(id,p),guard:step(gid,q),
      gain,base,solo,joint,x}
  }
  return best
}
export function windowOf(M){
  let round,focus
  const moved=new Set()
  return (view,e)=>{
    if(e.stage!=='exchange')return
    if(round!==view.round){moved.clear();round=view.round;focus=undefined}
    const team=group(M,view,plans.volley),a=e.action
    const t=a.kind==='attack'?{attack:a,role:e.role}:choose(M,view,team,plans.volley,focus,moved)
    if(!t||t.attack.id!==a.id||a.kind==='move'&&(!t.move||!same(t.move,a)))throw Error('Mismatched exchange')
    focus=t.attack.target
    moved.add(t.attack.id)
    return pairs(M,team,t)
  }
}
// Recheck on the real post-combat board, including newly visible foes.
export function legalCover(M,v,plan){
  const s=M.v4Visible(v),a=plan.guard,u=get(s,plan.attack.id),g=get(s,a.id)
  if(!u||u.side||!g||g.acted||g.side||!g.mp||!front(M,g)||M.distance(u,a)!==1)return false
  if(!landings(M,s,g.id,{root:true}).some(p=>!p.special&&!p.hold&&same(p,a)))return false
  const chief=s.units.find(t=>!t.side&&t.type==='leader')
  const foes=s.units.filter(e=>e.side>0&&e.hp>0&&!e.guard&&!e.transport&&!e.z&&(!s.fog||M.explored(s,e)))
  if(chief&&foes.some(e=>M.canScreen(e,chief,g)&&!M.canScreen(e,chief,{...g,...a})))return false
  return foes.some(e=>M.distance(e,u)<=M.stats(e).reach+M.stats(e).mp&&M.distance(e,a)<M.distance(e,u))
}
export function sentry(M,ctx,intent,accept=()=>true,observe=()=>{}){
  let event,decided=false
  const inspect=windowOf(M)
  const base=staged(M,{fallback:ctx.fallback,notify:e=>{event=e}},intent,'both')
  return view=>{
    let plan,armed=false,manual=false,held,reset
    const driver=base(view)
    const send=(v,a,stage,role)=>{ctx.notify?.({round:v.round,action:a,stage,role});return a}
    return {next(v=view){
      if(reset)return reset.next(v)
      if(armed){
        armed=false
        if(plan.mode!=='solo'&&legalCover(M,v,plan)){
          if(plan.mode!=='free')held={id:plan.guard.id,round:v.round}
          return send(v,plan.guard,'cover','screen')
        }
      }
      if(manual){
        manual=false
        const a=plan.attack
        if(M.preview(M.v4Visible(v),a.id,a.target,a.attack)){
          armed=true
          return send(v,a,'finish',plan.role)
        }
      }
      event=null
      const a=driver.next(reserve(v,held))
      if(held&&!accepts(M,v,a,held.id)){
        reset=ctx.fallback(v)
        return reset.next(v)
      }
      if(!event)return a
      if(event.action!==a)throw Error('Mismatched driver')
      if(plan&&event.stage==='finish'&&a.id===plan.attack.id&&a.target===plan.attack.target)armed=true
      const pick=!decided&&inspect(v,event)
      if(pick){
        decided=true
        const mode=accept(pick.x)
        observe({round:v.round,pick,mode})
        if(mode){
          plan={...pick,mode}
          manual=a.kind==='attack'&&pick.fire.kind==='move'
          armed=pick.fire.kind==='attack'
          return send(v,pick.fire,'fire',pick.role)
        }
      }
      ctx.notify?.(event)
      return a
    }}
  }
}
