// Pairwise relative preferences on the joint R5 prefix. Each pair has
// its own covariance: a missing option contributes no term or penalty.
import {menu,eligible,observe,vector} from './mistvale-evolution-inlet-lance-delay-policy.mjs'
import {entries,dot} from './mistvale-evolution-inlet-lance-harbor-policy.mjs'
import {update} from './mistvale-evolution-inlet-lance-market-learn.mjs'
import {strict} from './mistvale-evolution-inlet-contact-model.mjs'

const pairs=[['base','guild'],['base','line'],['guild','line']]
const id=(a,b)=>a+'/'+b
export function create(stats){
  const n=stats.keys.length+1
  const heads=entries(pairs.map(t=>id(...t)),()=>{
    const w=Array(n).fill(0)
    return {w,count:0,C:w.map((_,i)=>w.map((_,j)=>i===j?1/(i?12*n:100):0))}
  })
  return {stats,heads}
}
export function teach(s,v,known){
  if(!v.x||!v.now)return
  const x=vector(s.stats,observe(v))
  for(const [a,b] of pairs){
    const y=known[a],q=known[b]
    if(!y||!q)continue
    const reward=+y.win- +q.win-.18*(+y.timeout- +q.timeout)+
      .025*(y.win&&q.win?+strict(q,y)- +strict(y,q):0)
    update(s.heads[id(a,b)],x,reward,3/v.c.n)
  }
}
export function freeze(s){
  return {...s.stats,w:entries(Object.keys(s.heads),a=>s.heads[a].w.slice())}
}
export function choices(model,v){
  const b=v.incumbent
  if(!eligible(v)||v.c.n<3)return {pair:b,pool:b,agree:b}
  const x=vector(model,observe(v))
  function gain(a,z){
    if(a===z)return 0
    const w=model.w[id(a,z)]
    return w?dot(w,x):-dot(model.w[id(z,a)],x)
  }
  const score=entries(menu,a=>menu.reduce((t,z)=>t+gain(a,z)/menu.length,0))
  function pick(f){
    let top=.025,selected=b
    for(const a of menu){
      const u=f(a)
      if(u>top){selected=a;top=u}
    }
    return selected
  }
  const pair=pick(a=>gain(a,b)),pool=pick(a=>score[a]-score[b])
  return {pair,pool,agree:pair===pool?pool:b}
}
export function route(model,v){
  return choices(model,v)[model.mode]??v.incumbent
}
