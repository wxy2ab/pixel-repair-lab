// Conditional threat, not a claim about private inventory. P is
// masked(visible(M)), s is the active player's already visible board.
// Keep the browser dependency list small and serializable.
import {begin,landings,place} from './mistvale-evolution-contact-field.mjs'
import {publicField} from './mistvale-evolution-detach-lanes.mjs'
import {barrage} from './mistvale-evolution-cairn-damage.mjs'

export function warning(P,s){
  const threats=[],none={risk:0,threats}
  if(s.side||s.phase!=='playing')return none
  const ground=u=>u.hp>0&&!u.z&&!u.guard&&!u.transport
  const boss=s.units.find(u=>!u.side&&u.type==='leader'&&ground(u))
  if(!boss)return none
  const field=publicField(P,s),d=P.distance
  if(!field.safe(boss))return none
  const budget=2,horns=1,shooters=[]
  for(const u of s.units){
    if(!u.side||!ground(u)||!field.safe(u))continue
    const r=P.stats(u),gap=d(u,boss)
    if(r.reach<2||gap>(1+budget)*r.mp+r.reach)continue
    const power=Math.max(...r.attacks.map((w,i)=>(w.damage+2)*(w.strikes+Number(!i&&!u.training?.skill))))
    const priority=power-.4*gap
    shooters.push({u,r,priority})
  }
  if(!shooters.length)return none
  // begin and place copy enumerable fields. Omit the observer's inventory
  // even from those shallow copies. Never rotate private possessions.
  const fields=Object.getOwnPropertyDescriptors(s)
  delete fields.bag
  const view=Object.create(Object.getPrototypeOf(s),fields)
  const seat=fields.seat?.value??0
  const start=new Map()
  const prefer=(a,b)=>b.kill-a.kill||b.dealt-a.dealt||a.loss-b.loss||a.refills-b.refills
  for(const {u,r} of shooters.sort((a,b)=>b.priority-a.priority).slice(0,3)){
    const {id,side}=u
    const turn=s.round+Number(seat+side>=s.gold.length)
    if(!start.has(side))start.set(side,begin(P,view,side,turn))
    let beam=[start.get(side)],best
    const seen=new Set()
    // Two approach cells per layer. Stop at the first layer that can
    // fire. Each hypothetical refill follows a real nonzero-cost route.
    for(let refills=0;refills<=budget&&beam.length;refills++){
      const advance=[],shots=[]
      for(const board of beam){
        for(const p of landings(P,board,id)){
          if(p.z||p.special||!field.safe(p))continue
          const key=p.x+'/'+p.y
          if(seen.has(key))continue
          seen.add(key)
          const gap=d(p,boss)
          if(gap<=r.reach&&P.sight(board,p,boss,field.tiles)){
            const moved=place(board,id,p),i=moved.units.findIndex(t=>t.id===id)
            // Travel with the currently worn equipment. Swap only at the
            // firing cell, clamp HP/MP, respect skill and tonic slots.
            const a=moved.units[i]={...moved.units[i],gear:'prism'}
            if(!a.tonic)a.tonic={item:'hawkbrew',until:turn+1}
            if(!a.training?.skill)a.training={...a.training,skill:'flurry'}
            const rank=P.stats(a),b=moved.units.find(t=>t.id===boss.id)
            a.hp=Math.min(a.hp,rank.hp)
            a.mp=Math.min(a.mp,rank.mp)
            for(const [attack,w] of rank.attacks.entries()){
              if(w.reach<gap)continue
              const f=P.forecast(moved,a,b,w)
              const score=P.expected(f.attacker)-.12*P.expected(f.defender)
              shots.push({moved,a,b,attack,score})
            }
          }else if(!p.hold&&gap<=(budget-refills)*r.mp+r.reach){
            advance.push({board,p,gap})
          }
        }
      }
      if(shots.length){
        for(const {moved,a,b,attack} of shots.sort((a,b)=>b.score-a.score).slice(0,2)){
          const odds=barrage(P,moved,a,b,attack,horns)
          const entry={id,side,x:a.x,y:a.y,attack,refills,horns,...odds}
          if(!best||prefer(entry,best)<0)best=entry
        }
        break
      }
      beam=advance.sort((a,b)=>a.gap-b.gap).slice(0,2).map(({board,p})=>{
        const next=place(board,id,p)
        next.units.find(t=>t.id===id).mp=r.mp
        return next
      })
    }
    if(best)threats.push(best)
  }
  threats.sort(prefer)
  return {risk:threats[0]?.kill??0,threats}
}
