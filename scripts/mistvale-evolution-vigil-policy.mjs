import {field} from './mistvale-evolution-vigil-field.mjs'

const ready=u=>!u.guard&&!u.transport&&!u.acted&&u.mp>0
function routes(M,live,f,u){
  const safe=p=>(p.z??0)===f.z&&f.known(p)&&!M.defensePreview?.(f.s,u,p)&&!M.wildAt?.(f.s,p)
  return M.moves(live,u.id,false).filter(p=>p.cost<=u.mp&&safe(p)&&f.tile(p)!=='w'&&p.path.every(safe))
}

// Take a screen only in a threatened direction. An adjacent healer
// provides regeneration next turn, not immediate HP. Protect the final
// recruitment site and do not drag an existing escort to another side.
export function escort(M,live,f){
  const {s,x,chief,friends,guards,dangers,d,tile,shielded}=f
  const open=dangers.filter(t=>!shielded(t))
  if(!open.length||guards.length>=2)return
  const slots=tile(chief)==='k'?M.recruitCells(s):[]
  const heal=Math.max(tile(chief)==='k'?5:tile(chief)==='v'?8:0,
    ...friends.filter(t=>d(t,chief)===1).map(t=>M.stats(t).heal??0))
  let best=1.2,pick
  for(const u of friends){
    if(u===chief||!ready(u)||d(u,chief)<=1||d(u,chief)>u.mp+1)continue
    const r=M.stats(u),screen=['line','armor'].includes(M.formation(u))
    const regen=Math.max(0,(r.heal??0)-heal)
    if(!screen&&(!regen||!guards.length)||u.hp<r.hp*.55)continue
    for(const p of routes(M,live,f,u)){
      if(d(p,chief)!==1||tile(p)==='k'||slots.length===1&&!d(p,slots[0]))continue
      const guard={...u,x:p.x,y:p.y,z:f.z}
      let value=0
      for(const t of open){
        if(screen&&t.physical&&M.canScreen(t.from,chief,guard))value+=t.power*.25
        else if(screen&&t.gap===1&&!d(t.from,p))value+=t.power*.38
        else if(screen&&d(p,t.source)<d(chief,t.source))value+=t.power*.09
        else if(!screen&&d(p,t.source)<=d(chief,t.source))value-=t.power*.3
      }
      const reserve=regen*Math.min(.5,x.pressure/Math.max(1,chief.hp))
      if(!value&&!reserve)continue
      value+=reserve+.03*M.groundPower(u,tile(p))-.18*p.cost
      if(value<=best)continue
      best=value
      pick={stage:screen?'escort':'medic',action:f.move(u,p)}
    }
  }
  return pick
}

function care(M,f){
  const {s,x,chief,friends,d}=f,missing=M.stats(chief).hp-chief.hp
  let best=4,pick
  for(const u of friends){
    if(u===chief||u.acted||u.guard||d(u,chief)>3)continue
    for(const skill of M.abilities(u)){
      const heal=M.skills[skill].kind==='heal'
      if(heal?missing<6:skill!=='ward'||x.pressure<chief.hp*.4)continue
      // Only cast across explored cells. Skill preview verifies the
      // target, current SP, line of sight and nonstacking status effects.
      if(s.fog&&d(u,chief)>1&&!f.clear(u,chief))continue
      const preview=M.skillPreview(s,u.id,skill,chief.id)
      if(!preview||preview.selfCost)continue
      const score=heal?preview.amount:Math.min(15,x.pressure*.20)
      if(!(score>best))continue
      best=score
      pick={stage:heal?'heal':'rune',action:{kind:'skill',id:u.id,target:chief.id,skill}}
    }
  }
  return pick
}
function command(M,f){
  const {chief,s,x}=f,pool=s.commands?.[0]
  if(!pool||pool.used||pool.points<2||chief.order)return
  const injured=chief.hp+12<=M.stats(chief).hp
  const order=injured&&pool.points>=3&&x.pressure<55?'heal':'ward'
  return {stage:order==='ward'?'ward':'rally',action:{kind:'order',id:chief.id,order}}
}
function supply(M,f,craft){
  const {chief,s,x}=f
  if(M.stats(chief).hp-chief.hp<10)return
  if(M.usable(s,chief,'potion'))return {stage:'potion',action:{kind:'use',id:chief.id,item:'potion'}}
  if(!craft||!s.eco||x.pressure<chief.hp*.4)return
  const action={kind:'economy',op:'craft',type:'potion'}
  if(M.economy.quote(s,action))return {stage:'brew',action}
}

// Escape at turn end only. The chief has already had the chance to
// recruit, fight or spend a promotion. Do not rely on a post-attack move.
function refuge(M,live,f){
  const {chief,x,d,tile,friends,dangers}=f
  if(!ready(chief)||x.near<1||x.pressure<chief.hp*.78)return
  const keep=tile(chief)==='k'
  let best=x.pressure*.53-(keep?8:0),pick
  for(const p of routes(M,live,f,chief)){
    const allies=friends.filter(t=>t!==chief&&d(p,t)<=1)
    let risk=0
    for(const t of dangers){
      const delta=d(p,t.source)-d(chief,t.source)
      const block=t.physical&&allies.some(g=>M.canScreen(t.source,{...chief,x:p.x,y:p.y},g))
      risk+=t.power*Math.max(.10,1-delta*.22)*(block?.75:1)
    }
    risk+=(allies.length?0:5)+.7*p.cost-.08*M.groundPower(chief,tile(p))
    if(risk>=best)continue
    best=risk
    pick={stage:'refuge',action:f.move(chief,p)}
  }
  return pick
}

// Two passes with a fresh observation after each issued order. Never
// resume an interrupted base queue. Only return to planning after its end.
export function vigil(M,ctx){
  let opening=true
  return live=>{
    const {round,seat}=live
    const start=field(M,live)
    const needed=f=>f&&(f.x.pressure>=f.chief.hp*.30||
      f.x.supply&&f.x.extended&&!f.guards.length||f.x.leaders&&f.x.pressure>=7)
    if(!needed(start))return ctx.fallback(live)
    const plan=[
      v=>escort(M,v.live,v.f),v=>care(M,v.f),v=>command(M,v.f),
      v=>refuge(M,v.live,v.f),v=>supply(M,v.f,true),v=>supply(M,v.f,false),
      v=>escort(M,v.live,v.f)
    ]
    let driver,end,step=0,prior=start,escorted=false
    return {next(v=live){
      if(v.phase!=='playing'||v.side||v.seat!==seat||v.round!==round)return null
      while(step<plan.length){
        if(step===3&&!end){
          driver??=ctx.fallback(v)
          const action=driver.next(v)
          if(action?.kind!=='end')return action
          end=action
          prior=null
        }
        const i=step++
        if(i===6&&escorted)continue
        const f=prior??field(M,v)
        prior=f
        if(!needed(f))continue
        const t=plan[i]({live:v,f})
        if(!t)continue
        if(i===0)escorted=true
        // Do not consume a second potion on the same order sequence.
        if(t.stage==='potion')step=6
        ctx.notify?.({...t,x:f.x,opening,round})
        opening=false
        prior=null
        return t.action
      }
      return end
    }}
  }
}
