// Two stationary allies with a common target. Compare both firing orders
// on the public board. A survivor is represented by conditional mean HP.
// Never apply this projection to the actual game or to the next order.
import {publicField} from './mistvale-evolution-detach-lanes.mjs'
const valid=u=>u&&u.hp>0&&!u.z&&!u.guard&&!u.transport
const lord=u=>u.type==='leader'
const rounded=n=>Math.round(n*1e5)/1e5
export function shot(M,s,f,u,t,index){
  if(!valid(u)||!valid(t)||u.acted||u.side||!t.side||!f.safe(u)||!f.safe(t)||
     !M.sight(s,u,t,f.tiles))return null
  const duel=M.preview(s,u.id,t.id,index)
  if(!duel)return null
  const risk=M.exchangeOdds(u,t,duel)
  const unitCost=risk.taken+(lord(u)?65:19)*risk.loss+9*risk.revive
  return {u,index,duel,risk,unitCost}
}
export function order(M,t,first,last){
  const a=first.risk,p=Math.max(0,1-a.kill)
  const hp=p<1e-6?0:Math.max(1,Math.min(t.hp,Math.round((t.hp-a.dealt)/p)))
  const risk=hp?M.exchangeOdds(last.u,{...t,hp},last.duel):null
  const killed=a.kill+(risk?.kill??0)*p
  const cost=first.unitCost+p*((risk?.taken??0)+(lord(last.u)?65:19)*(risk?.loss??0)+9*(risk?.revive??0))
  const damage=Math.min(t.hp,a.dealt+p*(risk?.dealt??0))
  const score=damage+((lord(t)?32:13)*killed)-cost+7*a.kill
  return {damage,killed,cost,score}
}
export function describe(base,partner,before,after,role,other){
  const x={id:partner.u.id,attack:partner.index,role,other,
    hp:base.u.hp,allyHP:partner.u.hp,kill:base.risk.kill,allyKill:partner.risk.kill,
    loss:base.risk.loss,allyLoss:partner.risk.loss,
    swing:after.score-before.score,damage:after.damage-before.damage,
    finish:after.killed-before.killed,saved:before.cost-after.cost,
    ranged:+(partner.duel.distance>=2),counter:+!!partner.duel.defender,
    first:+!!partner.duel.first,guard:+lord(base.u)}
  for(const [k,v] of Object.entries(x))if(typeof v==='number'){
    if(!Number.isFinite(v))throw Error('Invalid firing order estimate')
    x[k]=rounded(v)
  }
  return x
}
export function inspect(M,v,a){
  if(a?.kind!=='attack'||v.side!==0||v.phase!=='playing')return null
  const s=M.v4Visible(v),u=s.units.find(q=>q.id===a.id),t=s.units.find(q=>q.id===a.target)
  if(!valid(t)||!valid(u)||t.gear==='phoenix')return null
  const f=publicField(M,s),base=shot(M,s,f,u,t,a.attack)
  if(!base)return null
  const options=[]
  for(const other of s.units){
    if(!valid(other)||other.side||other.id===a.id||other.acted||lord(other))continue
    const d=M.distance(t,other),r=M.stats(other)
    if(d>r.reach)continue
    for(const [idx,w] of r.attacks.entries()){
      if(w.reach<d)continue
      const ally=shot(M,s,f,other,t,idx)
      if(!ally||ally.risk.loss>.1||ally.risk.revive>.15)continue
      const before=order(M,t,base,ally),after=order(M,t,ally,base)
      const option=describe(base,ally,before,after,M.formation(u),M.formation(other))
      if(option.swing<1.5||option.finish<-.12)continue
      options.push(option)
    }
  }
  options.sort((a,b)=>b.swing-a.swing)
  return options.length?{round:v.round,prior:a,targetHP:t.hp,lord:+lord(t),options}:null
}
export function follow(M,v,prior){
  const s=M.v4Visible(v),f=publicField(M,s)
  const t=s.units.find(x=>x.id===prior.target),u=s.units.find(x=>x.id===prior.id)
  const hit=shot(M,s,f,u,t,prior.attack)
  if(!hit||hit.risk.loss>(lord(u)?.005:.09)||hit.risk.revive>.08)return null
  return {...prior}
}
