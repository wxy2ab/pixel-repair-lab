// Select only at the first public frame. The in-memory model contains
// one vote per completed board, without seat, trace, seed or map identity.
import {arms,pairs,baseline,driver,parameters} from './mistvale-evolution-inlet-ground-transfer-policy.mjs'
import {counter} from './mistvale-evolution-inlet-ground-patience-counter.mjs'
import {dispatch} from './mistvale-evolution-inlet-supply-turn.mjs'
import {commit} from './mistvale-evolution-inlet-outlook-guard.mjs'
import {look} from './mistvale-evolution-inlet-grid-view.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'

export const names=Object.freeze([baseline,...arms])
export const fixed=Object.freeze(pairs.map(p=>p[0]))
export const crossed=Object.freeze(pairs.map(p=>p[1]))
export function timing(arm,limited){
  const p=parameters(arm)
  if(!limited)return p
  return {...p,start:5,until:p.kind==='picket'?16:10}
}
export function make(arm,limited){
  if(!limited||arm===baseline)return driver(arm)
  const q=timing(arm,true)
  return (M,ctx,base,record=()=>{})=>{
    const play=commit(M,ctx,base,record,(P,c,ai,log)=>{
      const march=counter(q)(P,c,ai,log)
      return dispatch(q.program,'cover')(P,c,march,log)
    })
    return v=>v.config.sides>=3&&v.config.victory==='eliminate'&&v.config.townLimits?.actions?play(v):base(v)
  }
}
export function profile(M,v){
  const c=v.config,a=look(M,v,'invest')
  if(!a)throw Error('No public opening')
  return {players:c.sides,limited:!!c.townLimits?.actions,size:c.size,fog:c.fog,richness:c.richness,
    walls:a.sheltered,shots:a.ranged,healers:Number(a.heal>0),slots:a.free,
    obstacles:Math.round(10*a.obstacles/Math.max(1,a.known)),cover:Math.round(10*a.cover/Math.max(1,a.known)),
    attack:Number(a.approach<=2),income:a.income}
}
// Aliases of a single trajectory share one label. A proposed pair earns
// at most one hit on a board even if both arms match the same winner.
export function example(x,rows){
  if(rows.length!==names.length||!names.every(k=>rows.some(t=>t.arm===k)))throw Error('Missing outcomes')
  const paths=new Map()
  for(const {arm,y} of rows){
    if(!paths.has(y.hash))paths.set(y.hash,{arms:[],win:y.win,losses:y.losses,rounds:y.rounds})
    const p=paths.get(y.hash)
    if(p.win!==y.win||p.losses!==y.losses||p.rounds!==y.rounds)throw Error('Inconsistent alias')
    p.arms.push(arm)
  }
  return {x,paths:[...paths.values()]}
}
function similarity(x,y){
  if(x.limited!==y.limited)return 0
  let d=.8*(x.players!==y.players)+.45*(x.size!==y.size)+.35*(x.fog!==y.fog)+
    .18*Math.abs(x.richness-y.richness)+.5*(x.attack!==y.attack)
  for(const k of ['walls','shots','healers','slots','obstacles','cover','income'])
    d+=.14*Math.min(2,Math.abs(x[k]-y[k]))
  return 1/(1+d*d)
}
export function choose(model,x){
  // Same-scale prior for each selector. Ties favour the baseline in live
  // play and the two pre-registered candidates in search.
  const history=model.map(e=>({w:similarity(x,e.x),routes:e.paths}))
  const support=history.reduce((sum,e)=>sum+e.w,0)
  const score=set=>{
    let wins=0,quality=0,distinct=0
    for(const {w,routes} of history){
      if(!w)continue
      const matches=routes.filter(t=>t.arms.some(a=>set.includes(a)))
      if(matches.length===set.length)distinct+=w
      const won=matches.filter(t=>t.win)
      if(won.length){
        wins+=w
        quality+=w*Math.max(...won.map(t=>1/(1+t.rounds/30+t.losses/60)))
      }
    }
    return {set,wins,quality,distinct}
  }
  const rank=(a,b)=>b.wins-a.wins||b.quality-a.quality||b.distinct-a.distinct
  const single=names.map(k=>score([k])).sort(rank)
  const order=single.map(t=>t.set[0])
  const menu=[...fixed,...crossed],duos=[]
  for(const [j,a] of menu.entries())for(const b of menu.slice(j+1)){
    const set=[a,b].sort((a,b)=>order.indexOf(a)-order.indexOf(b))
    duos.push(score(set))
  }
  duos.sort(rank)
  const best=duos[0].set
  return {live:order[0],search:[...best,...order.filter(a=>a!==baseline&&!best.includes(a))],
    support,trained:model.length,single,duos}
}
// runOne factory. When arm is omitted, act on the learned decision.
// In the paired study each named treatment runs once, irrespective of pick.
export function opening(model,arm=null,freeze=()=>{}){
  if(arm!==null&&!names.includes(arm))throw Error('Unknown arm')
  return (M,ctx,base,record=()=>{})=>{
    let run
    return v=>{
      if(!run){
        const x=profile(M,v),pick=choose(model,x)
        freeze(x,pick)
        record({stage:'opening',x,pick})
        // A held unit can have zero movement in the planning copy but
        // full movement on the public board. Reject an unusable order
        // before issuing it. Native validation still runs independently.
        const start=make(arm??pick.live,x.limited)(M,ctx,base,record)
        run=checked(M,ctx,start,e=>record({stage:'reservation',reason:'order',...e}))
      }
      return run(v)
    }
  }
}
