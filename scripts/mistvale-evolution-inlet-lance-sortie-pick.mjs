// Browser-safe. Decisions see only the acting seat's first public view.
// A row carries a paired change in outcome, never a board id or a seed.
import {observe} from './mistvale-evolution-inlet-shoal-web-policy.mjs'
import {position} from './mistvale-evolution-inlet-ferry-position.mjs'

export const old=['arrow','column']
export const modes=['faction','local','guarded']
export function vector(c,w){
  if(!c||c.goal!=='leaders'||!w)throw Error('Invalid opening')
  const x={n:c.n,race:c.race,first:c.first,city:c.city,rich:c.rich,slots:c.slots,fog:c.fog,
    distance:w.distance,lead:w.lead,water:w.water,cover:w.cover,visible:w.visible,
    mobile:w.mobile,shield:w.shield,guard:w.guard,gold:w.gold,clear:w.clear}
  if(!['off','all','partial'].includes(x.fog)||!Object.entries(x).every(([k,v])=>k==='fog'||Number.isFinite(v)))
    throw Error('Incomplete observation')
  return x
}
export function view(M,v){
  const c=observe(v)
  return c?.goal==='leaders'?vector(c,position(M,v)):null
}
export function near(x,z){
  // Downweight transfer across different access to early information.
  const l=(a,b)=>Math.min(1,Math.abs(a-b))
  const distance=l(x.distance,z.distance)+l(x.lead,z.lead)+l(x.water,z.water)+l(x.cover,z.cover)
  const force=l(x.mobile,z.mobile)+l(x.shield,z.shield)+l(x.guard,z.guard)+l(x.gold,z.gold)
  const sight=+(x.visible!==z.visible)+l(x.clear,z.clear)
  const fog=x.fog===z.fog?0:(x.fog==='off'||z.fog==='off'?1:.25)
  return Math.exp(-.6*fog-.36*(x.first!==z.first)-.26*(x.city!==z.city)-
    .24*(x.slots!==z.slots)-.1*Math.abs(x.rich-z.rich)-.3*distance-.25*force-.28*sight)
}
export function estimates(rows,x,a){
  let n=0,sum=0,flips=0,total=0,net=0,risk=0
  for(const t of rows){
    const y=t.labels[a]
    if(!y||t.x.n!==x.n||t.x.race!==x.race)continue
    const b=y.swing-.12*y.delay
    const w=near(x,t.x)*t.weight
    n+=t.weight
    sum+=t.weight*b
    flips+=t.weight*t.weight*Math.abs(y.swing)
    total+=w
    net+=w*b
    risk+=w*w*Math.abs(y.swing)
  }
  const margin=(d,v,k)=>d-k*Math.sqrt(v+1)
  return {n,net:sum,flips,faction:margin(sum,flips,.85)/(n+5),
    local:margin(net,risk,.9)/(total+3),
    guarded:Math.min(margin(sum,flips,1.35)/(n+5),margin(net,risk,1.35)/(total+3))}
}
export function decide(model,x,arms){
  if(new Set(arms).size!==arms.length||!arms.length)throw Error('Invalid candidates')
  const scores=Object.fromEntries(arms.map(a=>[a,estimates(model.rows,x,a)]))
  const routes={base:'base'}
  for(const key of modes){
    let pick='base',best=0
    for(const a of arms){
      const q=scores[a]
      if(q.n>=4&&q[key]>best){best=q[key];pick=a}
    }
    routes[key]=pick
  }
  routes.auto=routes[model.pick]
  if(!routes.auto)throw Error('Unknown mode')
  return {scores,routes}
}
