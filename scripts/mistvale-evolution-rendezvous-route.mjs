// Choose a contact square first. Both teammates work backwards, at their
// own terrain costs, and the second leg is projected AFTER the first move.
// Every real order still goes through the live menu.
import {reverseField} from './mistvale-evolution-rendezvous-field.mjs'
import {matrix} from './mistvale-evolution-role-matrix.mjs'
import {evaluateMatrix} from './mistvale-evolution-role-moves.mjs'
import {landings,place,begin} from './mistvale-evolution-contact-field.mjs'

export function meetingPlan(M,live,original,repeat=null,horizon=4){
  if(live.phase!=='playing'||live.side!==0||original?.kind!=='move')return null
  const s=M.v4Visible(live),d=M.distance
  const known=p=>!s.fog||M.explored(s,p)
  const get=(state,id)=>state.units.find(u=>u.id===id)
  const pos=p=>({x:p.x,y:p.y,z:p.z??0})
  const ready=u=>!!u&&!u.side&&!u.guard&&u.hp>0&&!u.acted&&u.mp>0&&u.type!=='leader'&&known(u)
  const a=get(s,original.id),leader=s.units.find(u=>!u.side&&u.hp>0&&u.type==='leader')
  if(!leader||!ready(a)||!known(original)||repeat&&repeat.a!==a.id)return null
  const z=a.z??0,map=M.mapOf(s),layer=map.layers?.[z]??map
  const {tiles,w,h}=layer
  const terrain=p=>tiles[p.y][p.x]
  const rank=u=>M.stats(u),front=u=>['armor','line'].includes(M.formation(u))
  const opponents=s.units.filter(u=>u.side&&u.hp>0&&known(u)&&(u.z??0)===z)
  const candidates=opponents.filter(u=>!u.guard&&(!repeat||repeat.target===u.id))
  const win=map.rules.victory==='leaders'
  const priority=u=>d(u,a)+1.3*d(u,original)+.12*Math.min(30,u.hp)-(u.type==='leader'?(win?15:5):0)
  const enemy=candidates.sort((u,v)=>priority(u)-priority(v))[0]
  if(!enemy||!repeat&&(d(a,enemy)>Math.min(25,rank(a).mp*horizon+rank(a).reach)||
      d(original,enemy)>=d(a,enemy)||d(a,enemy)<=rank(a).reach))return null
  const team=s.units.filter(u=>ready(u)&&u!==a&&d(a,u)<=rank(u).mp+4&&(!repeat||u.id===repeat.b))
  const pref=t=>d(t,enemy)/rank(t).mp+.16*d(t,a)+(front(t)===front(a)?1:0)-.3*rank(t).reach
  const mates=team.sort((u,v)=>pref(u)-pref(v)).slice(0,2)
  if(!mates.length)return null
  const root=landings(M,s,a.id,{root:true}).filter(p=>!p.special&&!p.hold)
  if(!root.length||!repeat&&!root.some(p=>!d(p,original)))return null
  const unsafe=p=>!known(p)||'wvk'.includes(terrain(p))||M.wildAt?.(s,p)||
    map.loot?.some(q=>!d(p,q))||map.economy?.plots?.some(q=>!d(p,q))
  const cover=(u,p)=>u.transport?0:M.groundPower(u,terrain(p))
  const visible=opponents.map(u=>({u,r:rank(u)}))
  const exposure=(u,p)=>{
    let risk=0
    for(const {u:v,r} of visible){
      const gap=d(v,p)
      if(gap<=r.reach)risk+=3
      else if(gap<=r.mp+r.reach)risk+=1
    }
    return risk*(front(u)?.6:1)
  }
  const teamRank=mate=>({a:front(a),b:front(mate),ranged:rank(a).reach>=2||rank(mate).reach>=2})
  // Two public hypotheses for the opponent: holding position or making
  // one approach. A lead which can already fire is never moved by the forecast.
  const forecasts=[enemy]
  if(d(a,enemy)>a.mp+rank(a).reach){
    const theirTurn=begin(M,s,enemy.side,s.round)
    const approach=landings(M,theirTurn,enemy.id).filter(t=>!t.special&&!t.hold&&!unsafe(t)&&d(a,t)>=2)
      .sort((p,q)=>d(p,a)-d(q,a)||cover(enemy,q)-cover(enemy,p))[0]
    if(approach&&d(approach,a)<d(enemy,a))forecasts.push({...enemy,...pos(approach)})
  }
  function goals(u,target){
    const r=rank(u),k=r.reach,spots=[]
    for(let x=Math.max(0,target.x-k);x<=Math.min(w-1,target.x+k);x++){
      for(let y=Math.max(0,target.y-k);y<=Math.min(h-1,target.y+k);y++){
        const p={x,y,z},gap=d(p,target)
        if(!gap||gap>k||unsafe(p)||M.defensePreview?.(s,u,p)||
            s.units.some(v=>v!==u&&v.hp>0&&!d(v,p)))continue
        const ground=cover(u,p)
        const score=.12*ground-.38*d(u,p)-.52*exposure(u,p)+
          (front(u)?-gap:gap)+(gap>rank(enemy).reach?1.5:0)
        spots.push({p,score})
      }
    }
    return spots.sort((a,b)=>b.score-a.score)
  }
  // Use the actual path to account for a partially spent first turn and
  // rollover. Never assume a new turn can begin in the middle of water.
  function segment(u,route){
    const r=rank(u)
    let spent=0,turn=1,mp=u.mp,over=0
    const stops=[]
    for(let i=0;i<route.length;i++){
      const p=route[i],info=M.terrainInfo(s,p.x,p.y,u,z,r)
      spent+=info.cost
      over+=info.cost
      if(info.transit||M.wildAt?.(s,p))continue
      if(over>mp){
        if(over>r.mp||turn>=horizon)return null
        stops.push(i)
        turn++;mp=r.mp
      }
      mp-=over
      over=0
    }
    return over?null:{turn,spent,stops}
  }
  function legs(state,u,target,options,other){
    const legal=options??landings(M,state,u.id).filter(p=>!p.special)
    const offer=goals(u,target)
    const out=[]
    for(const {p:goal} of offer.slice(0,6)){
      if(other&&(!d(goal,other)||d(goal,other)>3))continue
      const field=reverseField(M,state,u,[goal])
      if(!field)continue
      let best
      for(const p of legal){
        const gap=field.cost(p)
        if(!Number.isFinite(gap)||gap>(horizon-1)*rank(u).mp)continue
        if(!p.hold&&unsafe(p))continue
        const risk=exposure(u,p)
        const score=-gap-.11*p.cost+.056*cover(u,p)-.65*risk
        if(best&&best.score>=score)continue
        const route=field.route(p)
        // Only the order just chosen can be submitted in this turn.
        // The future plan begins with a fresh movement budget.
        const rest=segment({...u,mp:0},route)
        if(!rest)continue
        best={goal,p:pos(p),cost:p.cost,hold:p.hold,risk,score,turn:rest.turn,
          travel:rest.spent+p.cost,route}
      }
      if(best)out.push(best)
      if(out.length===2)break
    }
    return out
  }
  // Matrix reductions for the two participants still see every visible
  // aura, blocker, flanking unit and threat. Exclude neutral encounters.
  function assess(state,b){
    const board=matrix(M,state)
    board.pairs=board.pairs.filter(p=>p.b>0&&(p.a===a.id||p.a===b.id))
    const {features}=evaluateMatrix(board)
    const links=board.pairs.filter(p=>p.b===enemy.id&&p.forward.legal)
    const focus=links.length,damage=Math.min(enemy.hp,links.reduce((n,p)=>n+p.forward.dealt,0))
    const value=features.offense-.85*features.danger+
      (enemy.type==='leader'&&win?1.4:.2)*damage+2*(focus===2)
    return {value,focus,damage,...features}
  }
  const records=[]
  for(const target of forecasts){
    for(const f of legs(s,a,target,root)){
      const after=place(s,a.id,{...f.p,cost:f.cost})
      for(const b of mates){
        const g=legs(after,b,target,null,f.goal)
        for(const t of g){
          if(!d(f.p,t.p)||!d(f.goal,t.goal)||!d(f.goal,t.p)&&t.hold)continue
          const eta=Math.max(f.turn,t.turn),delay=Math.abs(f.turn-t.turn)
          if(delay>1||eta>horizon||eta===1&&target!==enemy)continue
          if(eta>1&&forecasts.some(v=>!d(v,f.goal)||!d(v,t.goal)))continue
          const next=place(after,b.id,{...t.p,hold:t.hold,cost:t.cost})
          const now=assess(next,b)
          let stationary=now,reply=now
          if(eta>1){
            let board=next
            for(let j=1;j<eta;j++)board=begin(M,begin(M,board,enemy.side,board.round),0,board.round+1)
            const future=v=>({...board,units:board.units.map(u=>u.id===a.id?{...u,...f.goal}:
              u.id===b.id?{...u,...t.goal}:u.id===enemy.id?{...u,...pos(v)}:u)})
            stationary=assess(future(enemy),b)
            reply=forecasts.length>1?assess(future(forecasts[1]),b):stationary
          }
          const role=teamRank(b),team=d(f.goal,t.goal)===1
          const payoff=.65*Math.min(stationary.value,reply.value)+.35*Math.max(stationary.value,reply.value)
          const merit=eta===1?now.value:.45*now.value+.84**(eta-1)*payoff
          const score=merit+1.4*team+.7*(role.a!==role.b)+.05*(cover(a,f.goal)+cover(b,t.goal))-
            1.8*delay-1.2*(eta-1)-.45*(f.risk+t.risk)
          if(!Number.isFinite(score))throw Error('Non-finite rendezvous')
          const actions=[{kind:'move',id:a.id,...f.p}]
          if(!t.hold)actions.push({kind:'move',id:b.id,...t.p})
          records.push({actions,score,a:a.id,b:b.id,target:enemy.id,lead:f,mate:t,
            role,eta,delay,team,now,stationary,reply,forecast:pos(target)})
        }
      }
    }
  }
  if(!records.length)return null
  records.sort((x,y)=>y.score-x.score)
  const r=records[0]
  const x={turn:s.round,players:s.gold.length,fog:+!!s.fog,city:+!!map.rules.city,
    limited:+!!M.townLimits(s).actions,leader:+(enemy.type==='leader'),win:+win,enemyHp:enemy.hp,
    distance:d(a,enemy),gap:d(original,enemy),health:a.hp/rank(a).hp,partner:bRatio(r.b),
    alternatives:records.length,legal:root.length,mobile:actionsChanged(),eta:r.eta,delay:r.delay,
    same:+(r.role.a===r.role.b),team:+r.team,orders:r.actions.length,score:r.score,damage:r.now.damage,
    threat:r.now.danger,offense:r.now.offense,reply:r.reply.value,stationary:r.stationary.value,
    risk:r.lead.risk+r.mate.risk,progress:d(a,enemy)-d(r.lead.p,enemy),
    cover:cover(a,r.lead.p)-cover(a,original),support:d(r.lead.p,r.mate.p)}
  function bRatio(id){const u=get(s,id);return u.hp/rank(u).hp}
  function actionsChanged(){return +!!d(original,r.lead.p)}
  return {...r,x}
}
