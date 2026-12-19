// On the first realistic opportunity before troops disperse, evaluate
// each relative opponent separately. Declining leaves every order to
// the existing player. No archived attack, map key or terminal is needed.
import {observer} from './mistvale-evolution-inlet-tide-sense.mjs'
import {early} from './mistvale-evolution-inlet-tide-strike-early-policy.mjs'
import {distance} from './mistvale-evolution-inlet-tide-field.mjs'

export function price(p,op,spot){
  const near=Math.max(0,1-distance(spot,p.at)/12)
  const immediate=op.target==='lord'&&op.power>=op.hp?1:0
  const odds=.36*p.soon+.36*p.outbound+.22*p.inbound+.06*near-.10*p.other
  const peril=.45*p.lord
  const score=odds-peril+.24*immediate+.08* +(op.ids.length>2)+.06* +op.refill
  return {score,near,peril}
}
export function scan(M,model){
  const look=observer(model)
  let closed=false
  return v=>{
    if(closed||v.round>18||v.round<5)return
    const p=look(M,v)
    if(v.round<6||!p)return
    const op=early(M,v,'approach')??early(M,v,'pressure')
    if(!op)return
    const [x,y]=op.point,spot=[x,y+(x&1)/2]
    const side=op.target==='spawn'?M.mapOf(v).spawns.find(a=>a.side&&a.type==='leader'&&a.x===x&&a.y===y)?.side:
      v.units.find(a=>a.side&&!a.z&&!a.guard&&!a.transport&&a.hp>0&&a.x===x&&a.y===y)?.side
    if(!side||!p[side-1])return
    const e=p[side-1],q=price(e,op,spot)
    const score=q.score-.14*Math.max(0,...p.filter(a=>a!==e).map(a=>a.lord))
    closed=true
    return {round:v.round,op,side,score,admit:score>=.42,threat:e,near:q.near}
  }
}
export function launch(M,ctx,base,record,model,gate=true){
  const decide=scan(M,model)
  return v=>{
    const spot=decide(v)
    if(!spot)return base(v)
    record({stage:'intent',...spot})
    if(gate&&!spot.admit)return base(v)
    let used=false,turn
    return {next(live=v){
      if(!used){
        used=true
        const action=spot.op.action
        ctx.notify({stage:'intent',round:live.round,step:'rally',action})
        return action
      }
      turn??=base(live)
      return turn.next(live)
    }}
  }
}
