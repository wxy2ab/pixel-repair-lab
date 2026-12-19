// One call per observer turn. Pass its result back only for the same
// observer and game. No driver, hidden board, target lock or cached route.
import {roster} from './mistvale-evolution-duty-roster.mjs'
import {publicField} from './mistvale-evolution-detach-lanes.mjs'
import {travel} from './mistvale-evolution-march-field.mjs'

export function evaluate(M,live,previous=null){
  const s=M.v4Visible(live),map=M.mapOf(s),layer=map.layers?.[0]??map,d=M.distance
  if(s.side!==0)throw Error('Expected active observer view')
  const point=p=>({x:p.x,y:p.y,z:0})
  const round=x=>Math.round(100*x)/100
  const clamp=x=>Math.max(0,Math.min(1,x))
  const known=p=>!s.fog||M.explored(s,p)
  const active=s.units.filter(u=>u.hp>0&&!u.z&&!u.transport&&!u.guard&&known(u))
  const own=active.filter(u=>!u.side),foes=active.filter(u=>u.side>0)
  const units=new Map(active.map(u=>[u.id,u]))
  const rank=new Map(active.map(u=>[u.id,M.stats(u)]))
  const old=previous?.round===s.round-1?previous:null
  const history=active.map(u=>({id:u.id,side:u.side,...point(u)}))
  const prior=new Map((old?.history??[]).map(u=>[u.id,u]))
  const lord=own.find(u=>u.type==='leader')
  const teams=[],zones=[]
  // The mask replaces unknown terrain by impassable mountains before
  // travel/sight. A disconnected route is not evidence of enemy retreat.
  const field=foes.length&&own.length?publicField(M,s):null
  const routes=new Map()
  const path=(a,b)=>{
    if(!routes.has(a.id)){
      const {fly,woods,hills}=rank.get(a.id).mobility??{}
      routes.set(a.id,travel({w:layer.w,h:layer.h,tiles:field.tiles},{...point(a),fly,woods,hills}))
    }
    return routes.get(a.id).path(b)
  }
  const speed=u=>Math.max(1,rank.get(u.id).mp)
  const reach=u=>rank.get(u.id).reach
  const fee=(u,p)=>{
    const tile=field.tiles[p.y][p.x],m=rank.get(u.id).mobility
    return tile==='w'?(m?.fly||m?.water==='aquatic'?1:6):
      tile==='f'?m?.woods??2:tile==='h'?m?.hills??2:1
  }
  // Advance is the observed change in enemy distance to a fixed friendly
  // position. Closing includes friendly movement. Both are in hexes/turn.
  for(let side=1;side<s.gold.length;side++){
    const enemy=foes.filter(u=>u.side===side)
    const team={side,seen:enemy.length,intent:'unknown',advance:0,closing:0,tracked:0,press:0}
    teams.push(team)
    if(!enemy.length||!own.length)continue
    let bestPair=null,urgent=false,firing=false
    for(const b of enemy){
      const q=prior.get(b.id)
      let closest
      for(const a of own){
        const range=d(a,b),fire=range<=reach(b)&&M.sight(s,b,a,field.tiles)
        const score=range-Math.max(reach(b),reach(a))-.2*(speed(a)+speed(b))-
          (a===lord?2:0)-(fire?2:0)
        if(!bestPair||score<bestPair.score)bestPair={a,b,range,score}
        if(a===lord&&range<=reach(b)+speed(b))urgent=true
        if(fire)firing=true
        if(!closest||closest.range>range)closest={a,range}
      }
      const before=prior.get(closest.a.id)
      if(q?.side===side&&before?.side===0){
        team.tracked++
        team.advance+=d(q,before)-d(b,before)
        team.closing+=d(q,before)-closest.range
      }
    }
    team.advance=round(team.advance/Math.max(1,team.tracked))
    team.closing=round(team.closing/Math.max(1,team.tracked))
    team.intent=urgent?'lord':firing?'contact':team.advance>=1?'advance':
      team.advance<=-1?'withdraw':!team.tracked?'observed':'hold'
    // Approximate a meeting corridor. Do not project through unknown
    // passages. Only one terrain field per selected friendly origin.
    const {a,b,range}=bestPair
    const lane=path(a,b)
    const mass=enemy.filter(u=>d(u,b)<=3).length
    team.press=round(clamp(.12+.43*clamp(1-(range-reach(b))/(speed(b)*3))+
      .09*Math.min(3,mass)+.09*Math.max(-2,Math.min(2,team.advance))+
      .12*Number(firing)+.16*Number(urgent)))
    if(!lane.length)continue
    // The two endpoints are forecast simultaneously. They are neither
    // legal moves nor damage predictions. The real moves are checked below.
    let i=0,j=lane.length-1,ours=0,theirs=0
    const advance=(u,v)=>Math.max(1,speed(u)*.6+Math.max(-1,Math.min(2,v)))
    const one=advance(a,team.closing-team.advance),two=advance(b,team.advance)
    while(i+1<j){
      if(d(lane[i],lane[j])<=Math.max(reach(a),reach(b))&&M.sight(s,lane[i],lane[j],field.tiles))break
      const x=ours+fee(a,lane[i+1])/one,y=theirs+fee(b,lane[j-1])/two
      if(x<y){ours=x;i++}else{theirs=y;j--}
    }
    const eta=Math.max(ours,theirs)
    zones.push({side,own:point(lane[i]),foe:point(lane[j]),ally:a.id,enemy:b.id,
      step:1+Math.ceil(eta),score:round(team.press/(1+.22*eta)),length:lane.length-1,
      approaching:team.closing>0,urgent,firing})
  }
  teams.sort((a,b)=>b.press-a.press)
  zones.sort((a,b)=>b.score-a.score)
  const zone=zones[0],chance=zone?.score??0
  const roles=roster(M,s,{zones,chance},old?.roles??[])
  const defending=!!zone&&(zone.urgent||zone.firing||zone.step<=4&&
    (zone.approaching||zone.score>=.35))
  const result={round:s.round,teams,zones,roles,history,defending,strong:false,move:null,deployment:null}
  if(!defending||!lord||s.phase!=='playing')return result
  const dry=p=>field.safe(p)&&!['w','m'].includes(field.tiles[p.y][p.x])
  const eligible=roles.filter(r=>{
    const u=units.get(r.id)
    return u&&u!==lord&&u.mp>0&&!u.acted&&dry(u)&&
      (d(u,zone.own)<=u.mp+4||d(u,lord)<=3&&zone.urgent)
  })
  const priority=r=>r.priority+10*r.screen+6*Number(r.role==='recover')-d(units.get(r.id),zone.own)
  eligible.sort((a,b)=>priority(b)-priority(a))
  const threats=foes.map(b=>{
    const r=rank.get(b.id)
    return {b,range:r.reach,mp:r.mp,physical:Math.max(0,...r.attacks.filter(w=>!w.magic).map(w=>w.reach)),
      damage:Math.max(1,...r.attacks.map(w=>w.damage*w.strikes))}
  })
  let best=null
  for(const r of eligible.slice(0,3)){
    const u=units.get(r.id),partner=units.get(r.partner),friends=own.filter(v=>v!==u)
    const ally=partner&&!partner.side?partner:lord
    const around=threats.filter(t=>d(t.b,u)<=u.mp+t.range+t.mp||d(t.b,ally)<=t.range+t.mp)
    const rear=r.role==='recover'||r.role==='medic'||r.role==='ranged'
    const aim=rear?Math.min(3,Math.max(1,r.reach-1)):0
    function grade(p){
      const tile=field.tiles[p.y][p.x],pos={...u,...point(p)}
      const evasion=M.evasion(s,pos),evade=Math.min(.40,Math.max(.02,evasion/100))
      let risk=0,screens=0,direct=0
      for(const {b,range,mp,damage,physical} of around){
        const gap=d(b,p),line=gap<=range&&M.sight(s,b,p,field.tiles)
        const chance=line?1:gap<=range+mp ? .32 : 0
        if(line)direct++
        risk+=damage*chance*(1-evade)
        if(r.screen&&physical>=2&&d(b,ally)<=physical&&M.sight(s,b,ally,field.tiles)&&
          M.canScreen(b,ally,pos)&&!friends.some(v=>v!==ally&&M.canScreen(b,ally,v)))screens++
      }
      const support=Math.min(3,friends.filter(v=>d(v,p)<=2).length)
      const spacing=d(ally,p)
      const paired=spacing===1&&(r.screen||r.heal>0||rank.get(ally.id).heal>0)
      // Points: 1 per effective evade point; 0.6 per estimated incoming
      // HP avoided; 8 per newly screened physical line (up to 2).
      const defense=round(100*evade-.6*risk+8*Math.min(2,screens))
      const value=defense+support+.9*Number(paired)-.7*Math.max(0,spacing-2)-
        .7*Math.abs(d(p,zone.own)-aim)
      return {tile,evasion,risk:round(risk),direct,screens,paired,support,spacing,defense,value:round(value)}
    }
    const before=grade(u)
    // Use the native route predicate before terrain lookup. Restricted
    // dry, known routes remain legal even if the real board has more cells.
    for(const p of M.routes(s,u,null,false,dry).values()){
      if(!p.cost||p.z||!dry(p)||!M.canStand(s,p,u)||M.wildAt?.(s,p))continue
      const tile=field.tiles[p.y][p.x]
      if(tile==='k'||tile==='v'||M.defensePreview?.(s,u,p))continue
      if(M.lootAt?.(s,p))continue
      const after=grade(p)
      if(after.defense<=before.defense||after.screens<before.screens||after.direct>before.direct||
        after.risk>before.risk+2||after.spacing>Math.max(3,before.spacing))continue
      const score=round(after.value-before.value-.26*p.cost)
      if(score<2||score<=(best?.score??0))continue
      const action={kind:'move',id:r.id,...point(p)}
      best={action,score,role:r.role,partner:ally.id,side:zone.side,cost:p.cost,before,after}
    }
  }
  if(best){
    result.deployment=best
    result.move=best.action
    result.strong=best.score>=5&&best.after.defense-best.before.defense>=4
  }
  return result
}
