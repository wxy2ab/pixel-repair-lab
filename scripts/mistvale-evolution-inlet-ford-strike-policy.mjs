// Public-only duel intervention. Move once, reassess the exchange on
// the actual landing, then hand the turn back to the same controller.
import {reachable} from './mistvale-evolution-inlet-shoal-reach.mjs'
import {place,begin,landings} from './mistvale-evolution-contact-field.mjs'
const active=u=>u.hp>0&&!u.z&&!u.guard&&!u.transport
const shield=(M,u)=>['armor','line'].includes(M.formation(u))
export function reply(M,board,id,hit){
  // The visible enemy is allowed a refresh and a legal path on a detached
  // hypothetical board. No future reveals, friendly clearing or private items.
  const s=begin(M,board,1,board.round+Number(board.seat===1))
  const me=s.units.find(t=>t.id===id)
  if(hit)me.hp=Math.max(1,me.hp-Math.round(hit.taken))
  const threats=[]
  for(const u of s.units){
    if(u.side!==1||!active(u))continue
    const r=M.stats(u)
    if(M.distance(u,me)>u.mp+r.reach)continue
    let best=0
    for(const p of landings(M,s,u.id)){
      if(p.z||M.distance(p,me)>r.reach||M.defensePreview?.(s,u,p))continue
      const next=p.hold?s:place(s,u.id,p)
      for(const [j,w] of r.attacks.entries()){
        if(w.reach<M.distance(p,me))continue
        const f=M.preview(next,u.id,id,j)
        if(!f)continue
        const a=next.units.find(t=>t.id===u.id)
        const odds=M.exchangeOdds(a,me,f)
        best=Math.max(best,odds.dealt+9*odds.kill)
      }
    }
    if(best>0)threats.push({id:u.id,value:best*(hit?.target===u.id?1-hit.kill:1)})
  }
  threats.sort((a,b)=>b.value-a.value)
  // Each line is feasible individually. Discount competing attackers.
  const risk=threats.reduce((s,t,j)=>s+t.value*(j===0?1:j===1?.6:.18),0)
  return {risk,threats}
}
export function assess(q){
  const {support,cover,heals,ground,chief,kill,loss,gain,score,risk,prior,hp,ready}=q
  if(loss>.045||gain<=0||hp<=0)return null
  const finish=chief&&kill>=.45
  if(!finish){
    if(!cover&&!heals&&!support||ready<2||ground<0&&!cover)return null
    if(risk>hp*.85||risk>prior+hp*.45)return null
    if(!support&&kill<.28&&gain<7)return null
  }
  const merit=score+Math.min(2,support)*3+Math.min(2,cover)*2+Math.min(1,heals)*2+
    ground*.17+(chief?8+kill*25:0)-.27*risk-.65*Math.max(0,risk-prior)
  return merit>=(finish?0:10)?merit:null
}
export function choose(M,v){
  if(v.round<6||v.round>20||v.gold.length!==2)return null
  const x=reachable(M,v)
  if(!x)return null
  const s=M.v4Visible(v),own=s.units.filter(t=>!t.side&&active(t)),tiles=M.mapOf(s).tiles
  const ready=own.filter(t=>!t.acted&&t.type!=='leader'&&t.hp>=M.stats(t).hp*.45).length
  const prior=new Map(),paths=new Map()
  let best=null
  for(const p of x.mobile){
    if(!p.move||p.gain<=0||p.loss>.045)continue
    const u=own.find(t=>t.id===p.id),target=s.units.find(t=>t.id===p.target&&t.side===1)
    if(!u||u.type==='leader'||!target)continue
    if(!paths.has(p.id))paths.set(p.id,M.moves(v,p.id,false))
    const dest=paths.get(p.id).find(t=>t.x===p.x&&t.y===p.y&&!t.z)
    if(!dest)continue
    const landed=place(s,p.id,dest),hit=M.v1311Exchange(landed,{...p,kind:'attack'})
    if(!hit)continue
    const near=own.filter(t=>t!==u&&M.distance(t,dest)<=2)
    const cover=near.filter(t=>shield(M,t)).length,heals=near.filter(t=>M.stats(t).heal>0).length
    const support=x.mobile.filter(t=>t.target===p.target&&t.id!==p.id&&t.gain>0&&t.loss<.1).length
    const ground=M.groundPower(u,tiles[p.y][p.x])
    if(!prior.has(p.id))prior.set(p.id,reply(M,s,p.id,null).risk)
    const exposure=reply(M,landed,p.id,{...hit,target:p.target})
    const q={...p,...exposure,prior:prior.get(p.id),ground,ready,cover,heals,support,
      hp:u.hp-hit.taken,chief:target.type==='leader'}
    const merit=assess(q)
    if(merit!==null&&(!best||merit>best.merit))best={...q,merit}
  }
  return best
}
export function brace(M,ctx,base,record){
  let used=false
  return v=>{
    const p=used?null:choose(M,v)
    if(!p)return base(v)
    used=true
    record({stage:'launch',arm:'brace',choice:p,round:v.round})
    const {id,x,y,target,attack}=p
    let step=0,turn
    return {next(s){
      function issue(action){
        ctx.notify({stage:'launch',action,round:s.round})
        return action
      }
      if(!step++){return issue({kind:'move',id,x,y,z:0})}
      if(step===2){
        const action={kind:'attack',id,target,attack}
        const f=M.v1311Exchange(M.v4Visible(s),action)
        if(f&&f.dealt>f.taken&&f.loss<=.045)return issue(action)
      }
      turn??=base(s)
      return turn.next(s)
    }}
  }
}
