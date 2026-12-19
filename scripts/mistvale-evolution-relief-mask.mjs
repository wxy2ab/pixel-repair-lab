// const P = masked(M, live); local(P, live)
// const start = front(masked(M, firstView), ctx, intent, observe)
// Keep the normal checked wrapper, engine and Shared fallback. Supply a
// public view on each call. No private board or frozen fog is retained.
//
// Only contact-field.landings' projected movement is changed. Real moves
// keep the live legal overlay and landings' existing full-path visibility
// check. A forecast route is never a command. The caller must revalidate
// the actual move on arrival, just as legalCover does after the shot.
export function masked(M,live){
  if(!M||typeof M.moves!=='function'||typeof M.routes!=='function'||typeof M.explored!=='function')
    throw Error('Expected the Mistvale public movement API')
  if(live&&live.side!==0)throw Error('Expected the active observer view')
  function moves(s,id,avoidLoss=false,...args){
    // landings(root:false) inherits the projected units and detaches the
    // config via a non-enumerable own property. root:true passes the actual
    // view. Never infer a projection from an enemy id or a changed seat.
    if(!s.fog||Object.hasOwn(s,'units')||Object.getOwnPropertyDescriptor(s,'config')?.enumerable!==false)
      return M.moves(s,id,avoidLoss,...args)
    const u=s.units.find(t=>t.id===id)
    if(!u||u.side!==s.side||!u.mp||u.acted||u.hp<=0||s.phase!=='playing'||!M.explored(s,u))return []
    const map=M.mapOf(s),z=u.z??0,layer=map.layers?.[z]??map
    const inside=p=>p.x>=0&&p.x<layer.w&&p.y>=0&&p.y<layer.h
    const allowed=p=>{
      if(!inside(p)||!M.explored(s,p))return false
      // Surface water depth depends on neighbouring terrain. Avoid an
      // uncertain crossing rather than ask waterKind about unseen banks.
      if(z===0&&layer.tiles[p.y][p.x]==='w'&&M.neighbors(p.x,p.y,z).some(q=>inside(q)&&!M.explored(s,q)))
        return false
      return true
    }
    const pos=p=>({x:p.x,y:p.y,z:p.z??0})
    const result=[]
    // Use the engine's own occupancy, transit, village, fort and cost
    // rules. Its allowed predicate is checked BEFORE looking up a tile.
    for(const p of M.routes(s,u,null,false,allowed).values()){
      if(!p.cost||!M.canStand(s,p,u)||M.wildAt?.(s,p))continue
      if(avoidLoss&&M.defensePreview?.(s,u,p)?.failed)continue
      const path=[]
      for(let t=p;t.prev;t=t.prev)path.push(pos(t))
      result.push({...pos(p),cost:p.cost,path:path.reverse()})
    }
    return result
  }
  return Object.create(M,{moves:{value:moves,enumerable:true}})
}
