// Same-turn differences between concrete plans. Only the three isolated
// public simulations provide candidate features. No action id or replay id.
import {menu,observe,score,choose,eligible,vector} from './mistvale-evolution-inlet-lance-delay-policy.mjs'
import {entries,dot} from './mistvale-evolution-inlet-lance-harbor-policy.mjs'
const mean=f=>menu.reduce((s,a)=>s+f(a),0)/3
const common=['steps','cut','firstMove','firstBuild','firstTrade','firstRecruit','firstCombat',
  'paid','cost','used','free','trades','built','hall','recruits','heroes','guards','healers','shooters',
  'screened','sustained','uncertain']
export function effects(v,preview){
  const {c,now:t}=v
  const exposure=Math.max(0,t.army_ranged-t.army_front-t.army_shielded)
  const close=t.enemy_n>0?1/(1+Math.max(0,t.eta)):0
  const row=entries(menu,a=>{
    const q=k=>preview[a+'/'+k]
    const raw=entries(common,q)
    const support=q('guards')+q('healers')
    const m={...raw,screen:exposure*q('guards'),missingHeal:+(t.army_healing===0)*q('healers'),
      shot:q('shooters')*Math.max(0,t.army_shielded-t.army_ranged),
      broke:+(q('cash')<9),after:+(q('cash')>=t.shop_cheap),
      bottleneck:q('cost')/Math.max(1,t.shop_income),crowd:+(q('free')<=0),
      safety:close*support,empty:close*+(q('cash')<9)}
    for(const k of ['cost','heroes','recruits','guards','healers','shooters','free','used']){
      m[k+'Duel']=q(k)*+(c.n===2)
      m[k+'Leaders']=q(k)*+(c.goal==='leaders')
      m[k+'Limited']=q(k)*+(c.slots===1)
      m[k+'Urgent']=q(k)*close
    }
    if(!Object.values(m).every(Number.isFinite))throw Error('Missing action features')
    return m
  })
  for(const k of Object.keys(row.base)){
    const m=mean(a=>row[a][k])
    for(const a of menu)row[a][k]-=m
  }
  return row
}
export function augmented(v,p){
  const x=observe(v)
  for(const a of menu)for(const k of common)x['role/'+a+'/'+k]=p[a+'/'+k]
  return x
}
export function evaluate(policy,v,p){
  const b=v.incumbent
  if(!eligible(v)||!p)return null
  const q=effects(v,p)
  const base=score(policy.board,observe(v))
  const shared=entries(menu,a=>dot(policy.shared.w,vector(policy.shared,q[a])))
  const wide=score(policy.wide,augmented(v,p))
  const blend=entries(menu,a=>.65*base[a]+.35*shared[a])
  const both=entries(menu,a=>.5*base[a]+.3*wide[a]+.2*shared[a])
  const scores={board:base,wide,shared,blend,both}
  const routes=entries(Object.keys(scores),k=>choose(scores[k],b,.025))
  const alt=routes.board
  // Negative evidence can veto a substitution, but tied plans do not.
  routes.veto=shared[alt]-shared[b]<-.025?b:alt
  routes.agree=routes.board===routes.wide?routes.board:b
  return {routes,scores}
}
export function decide(policy,v,p){
  if(!eligible(v)||policy.pick==='keep')return v.incumbent
  if(!p||policy.pick==='board')return choose(score(policy.board,observe(v)),v.incumbent,.025)
  const a=evaluate(policy,v,p).routes[policy.pick]
  if(!a)throw Error('Unknown plan projection')
  return a
}
