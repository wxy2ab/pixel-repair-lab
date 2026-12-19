// A single spare move can permanently reveal an approach. The opponent's
// original deployment is public, even when its current units are hidden.
export function installScout(M){
  const previous=M.v1313Turn,carry=M.v1313Carry,local=new WeakMap(),d=M.distance
  M.v1313Carry=(before,after)=>{
    if(after&&local.has(before))local.set(after,local.get(before))
    local.delete(before)
    return carry?.(before,after)
  }
  function scout(s,live,radius){
    const map=M.mapOf(s),goal=map.spawns.find(p=>p.side&&p.type==='leader')
    const chief=s.units.find(u=>!u.side&&u.type==='leader'&&u.hp>0)
    if(!chief||!goal||M.explored(s,goal))return
    const z=chief.z??0,mask=s.fog?.[z],home=d(chief,goal)
    if(!mask||(goal.z??0)!==z)return
    const line=s.units.filter(u=>!u.side&&u!==chief&&u.hp>0&&(u.z??0)===z)
    if(line.length<3)return
    const ready=line.filter(u=>!u.guard&&!u.acted&&!u.hero&&u.mp&&d(chief,u)<=radius&&
      u.hp>=M.stats(u).hp*.75)
    const merit=u=>u.mp+2*M.visionRadius(s,u)-M.stats(u).reach
    ready.sort((u,v)=>merit(v)-merit(u))
    const {w,h}=map.layers[z]
    // Estimate coverage geometrically. Never trace sight rays through
    // unexplored terrain. The engine applies real visibility after moving.
    function coverage(u,p){
      const r=M.visionRadius(s,u,p),cells=[]
      for(let x=Math.max(0,p.x-r);x<=Math.min(w-1,p.x+r);x++){
        for(let y=Math.max(0,p.y-r);y<=Math.min(h-1,p.y+r);y++){
          const i=y*w+x
          if(mask[i]!=='1')continue
          const q={x,y,z}
          if(d(p,q)<=r&&home-d(q,goal)>=d(chief,q)*.5)cells.push(i)
        }
      }
      return cells
    }
    let best=0,action
    for(const u of ready.slice(0,3)){
      const safe=p=>d(chief,p)<=radius&&M.explored(s,p)&&
        !M.wildAt?.(s,p)&&!M.defensePreview?.(s,u,p)
      // The ordinary legal overlay respects occupied cells. Do not ask it
      // for damage previews that could identify a fort beyond the fog.
      const routes=M.moves(live,u.id,false).filter(p=>d(p,goal)<d(u,goal)&&safe(p)&&p.path.every(safe))
      const rank=p=>d(p,goal)-M.visionRadius(s,u,p)+.1*p.cost
      routes.sort((a,b)=>rank(a)-rank(b))
      const cache=new Map()
      for(const p of routes.slice(0,6)){
        const fresh=new Set()
        for(const q of p.path){
          const id=q.y*w+q.x
          if(!cache.has(id))cache.set(id,coverage(u,q))
          for(const i of cache.get(id))fresh.add(i)
        }
        if(fresh.size<4)continue
        const support=Math.min(...line.filter(v=>v!==u).map(v=>d(v,p)))
        const value=fresh.size+home-d(p,goal)-2*Math.max(0,support-3)
        if(value<=best)continue
        best=value
        action={kind:'move',id:u.id,x:p.x,y:p.y,z}
      }
    }
    return action
  }
  M.v1313Turn=(s,model=M.v1313Model,search=true,running)=>{
    const radius=model?.weights?.scout?.radius
    if(!Number.isInteger(radius)||radius<6||radius>12||!s.fog||s.gold.length!==2||
      M.mapOf(s).fog?.mode!=='all')return previous(s,model,search,running)
    if(running&&!running())return Promise.resolve(null)
    const {seat,chapter,round}=s
    const memory=model.memory??local.get(s)??{}
    if(!model.memory)local.set(s,memory)
    let state=memory.scout
    if(!state||seat!==state.seat||chapter!==state.chapter||round<state.round)
      state=memory.scout={seat,chapter,contact:false}
    state.round=round
    const attach=driver=>{
      if(!driver||running&&!running())return null
      let end
      return {...driver,next(live=s){
        if(running&&!running()||live.phase!=='playing'||live.side||
          live.round!==round||live.seat!==seat||live.chapter!==chapter)return null
        const view=state.contact?null:M.v4Visible(live)
        if(view?.units.some(u=>u.side&&u.hp>0))state.contact=true
        if(end)return end
        const a=driver.next(live)
        if(a?.kind!=='end')return a
        end=a
        if(state.contact||state.sent===round)return end
        const move=scout(view,live,radius)
        if(!move)return end
        state.sent=round
        return move
      }}
    }
    const driver=previous(s,model,search,running)
    return running?Promise.resolve(driver).then(attach):attach(driver)
  }
}
