// At round four the deployed decision uses the player's observations.
// Only offline retry scheduling may consult the previous terminal label.
import {scan} from './mistvale-evolution-inlet-outlook-view.mjs'
import {shield} from './mistvale-evolution-inlet-advance-screen.mjs'
import {improves} from './mistvale-evolution-inlet-purse-fit.mjs'

export const arms=['guard-early','evade-late','guard-late','evade-early']
export const fixed=arms.slice(0,2)
export const pairs=arms.flatMap(a=>arms.filter(b=>a.endsWith('early')!==b.endsWith('early')).map(b=>[a,b]))
export function frame(x){
  const v=[x.war,+(x.limited===1),x.large,x.secondSeat,x.full,x.fog,x.rich/3,x.garrison/4,x.shelter/2,
    x.evade/40,x.adjacent/4,x.points/5,x.distance/40,x.own/10,x.distant/4,x.usRange/3,
    x.themAdvance/6,x.unseen,x.usStep/5,x.themStep/5,x.hp/50,x.holes/6,x.income/15]
  if(x.round!==4||!v.every(Number.isFinite))throw Error('Expected round-four public observations')
  return v.map(z=>Math.max(-2,Math.min(2,z)))
}
export function example(t){
  const y=t.base
  return {v:frame(t.x),won:y.win,rounds:y.rounds,credits:arms.map(k=>{
    const p=t[k].y
    return {delta:Number(p.win)-Number(y.win),timeout:Number(p.timeout)-Number(y.timeout),
      hit:improves(y,p),actions:p.actions,alias:p.hash===y.hash}
  })}
}
const credit=(a,k)=>a.credits[arms.indexOf(k)]
function context(model,x){
  const v=frame(x)
  return model.past.map(a=>{
    // Both seats of each training map share unit weight.
    const d=a.v.reduce((z,t,j)=>z+Math.min(1,(t-v[j])**2),0)
    return {a,w:.5/(1+.8*d)}
  })
}
export function policy(model,x){
  if(model.pause)return 'base'
  const examples=context(model,x)
  let selected='base',high=.2
  for(const k of arms){
    let gain=0
    const saved=new Set()
    for(const [j,{a,w}] of examples.entries()){
      const r=credit(a,k)
      if(r.delta>0)saved.add(Math.floor(j/2))
      gain+=w*(r.delta*(r.delta<0?1.25:1)-.3*r.timeout)
    }
    if(saved.size>=2&&gain>high){selected=k;high=gain}
  }
  return selected
}
export function search(model,x,y){
  if(model.reset||!model.past.length)return fixed
  const examples=context(model,x)
  function value([a,b]){
    let n=0
    for(const t of examples){
      if(y.win!==t.a.won)continue
      const first=credit(t.a,a),second=credit(t.a,b)
      const cost=first.actions+(first.hit?0:second.actions)
      const mass=t.w/(1+Math.abs(t.a.rounds-y.rounds)/8)
      n+=mass*(Number(first.hit||second.hit)+.15*first.hit-.04*first.alias-.02*Math.min(3,cost/500))
    }
    return n
  }
  return [...pairs].sort((a,b)=>value(b)-value(a))[0]
}
export function train(past,blocks){
  const last=blocks.slice(-2)
  const twice=f=>last.length===2&&last.every(f)
  return {past:past.map(example),pause:twice(t=>t.live<t.base||t.timeout>t.baseTimeout),
    reset:twice(t=>t.hits<t.fixed)}
}
export function actor(model,forced){
  return (M,ctx,base,record)=>{
    let run
    return v=>{
      if(v.round<4)return base(v)
      if(!run){
        const x=scan(M,v)
        if(!x||x.round!==4)return base(v)
        const arm=forced??policy(model,x)
        record({stage:'cover',arm,x})
        if(arm==='base')run=base
        else{
          if(!arms.includes(arm))throw Error('Unexpected placement')
          const start=5+x.large+(arm.endsWith('late')?2:0)
          run=shield(start,arm.startsWith('evade'))(M,ctx,base,record)
        }
      }
      return run(v)
    }
  }
}
export function report(rows){
  const stats={seats:rows.length,base:0,old:0,live:0,gained:0,lost:0,chosen:0,baseTimeout:0,timeout:0,
    first:0,hits:0,fixed:0,all:0,extra:0,rescued:0,polished:0,distinct:0}
  for(const t of rows){
    const {base,before,picks}=t,y=picks.live==='base'?base:t[picks.live].y
    const ok=k=>improves(base,t[k].y)
    stats.live+=+y.win;stats.base+=+base.win;stats.old+=+t.prior.win
    stats.gained+=+(!base.win&&y.win);stats.lost+=+(base.win&&!y.win)
    stats.baseTimeout+=+base.timeout;stats.timeout+=+y.timeout
    stats.chosen+=+(picks.live!=='base')
    stats.first+=+ok(picks.order[0]);stats.hits+=+picks.order.some(ok)
    stats.fixed+=+fixed.some(ok);stats.all+=+arms.some(ok)
    stats[base.win?'polished':'rescued']+=+picks.order.some(ok)
    stats.extra+=+(!before.some(b=>b.win)&&arms.some(k=>t[k].y.win))
    stats.distinct+=new Set([...before,...arms.map(k=>t[k].y)].map(a=>a.hash)).size-new Set(before.map(a=>a.hash)).size
  }
  return stats
}
