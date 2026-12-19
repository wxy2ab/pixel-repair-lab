// Online two-stage selector. The first decision compares deployment
// against leaving Shared in charge. A second decision can replace the
// remainder of an interrupted turn, after the original move/shot pair.
import {measure} from './mistvale-evolution-race-view.mjs'
import {staged,local} from './mistvale-evolution-maneuver-stage.mjs'
import {group,plans,choose,exposure} from './mistvale-evolution-maneuver-policy.mjs'
import {reserve,accepts} from './mistvale-evolution-pressure-hold.mjs'
import {landings} from './mistvale-evolution-contact-field.mjs'

export function describe(M,v,proposal,teams=[]){
  const x=measure(M,v)
  const n=Math.max(1,x.own),mass=x.power/n,first=teams[0],second=teams[1]
  const {action,role}=proposal
  const s=M.v4Visible(v),actor=s.units.find(t=>!t.side&&t.id===action.id)
  const anchor=s.units.find(t=>!t.side&&t.type==='leader')
  const target=s.units.find(t=>t.id===action.target)
  if(!actor||!anchor)throw Error('Invalid decision window')
  const destination=action.kind==='move'?action:actor
  const buddies=p=>s.units.filter(t=>!t.side&&t.hp>0&&t!==actor&&M.distance(t,p)<=2).length
  const field={
    players:x.players,multi:+(x.players>2),city:x.city,eliminate:x.eliminate,fog:x.fog,
    strict:+(x.actionsLeft>=0),contact:+(proposal.stage!=='deploy'),
    pressure:first?.press??0,ambiguity:second?.press??0,split:(second?.press??0)/Math.max(.05,first?.press??0),
    visible:+(x.foes>0),seenSides:x.visibleSides,seenThreat:first?.seen??0,
    elsewhere:first?.elsewhere??0,lead:x.powerLead,strength:x.power,mass,health:x.hp/n,
    army:x.own,retreat:x.wounded/n,lines:x.front/n,reach:(x.bow+x.magic)/n,
    heal:x.healers/n,heroes:x.heroes/n,lonely:x.isolated/n,shield:x.shielded/n,
    cooperation:x.trios/n,maneuver:x.mobile/n,support:x.closeSupport,
    chiefSafe:x.lordGuards,chiefDanger:x.lordReachRisk,chiefLife:x.lordHealth,
    threat:x.hostileDamage,damage:x.readyDamage,unanswered:x.freeShots,
    capital:x.gold,production:x.income,training:x.recruitCells,
    growth:x.buildingGap+x.projectGap,refill:x.elixir+x.tailwind,powerup:x.upgrades,
    cover:x.ownCover,ground:x.ownGround,spread:x.exploredShare,choke:x.passLead,
    screen:+(role==='screen'),reserve:+(role==='medic'||role==='archer'),lure:+(role==='decoy'),
    actorHealth:actor.hp/Math.max(1,M.stats(actor).hp),priority:+(target?.type==='leader'),
    movement:M.distance(actor,destination),deltaSupport:buddies(destination)-buddies(actor),
    depth:M.distance(anchor,destination),advance:M.distance(anchor,destination)-M.distance(anchor,actor)
  }
  if(!Object.values(field).every(Number.isFinite))throw Error('Bad public selector features')
  return field
}
export function consult(rule,x){
  if(typeof rule==='boolean')return rule
  if(!rule?.trees?.length||!Number.isFinite(rule.cut))throw Error('Missing council rule')
  const score=rule.trees.reduce((total,tree)=>{
    let node=tree
    while(Array.isArray(node)){
      const [field,cut,l,r]=node
      if(!Object.hasOwn(x,field)||!Number.isFinite(x[field]))throw Error('Unknown public decision field')
      node=x[field]<=cut?l:r
    }
    if(!Number.isFinite(node))throw Error('Bad council vote')
    return total+node
  },0)/rule.trees.length
  return score>=rule.cut
}
export function situation(M,v,held,last,waiting){
  if(!waiting&&last?.kind!=='move')return
  const planning=held.reduce((s,t)=>reserve(s,t),v)
  const contact=local(M,planning)
  if(!contact)return
  const team=group(M,planning,plans.volley)
  if(!team)return
  // Do not steal a move-and-attack already in progress. Permit one more
  // normal command, even if we guessed incorrectly about its purpose.
  if(!waiting){
    const u=team.own.find(t=>t.id===last.id&&!t.acted)
    if(u&&team.foes.some(t=>M.distance(u,t.u)<=M.stats(u).reach))return {defer:true}
  }
  const pick=choose(M,planning,team,plans.volley,undefined,new Set())
  if(!pick)return
  const foe=team.foes.find(t=>t.u.id===pick.attack.target).u
  const event={action:pick.move??pick.attack,role:pick.role,side:foe.side,stage:'alert'}
  return {planning,event,contact,pick}
}
// One physical screen after a strike. Place it where it blocks an actual
// visible ranged attack. Never vacate an existing guard of the leader.
export function screenAfter(M,v,id,held){
  const team=group(M,v,plans.volley)
  if(!team)return
  const {s,chief,own,roles,foes}=team
  const target=own.find(u=>u.id===id)
  if(!target||['armor','line'].includes(M.formation(target)))return
  const d=M.distance,map=M.mapOf(s),tiles=(map.layers?.[0]??map).tiles
  const mask=s.fog?tiles.map((row,y)=>Array.from(row,(c,x)=>M.explored(s,{x,y,z:0})?c:'m')):tiles
  const threats=foes.filter(({u,r})=>{
    const gap=d(u,target)
    return gap>=2&&r.attacks.some(a=>!a.magic&&a.reach>=gap)&&M.sight(s,u,target,mask)&&
      !own.some(t=>M.canScreen(u,target,t))
  })
  if(!threats.length)return
  let best
  for(const {u,role} of roles){
    if(role!=='screen'||u.acted||!u.mp||held.some(t=>t.id===u.id)||d(u,target)>u.mp+1)continue
    if(foes.some(t=>M.canScreen(t.u,chief,u)))continue
    for(const p of landings(M,s,u.id,{root:true})){
      if(p.hold||p.z||p.special||d(p,target)!==1)continue
      const at={...u,x:p.x,y:p.y,z:0}
      const blocked=threats.filter(t=>M.canScreen(t.u,target,at))
      if(!blocked.length)continue
      const risk=Math.max(0,exposure(M,team,p)-exposure(M,team,u))
      const score=blocked.reduce((n,t)=>n+t.power,0)+.3*M.groundPower(at,tiles[p.y][p.x])-
        .5*risk-.3*p.cost
      if(score<=0||best&&score<=best.score)continue
      best={role,score,side:blocked[0].u.side,stage:'guard',action:{kind:'move',id:u.id,x:p.x,y:p.y,z:0}}
    }
  }
  return best
}

// A rejection never advances the original driver or its private memory.
// Optional observations go only to the offline verifier.
export function council(M,ctx,model,observe=()=>{}){
  let adopted=null,alert=false,settled=false,pending
  const log=[]
  const proxy={fallback:v=>ctx.fallback(v),notify:e=>{pending=e}}
  const ordinary=staged(M,proxy,model.intent,'both',log)
  return live=>{
    const {round}=live
    if(adopted===false)return ctx.fallback(live)
    let driver=ordinary(live)
    if(log.at(-1)?.round===round&&log.at(-1).contact)settled=true
    if(adopted&&!settled&&round<=30&&local(M,live))settled=true
    let held=[],last,waiting=false,changed=false,guarded=false,fired=null,reset=false
    const emit=e=>{
      if(e.stage==='deploy'||e.stage==='guard')held.push({round,id:e.action.id})
      if(changed&&e.action.kind==='attack')fired=e.action.id
      ctx.notify?.(e)
    }
    return {next(v=live){
      if(reset)return driver.next(v)
      if(adopted&&!alert&&!settled&&round<=30){
        const option=situation(M,v,held,last,waiting)
        waiting=!!option?.defer
        if(option?.event){
          alert=true
          const fields=describe(M,v,option.event)
          changed=consult(model.alert,fields)
          observe({kind:'alert',round,fields,accepted:changed,proposal:option.event})
          if(changed)driver=staged(M,proxy,model.intent,'local')(option.planning)
        }
      }
      if(changed&&fired!==null&&!guarded){
        const post=screenAfter(M,v,fired,held)
        fired=null
        if(post){
          guarded=true
          emit({round,...post})
          return last=post.action
        }
      }
      const view=changed?held.reduce((s,t)=>reserve(s,t),v):v
      pending=null
      const a=driver.next(view)
      if(pending){
        if(pending.action!==a)throw Error('Mismatched proposed order')
        if(adopted===null){
          const fields=describe(M,v,pending,log.at(-1).teams)
          adopted=consult(model.adopt,fields)
          observe({kind:'adopt',round,fields,accepted:adopted,proposal:pending})
          if(!adopted){
            reset=true
            driver=ctx.fallback(v)
            return driver.next(v)
          }
        }
        emit(pending)
      }else if(changed&&held.length&&!held.every(t=>accepts(M,v,a,t.id))){
        reset=true
        driver=ctx.fallback(v)
        return driver.next(v)
      }
      return last=a
    }}
  }
}
