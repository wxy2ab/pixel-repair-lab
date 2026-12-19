// Public disposition: how many mobile troops have actually left home,
// how far they have closed, and whether two factions are already close.
export function disposition(M,v){
  const s=M.v4Visible(v),homes=M.mapOf(s).spawns.filter(p=>p.type==='leader'&&!p.z)
  const by=new Map(homes.map(p=>[p.side,p]))
  const units=s.units.filter(u=>u.hp>0&&!u.guard&&!u.z&&!u.transport&&
    (!u.side||!s.fog||M.explored(s,u)))
  const home=by.get(0),own=units.filter(u=>!u.side),others=units.filter(u=>u.side)
  const d=M.distance
  const away=u=>by.has(u.side)?d(u,by.get(u.side)):0
  const marching=xs=>xs.filter(u=>away(u)>5).length
  let front=60,danger=60,remote=60,closing=0,raiders=0
  for(const t of others){
    const r=M.stats(t)
    if(by.has(t.side)){
      const step=d(home,by.get(t.side))-d(home,t)
      closing=Math.max(closing,step)
      if(step>=5)raiders++
    }
    for(const u of own){
      const gap=d(u,t),a=M.stats(u)
      front=Math.min(front,gap)
      danger=Math.min(danger,(gap-Math.max(r.reach,a.reach))/Math.max(1,r.mp+a.mp))
    }
    for(const u of others)if(t.side!==u.side)remote=Math.min(remote,d(u,t))
  }
  return {out:marching(own),enemyOut:marching(others),behind:own.filter(t=>away(t)<=3).length,
    farthest:Math.max(0,...own.map(away)),front,danger:Number(danger.toFixed(5)),remote,closing,raiders}
}
