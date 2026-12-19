// Compare two actual legal paths. Protect both a queued shot and the
// option to move a second time. The mobility cost is supplied by M.moves.
import {frame,measure,same} from './mistvale-evolution-inlet-lance-merlin-field.mjs'
import {extras} from './mistvale-evolution-inlet-lance-merlin-cost-view.mjs'
import {predict} from './mistvale-evolution-inlet-lance-merlin-joint.mjs'

export function value(unit,a,z,delta){
  const p=a.y,q=z.y
  const risk=(p.fall-q.fall)*1.4+.72*(p.lost3-q.lost3)+.5*(p.ambushed-q.ambushed)
  const fire=.88*(q.fire3-p.fire3)+.38*(q.stationary-p.stationary)+.32*(q.later-p.later)
  const threat=(q.contact3-p.contact3)*.16+(q.contact5-p.contact5)*.08
  const support=.03*(Math.min(2,z.a.frontage)-Math.min(2,a.a.frontage))+
    .045*(Math.min(1,z.a.screen)-Math.min(1,a.a.screen))+
    .04*(Math.min(1,z.a.healNear/5)-Math.min(1,a.a.healNear/5))
  const ground=.046*(z.a.ground-a.a.ground)/15
  const delay=.02*delta+.055*Math.max(0,z.a.gap-a.a.gap)
  if(z.mp<a.mp&&p.repeat>.3&&p.later>q.later+.02)return null
  if(p.fire3>q.fire3+.075||q.fall>p.fall+.045||q.lost3>p.lost3+.10||
    z.a.immediate>a.a.immediate||z.a.screen<a.a.screen)return null
  const score=risk*(unit.chief?1.45:unit.heal?1.2:1)+fire+threat+support+ground-delay
  return {score,risk,fire,support,ground,delay}
}
export function targets(M,v,a){
  const u=v.units.find(t=>!t.side&&t.id===a.id),known=t=>!v.fog||M.explored(v,t)
  if(!u||u.acted||!u.mp||u.z||u.guard||u.transport||!known(a))return true
  const reach=M.stats(u).reach
  return v.units.some(t=>t.side>0&&!t.z&&!t.guard&&!t.transport&&t.hp>0&&known(t)&&
    (M.distance(t,u)<=reach||M.distance(t,a)<=reach))
}
export function shift(M,v,a,net,old){
  if(a.kind!=='move'||a.z||targets(M,v,a))return
  const b=frame(M,v,old),unit=b?.us.find(t=>t.u.id===a.id)
  if(!unit||!b.them.length||b.nearest(a)>18)return
  const {u}=unit,menu=M.moves(v,a.id,false),p=menu.find(t=>same(t,a))
  const {map,ground}=b
  function proposal(t){
    if(!t||t.z||t.cost<=0||t.cost>u.mp||ground(t)==='?'||!t.path?.length||
       !t.path.every(q=>ground(q)!=='?')||'vk'.includes(ground(t))||
       M.wildAt?.(v,t)||M.defensePreview?.(v,u,t)||map.treasure&&same(t,map.treasure)||
       [map.loot,map.economy?.plots,map.economy?.sources,v.eco?.caches].some(list=>list?.some(x=>same(x,t))))return
    const f=measure(b,unit,t)
    if(!f)return
    return {a:f,mp:u.mp-t.cost,y:predict(net,f.x.concat(extras(M,v,u,t)))}
  }
  const base=proposal(p)
  if(!base||base.a.shot||!base.a.three||base.y.contact5<.35)return
  let best
  for(const t of menu){
    const delta=b.d(t,p)
    if(!delta||delta>2||t.z||b.nearest(t)>base.a.gap+1||Math.abs(t.cost-p.cost)>1)continue
    const next=proposal(t)
    if(!next)continue
    const comparison=value(unit,base,next,delta)
    if(!comparison||comparison.score<.07||comparison.score<=(best?.score??0))continue
    best={...comparison,action:{kind:'move',id:u.id,x:t.x,y:t.y,z:0},
      before:base.y,after:next.y,mpBefore:base.mp,mpAfter:next.mp}
  }
  return best
}
