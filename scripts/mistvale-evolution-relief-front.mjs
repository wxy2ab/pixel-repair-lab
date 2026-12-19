// Re-open the screen assignment after the shot resolves. Only the visible
// board is available. Arrival of an enemy group is not an attack order.
import {group,plans} from './mistvale-evolution-maneuver-policy.mjs'
import {landings,place} from './mistvale-evolution-contact-field.mjs'
import {danger,sentry} from './mistvale-evolution-sentry-policy.mjs'
import {reserve,accepts} from './mistvale-evolution-pressure-hold.mjs'

const same=(a,b)=>a.id===b.id&&a.x===b.x&&a.y===b.y&&(a.z??0)===(b.z??0)
const tileMask=(M,s)=>{
  const map=M.mapOf(s),tiles=(map.layers?.[0]??map).tiles
  return s.fog?tiles.map((row,y)=>Array.from(row,(tile,x)=>M.explored(s,{x,y,z:0})?tile:'m')):tiles
}
export function strike(M,board,id,foes,mask){
  const a=board.units.find(t=>t.id===id)
  if(!a||a.side||a.acted||a.hp<=0)return null
  const r=M.stats(a)
  let best=null
  for(const e of foes){
    if(M.distance(a,e)>r.reach||!M.sight(board,a,e,mask))continue
    for(const j of r.attacks.keys()){
      const shot=M.preview(board,id,e.id,j)
      if(!shot)continue
      const {dealt,kill,taken,loss}=M.exchangeOdds(a,e,shot)
      const score=dealt+12*kill-.85*taken-22*loss
      if(!Number.isFinite(score))throw Error('Invalid local exchange')
      if(score<=2||loss>.2||best&&score<=best.score)continue
      best={action:{kind:'attack',id,target:e.id,attack:j},dealt,kill,taken,loss,score}
    }
  }
  return best
}
// Minimize pressure after the best visible enemy responses. Subtract
// the foregone free attack of this particular guard, including any
// counterattack loss. Neither a second move nor a second shot is assumed.
export function margin(before,after,free,shot,cost,help){
  const saved=before.total-after.total+.33*(before.back-after.back)+.17*(before.front-after.front)
  const displaced=Math.max(0,free-(shot?.score??0))
  return {saved,displaced,value:saved-displaced-.25*cost+.25*help}
}
export function select(M,v,plan){
  const team=group(M,v,plans.volley)
  if(!team)return null
  const {s,own,foes,chief,roles}=team,d=M.distance
  const id=plan.attack.id,hitter=own.find(u=>u.id===id)
  if(!hitter||!hitter.acted)return null
  const mask=tileMask(M,s)
  const enemies=foes.map(t=>t.u)
  const guards=roles.filter(({u,r,role})=>role==='screen'&&!u.acted&&u.mp>0&&u.hp>=.42*r.hp&&
    d(u,hitter)<=u.mp+1).sort((a,b)=>Number(b.u.id===plan.guard.id)-Number(a.u.id===plan.guard.id)||
      d(a.u,hitter)-d(b.u,hitter)||b.u.hp-a.u.hp)
  const healing=(g,p)=>roles.reduce((n,t)=>n+(t.u.id!==g.id&&d(t.u,p)<=1?(t.r.heal??0):0),0)
  const bids=[]
  for(const {u:g} of guards.slice(0,3)){
    const cells=landings(M,s,g.id,{root:true}).filter(p=>!p.z&&!p.special)
    const options=cells.filter(p=>!p.hold&&d(hitter,p)===1&&
      !enemies.some(e=>M.canScreen(e,chief,g)&&!M.canScreen(e,chief,{...g,x:p.x,y:p.y}))&&
      foes.some(t=>d(t.u,hitter)<=t.r.reach+t.r.mp&&d(t.u,p)<d(t.u,hitter)))
    if(!options.length)continue
    const threats=foes.filter(t=>Math.min(d(t.u,g),d(t.u,hitter)-1)<=t.r.mp+t.r.reach)
      .sort((a,b)=>b.power/(1+d(b.u,hitter))-a.power/(1+d(a.u,hitter))).slice(0,4).map(t=>t.u)
    if(!threats.length)continue
    const before=danger(M,s,threats,id,g.id,{target:-1},{taken:0,kill:0},mask)
    const attacks=new Map()
    let free=0
    for(const p of cells){
      const t=strike(M,p.hold?s:place(s,g.id,p),g.id,enemies,mask)
      attacks.set(p,t)
      if(t)free=Math.max(free,t.score)
    }
    for(const p of options){
      const move={kind:'move',id:g.id,x:p.x,y:p.y,z:0}
      const shot=attacks.get(p),board=place(s,g.id,p)
      if(shot){
        board.units=board.units.map(t=>t.id===g.id?{...t,acted:true,mp:0,hp:Math.max(1,t.hp-Math.round(shot.taken))}:t)
      }
      const after=danger(M,board,threats,id,g.id,shot?.action??{target:-1},{taken:0,kill:shot?.kill??0},mask)
      const delta=margin(before,after,free,shot,p.cost,healing(g,p)-healing(g,g))
      if(!Number.isFinite(delta.value))throw Error('Invalid adjusted value')
      const original=same(move,plan.guard)
      const safe=after.back<=before.back+.1&&after.total<=before.total+2
      bids.push({move,shot,original,safe,free,...delta})
    }
  }
  const old=bids.find(t=>t.original)??null
  const first=bids.filter(t=>t.safe&&t.shot&&t.value>0)
    .sort((a,b)=>b.value-a.value||b.shot.score-a.shot.score)[0]
  // Keep the approved screen unless there is a materially stronger play
  // or this guard loses a useful attack without protecting the shooter.
  const winner=first&&(!old||first.original||first.value>=old.value+2)?first:
    old&&old.displaced>=6&&old.value<0?null:old
  return {old,winner,bids:bids.length}
}
export function route(plan,decision){
  if(!decision?.old)return {mode:'joint',action:plan.guard}
  const picked=decision.winner
  if(!picked)return {mode:'solo'}
  if(!picked.shot||!picked.safe||picked.value<=0)return {mode:'joint',action:plan.guard}
  return {mode:'strike',action:picked.move,attack:picked.shot.action}
}
export function front(M,ctx,intent,observe=()=>{}){
  let event,plan
  const initial=sentry(M,{fallback:ctx.fallback,notify:e=>{event=e}},intent,
    x=>x.archer?'free':false,t=>{if(t.mode)plan=t.pick})
  return live=>{
    const driver=initial(live)
    let held,pending,reset
    return {next(v=live){
      if(reset)return reset.next(v)
      if(pending){
        const a=pending
        pending=null
        if(M.preview(M.v4Visible(v),a.id,a.target,a.attack)){
          ctx.notify?.({stage:'follow',role:'screen',action:a,round:v.round})
          return a
        }
      }
      event=null
      let action=driver.next(reserve(v,held))
      if(event?.stage==='cover'){
        if(!plan||event.action!==action||!same(plan.guard,action))throw Error('Wrong screen')
        const decision=select(M,v,plan),pick=route(plan,decision)
        observe({round:v.round,decision,pick})
        if(pick.mode==='solo'){
          event=null
          action=driver.next(v)
        }else{
          action=pick.action
          pending=pick.attack
          held={round:v.round,id:action.id}
          event={...event,action}
        }
      }
      if(held&&event?.stage!=='cover'&&!accepts(M,v,action,held.id)){
        reset=ctx.fallback(v)
        return reset.next(v)
      }
      if(event)ctx.notify?.(event)
      return action
    }}
  }
}
