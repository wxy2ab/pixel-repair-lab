// Shared by the simulator and the offline browser policy. Preserve the
// selected strike and compare only places its actor can reach this turn.
export function installPosition(M){
  const previous=M.v1313Turn,d=M.distance
  function improve(s,u,a,margin){
    const v=s.units.find(t=>t.id===a.target)
    if(!v?.side||v.guard||v.hp<=0)return
    const rank=M.stats(u),w=rank.attacks[a.attack]
    if(!w)return
    const before=M.v1311Exchange(s,a)
    if(!before)return

    // The exchange accounts for the target's response. Do not add exposure
    // to other visible enemies that could attack without moving next turn.
    const others=[]
    for(const f of s.units){
      if(!f.side||f===v||f.guard||f.hp<=0)continue
      const reach=M.stats(f).reach
      if(d(f,u)<=reach+u.mp)others.push({f,reach})
    }
    const pressure=p=>others.reduce((n,{f,reach})=>n+Number(M.inReach(s,f,p,reach)),0)
    const current=pressure(u),map=M.mapOf(s)
    const safe=p=>(!s.fog||M.explored(s,p))&&!M.wildAt?.(s,p)&&!M.defensePreview?.(s,u,p)
    const cells=[]
    for(const p of M.moves(s,u.id,true)){
      const gap=d(p,v)
      if(gap>w.reach||!safe(p)||!p.path.every(safe)||!M.inReach(s,p,v,w.reach))continue
      const danger=pressure(p)
      if(danger>current)continue
      const cover=M.terrainInfo(s,p.x,p.y,u,p.z??0,rank).defense
      const layer=map.layers?.[p.z??0]??map
      const hill=gap>=2&&layer.tiles[p.y][p.x]==='h'
      cells.push({p,gap,value:cover+12*hill-2*p.cost-8*danger})
    }
    // Reserve one candidate per distance before trying other angles. This
    // keeps shots outside retaliation range even when closer cover is good.
    cells.sort((a,b)=>b.value-a.value)
    const distances=new Set(),first=[],rest=[]
    for(const {p,gap} of cells){
      if(distances.has(gap))rest.push(p)
      else{distances.add(gap);first.push(p)}
    }
    let best,score=before.score+margin
    for(const p of first.concat(rest).slice(0,8)){
      const from={...u,x:p.x,y:p.y,z:p.z??0,mp:u.mp-p.cost}
      const view={...s,units:s.units.map(t=>t===u?from:t)}
      const after=M.v1311Exchange(view,a)
      if(!after||after.kill<before.kill||after.loss>before.loss||after.score<=score)continue
      score=after.score
      best={kind:'move',id:a.id,x:p.x,y:p.y,z:p.z??0}
    }
    return best
  }
  M.v1313Turn=(s,model=M.v1313Model,search=true,running)=>{
    const margin=model?.weights?.position?.margin
    if(!Number.isFinite(margin)||margin<0)return previous(s,model,search,running)
    if(running&&!running())return Promise.resolve(null)
    const {round,seat,chapter}=s
    const attach=driver=>{
      if(!driver||running&&!running())return null
      // Limit the number of path searches even in battles with large armies.
      let remaining=6,pending
      return {...driver,next(live=s){
        if(running&&!running()||live.side||live.phase!=='playing'||live.round!==round||
          live.seat!==seat||live.chapter!==chapter)return null
        if(pending){
          const a=pending
          pending=null
          if(M.v1311Exchange(M.v4Visible(live),a))return a
        }
        const a=driver.next(live)
        if(!remaining||a?.kind!=='attack'||!Number.isInteger(a.attack))return a
        const view=M.v4Visible(live),u=view.units.find(t=>t.id===a.id)
        if(!u||u.side||u.type==='leader'||u.acted||u.guard||u.hp<=0||!u.mp)return a
        remaining--
        const move=improve(view,u,a,margin)
        if(!move)return a
        pending=a
        remaining=0
        return move
      }}
    }
    const driver=previous(s,model,search,running)
    return running?Promise.resolve(driver).then(attach):attach(driver)
  }
}
