// A synchronous turn decorator for both the arena and a standalone page.
// Spend only actions the underlying driver was about to abandon. All
// forecasts are geometric estimates on the acting player's visible board.
export function support(M,previous,live,model,observe){
  const base=previous(live,model)
  if(!base)return base
  const {round,chapter,seat}=live
  const fired=new Set(),spent=new Set()
  const allowQuiet=model?.weights?.support?.quiet!==false
  let end,done=false

  function offer(s){
    if(M.mapOf(s).limit<=round)return
    const friends=[],enemies=[]
    for(const u of s.units){
      if(u.hp<=0||u.guard)continue
      const r=M.stats(u)
      const power=Math.max(0,...r.attacks.map(a=>a.damage*a.strikes))
      const ally={u,r,power}
      if(u.side)enemies.push(ally)
      else friends.push(ally)
    }
    const quiet=enemies.length===0
    if(friends.length<2||quiet&&(!allowQuiet||spent.size))return
    // A unit that already fired can still receive a two-turn buff. It
    // will defend during the enemy turns and may attack on the next turn.
    for(const f of friends){
      let pressure=0,opportunity=0
      for(const e of enemies){
        const d=M.distance(f.u,e.u)
        if(d<=e.r.reach+e.r.mp)pressure+=e.power*(d<=e.r.reach?1:.45)
        if(d<=f.r.reach+f.r.mp){
          const ready=d<=f.r.reach?1:.55
          opportunity=Math.max(opportunity,ready*(e.u.type==='leader'?1.5:1))
        }
      }
      f.risk=Math.min(2,pressure/f.u.hp)
      f.offense=opportunity*(fired.has(f.u.id)?1.45:1)
    }
    let best=0,pick
    for(const {u} of friends){
      if(u.acted||spent.has(u.id))continue
      const sp=M.skillPoints(u)
      const learning=(u.type==='leader'||!!u.hero)&&(u.hero?.level??1)<25
      // A quiet cast earns hero XP. Limit it to a full pool and a cheap
      // spell. There is at least one point of regeneration per turn.
      if(quiet&&(!learning||sp!==M.skillCap(u)))continue
      for(const skill of M.abilities(u)){
        const info=M.skills[skill]
        if(info.kind!=='buff'||info.enemy||info.duration<2)continue
        const cost=M.skillCost(skill)
        if(sp<cost||quiet&&cost>2)continue
        const defense=info.stat==='guard'||info.stat==='evade'
        if(!defense&&info.stat!=='accuracy'&&info.stat!=='damage')continue
        for(const f of friends){
          const v=f.u
          if(u===v||M.distance(u,v)>info.reach)continue
          const protect=defense&&v.type==='leader'&&f.risk>=.5
          // Reserve a three-point cast for the next turn after regeneration,
          // except for a commander currently at risk.
          if(sp-cost<2&&!protect)continue
          let value
          if(quiet)value=defense?(v.type==='leader'?3:1):1+f.power/30
          else if(defense){
            if(!f.risk)continue
            value=(.35+f.risk)*(v.type==='leader'?18:v.hero?10:7)
          }else{
            if(!f.offense)continue
            value=f.offense*f.power*.25/(1+.6*f.risk)
          }
          value*=info.power/20
          value+=Number(learning)-.5*(cost-2)
          if(value<=best)continue
          const preview=M.skillPreview(s,u.id,skill,v.id)
          if(!preview||preview.until<=round+1||preview.selfCost)continue
          best=value
          pick={round,quiet,action:{kind:'skill',id:u.id,skill,target:v.id}}
        }
      }
    }
    return pick
  }

  return {...base,next(v=live){
    if(v.phase!=='playing'||v.side||v.round!==round||v.seat!==seat||v.chapter!==chapter)return null
    if(!end){
      const action=base.next(v)
      if(action?.kind==='attack')fired.add(action.id)
      if(action?.kind!=='end')return action
      end=action
    }
    if(done||spent.size>=2)return end
    const pick=offer(M.v4Visible(v))
    if(!pick){done=true;return end}
    const {action}=pick
    spent.add(action.id)
    observe?.({round,quiet:pick.quiet,action:{...action}})
    return action
  }}
}
