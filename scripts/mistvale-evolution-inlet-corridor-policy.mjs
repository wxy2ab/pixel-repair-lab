// Fit two different decisions from the same paired outcomes. A player
// only gets the public context. An offline search also knows whether the
// completed baseline already won, and stops immediately on a strict improvement.
import {arms} from './mistvale-evolution-inlet-corridor-guard.mjs'
import {improves} from './mistvale-evolution-inlet-purse-fit.mjs'
export const fixed=['scouts','route']
export function context(c,seat,race=c.race){
  return {n:c.sides,war:+(c.mode==='war'),large:+(c.size>3),fog:c.fog,rich:c.richness,
    limited:c.townLimits?.actions??0,first:+(seat===0),last:+(seat===c.sides-1),race}
}
export function learn(rows,pages){
  const last=pages.slice(-2)
  const stalled=f=>last.length===2&&last.every(f)
  const pause=stalled(t=>t.player<t.base||t.timeout>t.originalTimeout)
  const reset=stalled(t=>t.search<t.fixed)
  const history=rows.map(t=>{
    const b=t.base
    const outcomes=arms.map(a=>{
      const y=t[a].y
      return {delta:+y.win-(+b.win),delay:+y.timeout-(+b.timeout),hit:improves(b,y),cost:y.actions,
        duplicate:y.hash===b.hash,same:arms.map(k=>t[k].y.hash===y.hash)}
    })
    return {x:t.x,won:b.win,outcomes}
  })
  return {history,pause,reset}
}
function neighbors(model,x){
  return model.history.map(r=>{
    const t=r.x
    const d=2*(t.n!==x.n)+.8*(t.war!==x.war)+.9*(t.large!==x.large)+.8*(t.fog!==x.fog)+
      .4*(t.rich!==x.rich)+.8*(t.limited!==x.limited)+.9*(t.last!==x.last)+
      .4*(t.first!==x.first)+.35*(t.race!==x.race)
    return {r,w:3/t.n/(1+d)**2}
  })
}
export function pick(model,x){
  if(model.pause)return 'base'
  let best='base',high=.015
  const group=neighbors(model,x)
  for(const [j,a] of arms.entries()){
    let score=0,mass=0,gains=0,losses=0
    for(const {r,w} of group){
      const {delta,delay}=r.outcomes[j]
      score+=w*(delta-.18*delay);mass+=w
      gains+=+(delta>0);losses+=+(delta<0)
    }
    const value=score/(mass+3)
    if(gains>=3&&gains>losses&&value>high){high=value;best=a}
  }
  return best
}
export function plan(model,x,won){
  if(model.reset||!model.history.length)return fixed.slice()
  const group=neighbors(model,x).filter(({r})=>r.won===won)
  let best=fixed.slice(),high=0
  for(const [j,a] of arms.entries())for(const [k,b] of arms.entries()){
    if(j===k)continue
    let gain=0,cost=0
    for(const {r,w} of group){
      const first=r.outcomes[j],next=r.outcomes[k]
      gain+=w*(+(first.hit||next.hit)+.25*first.hit-.05*first.duplicate-.04*first.same[k])
      cost+=w*(first.cost+(first.hit?0:next.cost))
    }
    const value=gain/(1000+cost)
    if(value>high){high=value;best=[a,b]}
  }
  return best
}
export function evaluate(rows){
  const r={n:rows.length,base:0,originalTimeout:0,player:0,timeout:0,saved:0,lost:0,search:0,
    fixed:0,rescued:0,improved:0,possible:0,spent:0,fixedSpent:0,distinct:0}
  for(const a of arms)r[a]={wins:0,timeout:0,saved:0,lost:0,changed:0}
  for(const t of rows){
    const b=t.base,y=t.picks.live==='base'?b:t[t.picks.live].y
    r.base+=+b.win;r.originalTimeout+=+b.timeout
    r.player+=+y.win;r.timeout+=+y.timeout;r.saved+=+(y.win&&!b.win);r.lost+=+(!y.win&&b.win)
    const run=(order,key)=>{
      for(const a of order){
        const y=t[a].y
        r[key]+=y.actions
        if(improves(b,y))return 1
      }
      return 0
    }
    const hit=run(t.picks.search,'spent')
    r.search+=hit;r[b.win?'improved':'rescued']+=hit
    r.fixed+=run(fixed,'fixedSpent')
    r.possible+=+arms.some(a=>improves(b,t[a].y))
    r.distinct+=new Set([b.hash,...arms.map(a=>t[a].y.hash)]).size
    for(const a of arms){
      const y=t[a].y,s=r[a]
      s.wins+=+y.win;s.timeout+=+y.timeout;s.saved+=+(y.win&&!b.win)
      s.lost+=+(!y.win&&b.win);s.changed+=+(y.hash!==b.hash)
    }
  }
  return r
}
