// A single commitment before the first changed deployment. The campaign
// sees a public board, not a terminal result or the opponent's orders.
import {sighting} from './mistvale-evolution-rendezvous-sight.mjs'
import {intentions} from './mistvale-evolution-maneuver-intent.mjs'
import {travel} from './mistvale-evolution-march-field.mjs'
import {rally} from './mistvale-evolution-compass-muster.mjs'

export function localBalance(M,frame,side,place,omit){
  const d=M.distance
  let shield=0,range=0,ally=0,other=0,enemy=0
  for(const t of frame.units){
    if(t.id===omit)continue
    const distance=d(t,place)
    const time=Math.max(0,distance-t.reach)/Math.max(1,t.mp)
    if(time>3)continue
    const points=t.hp/(1+time*time)
    if(t.side===side)enemy+=points
    else if(t.side)other+=points
    else{
      ally+=points
      if(t.role==='armor'||t.role==='line')shield+=points
      if(t.reach>=3)range+=points
    }
  }
  return {ally,enemy,other,shield,range,ratio:(ally+20)/(enemy+other+20)}
}
// Count the first pair to arrive, and who can accompany them in three
// turns. Travel weights obey the same public terrain costs as the plan.
export function reinforcements(M,f,units,place){
  const arrival=units.map(t=>{
    const eta=Math.max(0,travel(f,t).at(place)-t.reach)/Math.max(1,t.mp)
    return {eta,hp:t.hp,range:t.reach>=3,shield:t.role==='armor'||t.role==='line'}
  }).sort((a,b)=>a.eta-b.eta)
  const near=arrival.filter(t=>t.eta<=3)
  const value=k=>near.filter(t=>!k||t[k]).reduce((s,t)=>s+t.hp,0)
  const at=i=>Math.min(8,arrival[i]?.eta??8)
  return {first:at(0),second:at(1),gap:at(1)-at(0),hp:value(),count:near.length,
    archers:value('range'),line:value('shield')}
}
export function features(M,v,frame,teams,offer){
  const d=M.distance,s=M.v4Visible(v),{zone,action,prior,side,role}=offer
  const main=teams.find(t=>t.side===side)
  const army=frame.units.filter(t=>!t.side&&t.type!=='leader')
  const chief=frame.units.find(t=>!t.side&&t.type==='leader')
  const actor=s.units.find(t=>!t.side&&t.id===action.id)
  if(!main||!actor||!chief||prior.id!==action.id)throw Error('Invalid public deployment')
  const seen=frame.units.filter(t=>t.side===side)
  const rest=teams.filter(t=>t!==main)
  const home=localBalance(M,frame,side,chief,action.id)
  const friends=reinforcements(M,frame,army,zone.meeting)
  const foes=reinforcements(M,frame,seen,zone.meeting)
  const a=localBalance(M,frame,side,prior,action.id),b=localBalance(M,frame,side,action,action.id)
  const cover=p=>{
    const tile=frame.tiles[p.y]?.[p.x]
    if(!tile||tile==='?')throw Error('Unknown destination')
    const u={...actor,x:p.x,y:p.y}
    return M.groundPower(u,tile)+.5*M.evasion(s,u)
  }
  const depth=p=>d(p,zone.home)
  const site=p=>d(p,zone.meeting)
  const shields=p=>army.filter(t=>t.id!==actor.id&&(t.role==='armor'||t.role==='line')&&
    d(t,p)<=3&&site(t)<site(p)).length
  const adjacent=p=>army.filter(t=>t.id!==actor.id&&d(t,p)<=1).length
  const nearest=p=>Math.min(60,...seen.map(t=>d(t,p)-t.reach))
  const aux=rest.reduce((n,t)=>n+t.press,0)
  const x={players:frame.players,duel:+(frame.players===2),trio:+(frame.players===3),
    fog:+!!frame.fog,city:+!!frame.city,leaders:+!!frame.leaders,round:v.round,
    army:army.length,seen:seen.length,reserve:frame.gold,wind:frame.wind,dew:frame.dew,
    lord:chief.hp/chief.maxHp,press:main.press,elsewhere:main.elsewhere,probe:main.probe,
    aux,margin:main.press-aux,nearOther:+rest.some(t=>t.near),danger:home.enemy+home.other,
    anchor:home.ally,guard:home.shield,back:home.ratio,
    offset:d(zone.fixed,zone.meeting),distance:depth(zone.meeting),
    first:friends.first,second:friends.second,isolation:friends.gap,them:foes.second,
    ahead:foes.second-friends.second,pair:+(friends.count>=2&&friends.gap<=1),
    force:friends.hp,help:friends.count,hostile:foes.hp,opposition:foes.count,
    balance:(friends.hp+20)/(foes.hp+20),screens:friends.line,range:friends.archers,
    screen:+(role==='screen'),medic:+(role==='medic'),archer:+(role==='archer'),
    decoy:+(role==='decoy'),striker:+(role==='striker'),
    health:actor.hp,power:M.stats(actor).mp,gain:offer.gain,
    cover:cover(action)-cover(prior),delta:depth(action)-depth(prior),
    advance:site(prior)-site(action),reach:site(action),enemy:nearest(action),
    exposed:nearest(prior)-nearest(action),support:b.ally-a.ally,guardLoss:a.shield-b.shield,
    change:b.ratio-a.ratio,front:shields(action),deltaFront:shields(action)-shields(prior),
    adjacent:adjacent(action),adjacentDelta:adjacent(action)-adjacent(prior)}
  if(!Object.values(x).every(Number.isFinite))throw Error('Invalid deployment vector')
  return x
}
export function estimate(head,x){
  if(Number.isFinite(head))return head
  if(!head?.trees?.length)throw Error('Missing decision trees')
  let total=0
  for(let node of head.trees){
    while(Array.isArray(node)){
      const v=x[node[0]]
      if(!Number.isFinite(v))throw Error('Unknown observation '+node[0])
      node=v<=node[1]?node[2]:node[3]
    }
    if(!Number.isFinite(node))throw Error('Invalid prediction')
    total+=node
  }
  return total/head.trees.length
}
export function act(rule,x){
  const baseline=rule.groups?.[x.players]
  if(!Number.isFinite(baseline)||!Number.isFinite(rule.cut))throw Error('Invalid approval rule')
  const score=baseline+estimate(rule.head,x)
  return score>rule.cut
}
export function beacon(M,ctx,model,observe=()=>{}){
  const history=[]
  let decision=null,proposal,event
  const base=rally(M,{fallback:ctx.fallback,notify:e=>{event=e}},model.intent,p=>{proposal=p})
  return view=>{
    if(decision===null&&view.round<=30){
      history.push(sighting(M,view))
      if(history.length>3)history.shift()
    }
    const driver=base(view)
    return {next(v=view){
      event=null
      proposal=null
      const a=driver.next(v)
      if(!event)return a
      if(event.action!==a)throw Error('Changed public order')
      if(proposal){
        if(event.stage!=='muster'||a!==proposal.action)throw Error('Bad deployment pivot')
        if(decision===null){
          const x=features(M,v,sighting(M,v),intentions(model.intent,history),proposal)
          decision=act(model.rule,x)
          observe({x,accepted:decision,round:v.round,prior:proposal.prior,action:a})
        }
        // The staged driver reserves the original unit by ID, independent
        // of its destination. Veto ALL changes if the commitment was denied.
        if(!decision)event={...event,action:proposal.prior,stage:'deploy'}
      }
      ctx.notify?.(event)
      return event.action
    }}
  }
}
