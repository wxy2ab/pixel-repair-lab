// Public controller only. In a duel an ordinary attack cannot move the
// defender out of sight. Check its square again on the very next decision.
function duel(s){
  const c=s.config
  return c?.sides===2&&c.mode==='city'&&c.victory==='leaders'&&
    ['trade','beacon','either'].includes(c.project)&&s.side===0&&s.phase==='playing'
}
function seen(M,s,p){return !s.fog||M.explored(s,p)}
function hostile(u){return u.side===1&&u.hp>0&&!u.guard}
function witness(M,s,a){
  if(a?.kind!=='attack')return
  const t=s.units.find(u=>u.id===a.target&&u.type==='leader'&&hostile(u))
  if(t&&seen(M,s,t))return {id:t.id,x:t.x,y:t.y,z:t.z??0,round:s.round}
}

// Only take over once the settlement meets its building goal and every
// remaining project stage has its prerequisite. This avoids deadlocking
// a town that still needs a market upgrade, a sanctum or another site.
export function finishOrder(M,s){
  if(!duel(s)||!s.eco?.projects||!s.units.some(u=>u.side===0&&u.hp>0&&u.type==='leader')||
    s.units.some(hostile))return
  const rules=M.mapOf(s).rules,E=M.economy,level=M.projectLevel(s,0)
  if(!rules.city||rules.project!==s.config.project||level>=3||M.ecoCount(s,0)<rules.buildings)return
  const stock=M.ecoStock(s,0),route=s.eco.projects[0]?.type
  const options=route?[route]:rules.project==='either'?['trade','beacon']:[rules.project]
  let choice
  for(const type of options){
    const stages=M.projects[type].stages.slice(level)
    if(!stages.every((_,i)=>E.projectReady(s,0,type,level+i)))continue
    const total={}
    for(const {cost} of stages)for(const [k,n] of Object.entries(cost))total[k]=(total[k]??0)+n
    const missing=Object.entries(total).map(([k,n])=>[k,n-stock[k]]).filter(([,n])=>n>0)
    const loads=missing.reduce((t,[,n])=>t+Math.ceil(n/5),0)
    const ready=Object.entries(stages[0].cost).every(([k,n])=>stock[k]>=n)
    const score=loads*2+Number(!ready)
    if(!choice||score<choice.score)choice={type,score,total,cost:stages[0].cost,missing}
  }
  if(!choice)return
  const {type,total,cost,missing}=choice,wait={kind:'end'}
  const build={kind:'economy',op:'project',type}
  if(E.quote(s,build))return build
  if(!missing.length||M.townBlocked(s,'trade'))return wait
  // Buy in legal lots, covering the immediate stage first. When only
  // the project quota is spent, provision the later stages this turn.
  const urgent=k=>Math.max(0,(cost[k]??0)-stock[k])
  missing.sort(([a,x],[b,y])=>urgent(b)-urgent(a)||y-x)
  for(const [type,n] of missing)for(const amount of [5,3,1]){
    if(amount>(n<=1?1:n<=3?3:5))continue
    const buy={kind:'economy',op:'buy',type,amount}
    if(E.quote(s,buy))return buy
  }
  // Protect the full bill. Selling a reserved material can otherwise
  // generate endless buy/sell cycles in a low-income town.
  for(const amount of [5,3,1])for(const [type,n] of Object.entries(stock)){
    if(n-(total[type]??0)<amount)continue
    const sell={kind:'economy',op:'sell',type,amount}
    if(E.quote(s,sell)?.gold>0)return sell
  }
  return wait
}

export function finish(build){
  return (M,ctx,base,record)=>{
    const original=build(M,ctx,base,record)
    let cleared=false
    return live=>{
      if(!duel(live))return original(live)
      let turn,pending
      return {next(s=live){
        if(s.units.some(hostile))cleared=false
        else if(!s.fog||pending&&pending.round===s.round&&seen(M,s,pending)&&
          !s.units.some(u=>u.id===pending.id&&u.hp>0))cleared=true
        pending=undefined
        const action=cleared&&finishOrder(M,s)
        if(action){
          ctx.notify({stage:'sortie-finish',round:s.round,action,before:M.projectLevel(s,0)})
          return action
        }
        turn??=original(s)
        const a=turn.next(s)
        pending=witness(M,s,a)
        return a
      }}
    }
  }
}
