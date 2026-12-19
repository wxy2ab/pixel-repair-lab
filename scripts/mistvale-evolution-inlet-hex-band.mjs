// Contextual controller over frozen policies. An online decision cannot
// inspect the outcome of the reference. Only offline trials know its win bit.
import {improves} from './mistvale-evolution-inlet-purse-fit.mjs'
export const players=['base','purse','table','hex','consensus','defer']
const actions=['caravan','foundry','guild','line']
export const plans=['hex','table',...actions.flatMap(a=>actions.filter(b=>b!==a).map(b=>a+'+'+b))]
export function keys(x){
  const {n,rule,limited,fog}=x
  return ['*',rule,'n'+n,rule+'/'+n,rule+'/l'+limited,rule+'/'+n+'/'+fog]
}
export function trial(t,name){
  const b=t.results.base,cap=2*b.actions
  const order=t.schedules[name]??name.split('+')
  if(order.length!==2||order[0]===order[1])throw Error('Invalid attempt pair')
  let hit=false,actions=0,n=0
  for(const a of order){
    n++
    const y=t.results[a]
    actions+=y.actions
    if(improves(b,y)){hit=true;break}
  }
  return {hit:+hit,capped:+(hit&&actions<=cap),spent:Math.min(actions,cap),n}
}
export function value(t,name){
  const b=t.results.base,y=t.results[t.routes[name]]
  return {win:+y.win,gained:+(y.win&&!b.win),lost:+(b.win&&!y.win),delay:+y.timeout-(+b.timeout),
    timeout:+y.timeout,changed:+(y.hash!==b.hash)}
}
export function add(stats,t){
  const w=3/t.x.n
  function update(key,k,u){
    const cells=stats[key]??={}
    const c=cells[k]??={mass:0,sum:0,sq:0}
    c.mass+=w;c.sum+=w*u;c.sq+=w*w*u*u
  }
  for(const k of players){
    const {gained,lost,delay}=value(t,k),u=gained-lost-.35*delay
    for(const key of keys(t.x))update(key,k,u)
  }
  for(const k of plans){
    const r=trial(t,k)
    const u=r.capped+.1*r.hit-.04*r.spent/(2*t.results.base.actions)
    for(const key of keys(t.x))update((t.results.base.win?'keep/':'save/')+key,k,u)
  }
}
export function best(stats,x,names,prefix=''){
  const cell=keys(x).map(k=>stats[prefix+k]??{})
  const fallback=prefix?'table':'base'
  let best=fallback,high=prefix?-Infinity:.012
  for(const name of names){
    let total=0,mass=0
    for(const [j,line] of cell.entries()){
      const c=line[name]
      if(!c)continue
      const scale=[1,2,2,4,4,3][j]
      const uncertainty=Math.sqrt(c.sq)*.65
      const estimate=(c.sum-uncertainty)/(c.mass+12)
      total+=scale*estimate;mass+=scale
    }
    if(mass&&total/mass>high){high=total/mass;best=name}
  }
  return best
}
export function pauses(last){
  const two=last.slice(-2),both=f=>two.length===2&&two.every(f)
  return {live:both(t=>t.player.win<t.base.win||t.player.timeout>t.base.timeout),
    search:both(t=>t.search.capped<t.table.capped)}
}
export function pick(stats,x,pause){
  const order=p=>pause.search?'table':best(stats,x,plans,p)
  return {policy:pause.live?'base':best(stats,x,players),rescue:order('save/'),polish:order('keep/')}
}
export function report(rows){
  const out={n:rows.length,live:{},search:{}}
  const add=(t,k,v)=>{
    const d=t[k]??={}
    for(const [a,u] of Object.entries(v))d[a]=(d[a]??0)+u
  }
  for(const t of rows){
    for(const a of [...players,'adaptive'])add(out.live,a,value(t,a==='adaptive'?t.pick.policy:a))
    for(const a of ['table','hex','adaptive']){
      const b=t.results.base
      const s=trial(t,a==='adaptive'?t.pick[b.win?'polish':'rescue']:a)
      add(out.search,a,{...s,rescued:b.win?0:s.capped,polished:b.win?s.capped:0,cap:2*b.actions})
    }
  }
  return out
}
