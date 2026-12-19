// Installed explicitly by the experiment or embedded in an offline release.
export function installScreen(M){
  const previous=M.v1313Turn
  const front=u=>['line','armor'].includes(M.formation(u))
  function protect(live,min,recruitOnly=false){
    const s=M.v4Visible(live),own=s.units.filter(u=>!u.side&&u.hp>0)
    const chief=own.find(u=>u.type==='leader')
    if(!chief)return
    // An opponent's spent action refreshes on their turn. Only count
    // currently visible, unobstructed shots, once per opposing unit.
    const threats=[]
    for(const foe of s.units){
      if(!foe.side||foe.hp<=0||foe.guard)continue
      const gap=M.distance(foe,chief)
      if(gap<2)continue
      const rank=M.stats(foe)
      if(!M.inReach(s,foe,chief,rank.reach))continue
      const shots=rank.attacks.filter(w=>w.reach>=gap)
      if(!shots.some(w=>!w.magic)||own.some(u=>M.canScreen(foe,chief,u)))continue
      const damage=v=>Math.max(...shots.map(w=>M.expected(M.forecast(v,foe,chief,w).attacker)))
      threats.push({foe,damage,before:damage(s)})
    }
    if(threats.length<min)return
    let pick,covered=0,saved=0,price=Infinity
    function consider(unit,p,action,cost){
      const guard={...unit,x:p.x,y:p.y,z:p.z??0}
      const rays=threats.filter(t=>M.canScreen(t.foe,chief,guard))
      if(rays.length<Math.max(min,covered))return
      const units=action.kind==='move'?s.units.map(u=>u===unit?guard:u):[...s.units,guard]
      const projected={...s,units}
      // An existing defense cap or stronger magical alternative can erase
      // the benefit of screening a particular archer.
      let n=0,gain=0
      for(const t of rays){
        const prevented=t.before-t.damage(projected)
        if(prevented>0){n++;gain+=prevented}
      }
      if(n<min||n<covered||n===covered&&(cost>price||cost===price&&gain<=saved))return
      pick=action;covered=n;saved=gain;price=cost
    }
    const known=p=>!s.fog||M.explored(s,p)
    if(!recruitOnly)for(const u of own){
      if(u===chief||u.guard||u.acted||!u.mp||!front(u))continue
      const gap=M.distance(u,chief)
      // Never clear an occupied adjacent screen to protect a different ray.
      if(gap<=1||gap>u.mp+1)continue
      for(const p of M.moves(live,u.id,true)){
        if(M.distance(p,chief)!==1||!known(p)||s.fog&&!p.path.every(known)||
          M.wildAt?.(s,p)||M.defensePreview?.(s,u,p))continue
        consider(u,p,{kind:'move',id:u.id,x:p.x,y:p.y,z:p.z??0},0)
      }
    }
    if(covered===threats.length)return pick
    const cells=M.recruitCells(s).filter(known)
    if(cells.length)for(const type of M.recruitTypes(s)){
      const unit=M.twilightUnit(s,{type,side:0,id:-1})
      if(!front(unit))continue
      const {cost,hp}=M.stats(unit)
      if(cost>s.gold[0])continue
      for(const p of cells)consider({...unit,hp},p,{kind:'recruit',type,...p},cost)
    }
    return pick
  }
  M.v1313Turn=(s,model=M.v1313Model,search=true,running)=>{
    const min=model?.weights?.screen?.min
    if(!Number.isInteger(min)||min<1||min>6)return previous(s,model,search,running)
    if(running&&!running())return Promise.resolve(null)
    const {round,seat,chapter}=s
    const attach=driver=>{
      if(!driver||running&&!running())return null
      let end,early=!!model.weights.screen.early,spent=false
      return {...driver,next(live=s){
        if(running&&!running()||live.side||live.phase!=='playing'||live.round!==round||
          live.seat!==seat||live.chapter!==chapter)return null
        // Intercept only an immediately affordable recruit before the
        // parent's draft. A move might invalidate its queued openings.
        if(early){
          early=false
          const recruit=protect(live,min,true)
          if(recruit){spent=true;return recruit}
        }
        // A single extra order at most. Never re-enter an exhausted parent.
        if(end)return end
        const a=driver.next(live)
        if(a?.kind!=='end')return a
        end=a
        return spent?end:protect(live,min)??end
      }}
    }
    const base=previous(s,model,search,running)
    return running?Promise.resolve(base).then(attach):attach(base)
  }
}
