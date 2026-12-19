// Compare a stationary public attack to move-then-attack lines available
// to the same unit. No fog discovery, allied clearing or purchases.
import {place} from './mistvale-evolution-contact-field.mjs'
export function reachable(M,live){
  const s=M.v4Visible(live)
  const active=t=>!t.transport&&!t.guard&&!t.z&&t.hp>0
  const allies=s.units.filter(t=>!t.side&&active(t))
  if(!allies.some(t=>t.type==='leader'))return null
  const enemies=s.units.filter(t=>t.side&&active(t))
  const known=p=>!p.z&&(!s.fog||M.explored(s,p))
  const fixed=[],mobile=[]
  for(const u of allies){
    if(u.acted)continue
    const weapons=M.stats(u).attacks
    const radius=Math.max(0,...weapons.map(w=>w.reach))
    const targets=enemies.filter(t=>M.distance(u,t)<=radius+u.mp)
    if(!targets.length)continue
    const best=new Map()
    function consider(state,p,move){
      for(const t of targets){
        const gap=M.distance(p,t)
        if(gap>radius)continue
        for(const [attack,w] of weapons.entries()){
          if(w.reach<gap)continue
          const action={id:u.id,kind:'attack',target:t.id,attack}
          const x=M.v1311Exchange(state,action)
          if(!x)continue
          const record={id:u.id,target:t.id,x:p.x,y:p.y,move,attack,
            gain:x.dealt-x.taken,score:x.score,loss:x.loss,kill:x.kill,reach:w.reach}
          if(!Object.values(record).every(y=>typeof y!=='number'||Number.isFinite(y)))throw Error('Invalid projection')
          if(!best.has(t.id)||best.get(t.id).score<x.score)best.set(t.id,record)
        }
      }
    }
    consider(s,u,false)
    fixed.push(...best.values())
    if(u.mp)for(const p of M.moves(live,u.id,false)){
      if(!known(p)||!p.path.every(known)||!p.cost||p.cost>u.mp)continue
      if(targets.every(t=>M.distance(t,p)>radius))continue
      if(M.wildAt?.(s,p)||M.defensePreview?.(s,u,p))continue
      consider(place(s,u.id,p),p,true)
    }
    mobile.push(...best.values())
  }
  return {fixed,mobile}
}
