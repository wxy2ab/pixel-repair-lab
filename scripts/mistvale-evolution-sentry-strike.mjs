// Estimate guard opportunity cost before choosing the firing hex. Evaluate
// the old guard's best legal attack from anywhere it can reach against
// the best attack while holding the proposed front. Both use only the
// current public board. Never assume the original target survives.
import {landings,place} from './mistvale-evolution-contact-field.mjs'
import {staged} from './mistvale-evolution-maneuver-stage.mjs'
import {windowOf,sentry} from './mistvale-evolution-sentry-policy.mjs'

const same=(p,q)=>p.x===q.x&&p.y===q.y&&(p.z??0)===(q.z??0)
function project(M,s,id,action){
  if(action.kind==='attack')return s
  const p=landings(M,s,id).find(t=>!t.special&&!t.z&&same(t,action))
  if(!p)return
  return place(s,id,p)
}
export function firepower(M,board,guard,pick,land){
  const g=board.units.find(t=>t.id===guard)
  const enemies=board.units.filter(t=>t.side>0&&t.hp>0&&!t.guard&&!t.z&&!t.transport&&
    (!board.fog||M.explored(board,t)))
  const map=M.mapOf(board),tiles=(map.layers?.[0]??map).tiles
  const mask=board.fog?tiles.map((row,y)=>Array.from(row,(t,x)=>M.explored(board,{x,y,z:0})?t:'m')):tiles
  const w=M.stats(g)
  let best=0,available=false,target=null
  for(const p of land){
    if(p.special||p.z)continue
    const at=p.hold?board:place(board,g.id,p)
    const actor=at.units.find(t=>t.id===guard)
    for(const e of enemies){
      if(M.distance(e,actor)>w.reach||!M.sight(board,actor,e,mask))continue
      const remaining=e.id===pick.attack.target?1-pick.x.kill:1
      if(remaining<.05)continue
      for(const i of w.attacks.keys()){
        const shot=M.preview(at,guard,e.id,i)
        if(!shot)continue
        available=true
        const r=M.exchangeOdds(actor,e,shot)
        const score=remaining*(r.dealt+.8*15*r.kill-.75*r.taken-18*r.loss)
        if(!Number.isFinite(score))throw Error('Invalid cost')
        if(score>best){best=score;target=e.id}
      }
    }
  }
  return {available,best,target}
}
export function preservation(M,view,pick){
  const id=pick.attack.id,guard=pick.guard.id,s=M.v4Visible(view)
  const prior=project(M,s,id,pick.prior),fire=project(M,s,id,pick.fire)
  if(!prior||!fire)return null
  const cells=landings(M,fire,guard).filter(t=>!t.hold&&same(t,pick.guard))
  if(cells.length!==1)return null
  const shot=M.preview(prior,id,pick.attack.target,pick.attack.attack)
  if(!shot)return null
  const {kill}=M.exchangeOdds(prior.units.find(t=>t.id===id),prior.units.find(t=>t.id===pick.attack.target),shot)
  const old=firepower(M,prior,guard,{...pick,x:{kill}},landings(M,prior,guard))
  const post=firepower(M,fire,guard,pick,cells)
  const cost=Math.max(0,old.best-post.best)
  return {old,post,cost,armed:post.best>0,net:pick.gain>cost}
}
// Shadow only public custom orders. The observer never instantiates a
// fallback AI, advances its memory, plays anything or inspects future turns.
export function constrained(M,ctx,intent,rule,observe=()=>{}){
  if(!['armed','net'].includes(rule))throw Error('Unknown coverage constraint')
  let candidate,event,decided=false
  const inspect=windowOf(M)
  const shadow=staged(M,{notify:e=>{event=e},fallback:()=>({next:()=>null})},intent,'both')
  const real=sentry(M,ctx,intent,x=>{
    if(!candidate||Object.keys(x).some(k=>x[k]!==candidate.pick.x[k]))throw Error('Changed public pair')
    decided=true
    return candidate.price?.[rule]?'joint':false
  },t=>observe({...t,price:candidate.price}))
  return view=>{
    const driver=real(view),reference=decided?null:shadow(view)
    let done=!reference
    return {next(v=view){
      if(!done&&!decided){
        event=null
        reference.next(v)
        if(!event)done=true
        else{
          const pick=inspect(v,event)
          candidate=pick?{pick,price:preservation(M,v,pick)}:null
        }
      }
      const a=driver.next(v)
      if(candidate&&!decided)throw Error('Unacknowledged pair')
      return a
    }}
  }
}
