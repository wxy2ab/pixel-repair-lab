// The policy only sees a proposed strike and the current public board.
// Every alternative uses the same attacker and cell. No combat rolls.
import {publicField} from './mistvale-evolution-detach-lanes.mjs'
const lord=u=>u.type==='leader'
const standing=u=>!u.z&&!u.guard&&!u.transport&&u.hp>0
const short=n=>Math.round(n*1e5)/1e5
export const styles=['trade','protect']
export function scores(x){
  const removal=13+5*x.healer+3*x.ranged+4*x.hero+18*x.lord+20*x.commander
  const hit=x.dealt*(1+.42*x.lord)+x.kill*removal+8*x.enemyRevive
  const cost=x.taken*(1+.65*x.ownLord)+x.loss*(15+30*x.ownLord)+9*x.revive
  return {trade:hit-cost,protect:hit-1.45*cost+x.kill*(x.threat+8*x.pressure)}
}
export function rank(options,index,style){
  if(!styles.includes(style))throw Error('Unknown strike objective')
  const prior=options[index]
  if(!prior||options.length<2)return null
  let best=prior
  for(const t of options){
    if(t.loss>prior.loss+.04||t.revive>prior.revive+.1)continue
    if(prior.commander&&prior.kill>.25&&!t.commander)continue
    if(t[style]>best[style])best=t
  }
  return best[style]-prior[style]>=5?best:null
}
export function decide(M,v,a){
  if(a?.kind!=='attack'||v.side!==0||v.phase!=='playing')return null
  const s=M.v4Visible(v),u=s.units.find(t=>t.id===a.id)
  if(!u||!standing(u)||u.side||u.acted)return null
  const r=M.stats(u),foes=s.units.filter(t=>t.side&&standing(t)&&M.distance(u,t)<=r.reach)
  if(!foes.length||foes.length*r.attacks.length<2)return null
  const field=publicField(M,s),options=[]
  if(!field.safe(u))return null
  const own=s.units.filter(t=>!t.side&&standing(t)&&field.safe(t))
  for(const t of foes){
    if(!field.safe(t)||!M.sight(s,u,t,field.tiles))continue
    const target=M.stats(t)
    // Enemy's best stationary attack on a friendly unit, including
    // first strikes, counters and revival. This is a threat, not a roll.
    let threat=0,pressure=0
    for(const f of own){
      const d=M.distance(f,t)
      if(d>target.reach||!M.sight(s,t,f,field.tiles))continue
      for(const w of target.attacks){
        if(w.reach<d)continue
        const duel=M.forecast(s,t,f,w)
        if(!duel)continue
        const risk=M.exchangeOdds(t,f,duel)
        threat=Math.max(threat,risk.dealt+12*risk.kill-.35*risk.taken)
        if(lord(f))pressure=1
      }
    }
    for(const [attack,w] of r.attacks.entries()){
      if(w.reach<M.distance(u,t))continue
      const duel=M.preview(s,u.id,t.id,attack)
      if(!duel)continue
      const x={target:t.id,attack,lord:+lord(t),commander:+(lord(t)&&s.config.victory==='leaders'),
        healer:+(target.heal>0),ranged:+(target.reach>1),hero:+!!t.hero,ownLord:+lord(u),
        threat,pressure,hp:t.hp,first:+!!duel.first,role:M.formation(t),...M.exchangeOdds(u,t,duel)}
      Object.assign(x,scores(x))
      for(const [k,n] of Object.entries(x))if(typeof n==='number'){
        if(!Number.isFinite(n))throw Error('Invalid exchange estimate')
        x[k]=short(n)
      }
      options.push(x)
    }
  }
  const index=options.findIndex(t=>t.target===a.target&&(a.attack===undefined||a.attack===t.attack))
  if(index<0)return null
  const picks=Object.fromEntries(styles.map(k=>[k,options.indexOf(rank(options,index,k))]))
  if(styles.every(k=>picks[k]<0))return null
  return {round:v.round,role:M.formation(u),hp:u.hp,prior:a,index,options,picks}
}
export function action(event,style){
  const t=event.options[event.picks[style]]
  return t?{kind:'attack',id:event.prior.id,target:t.target,attack:t.attack}:null
}
