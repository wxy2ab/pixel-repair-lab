// Online player. Features always describe the visible first view of the
// active turn. No score, terrain key, hidden seat, move count or future view.
import {input,field} from './mistvale-evolution-inlet-lance-sentry-field.mjs'
import {actions,execute} from './mistvale-evolution-inlet-ferry-lineup.mjs'
import {update} from './mistvale-evolution-inlet-lance-market-learn.mjs'

const round=[4,6]
const entries=(xs,fn)=>Object.fromEntries(xs.map(k=>[k,fn(k)]))
const names=r=>actions.filter(a=>a.start===r).map(t=>t.name)
const bound=v=>Math.max(0,Math.min(1,v))
const dot=(x,w)=>x.reduce((v,t,j)=>v+t*w[j],0)
export const modes=['risk','wait','loss','lift']
export function create(f){
  const z=input(f).map(()=>0)
  const head=(l=26)=>({w:z.slice(),C:z.map((_,i)=>z.map((_,j)=>i===j?1/(i?l:5):0)),count:0})
  return {credit:entries(modes,()=>({saved:0,lost:0,time:0})),maps:0,
    heads:entries(round,r=>({base:head(9),arms:entries(names(r),()=>({rescue:head(),loss:head(),lift:head()}))}))}
}
const pick=s=>{
  let choice='base',value=0
  for(const [k,{saved,lost,time}] of Object.entries(s.credit)){
    const q=saved-lost-.15*time-.65*Math.sqrt(saved+lost)
    if(q>value){choice=k;value=q}
  }
  return choice
}
export function exportPolicy(s){
  return {maps:s.maps,route:pick(s),heads:entries(round,r=>{
    const h=s.heads[r]
    return {base:h.base.w.slice(),arms:entries(names(r),k=>entries(['rescue','loss','lift'],t=>h.arms[k][t].w.slice()))}
  })}
}
export function predict(h,f){
  const x=input(f),p=bound(.5+dot(x,h.base))
  const arms=Object.entries(h.arms).map(([name,v])=>{
    const rescue=bound(.2+dot(x,v.rescue)),loss=bound(.2+dot(x,v.loss))
    return {name,gain:rescue*(1-p),cost:loss*p,lift:dot(x,v.lift)}
  })
  return {p,arms}
}
export function step(model,f,rule=model.route){
  if(!f||model.maps<6||rule==='base'||!model.heads[f.round]||rule==='wait'&&f.round!==6)return 'base'
  const {p,arms}=predict(model.heads[f.round],f)
  if(rule==='loss'&&p>.35)return 'base'
  let best=rule==='loss'?.08:.05,choice='base'
  for(const t of arms){
    const merit=rule==='lift'?t.lift:t.gain-t.cost
    if(merit>best){best=merit;choice=t.name}
  }
  return choice
}
// For evaluation only. Per-step inference cannot look ahead. R6 is
// consulted only when the policy has actually held its R4 decision.
export function plan(model,views){
  const route=entries(modes,k=>{
    for(const r of round){
      const a=step(model,views[r]?.f,k)
      if(a!=='base')return a
    }
    return 'base'
  })
  return {route:{base:'base',...route,auto:route[model.route]??'base'},
    p:entries(round,r=>predict(model.heads[r],views[r].f).p)}
}
export function player(model,rule=model.route){
  return (M,ctx,base,record)=>{
    let active
    return v=>{
      if(!active&&v.config.sides===2&&v.config.victory==='leaders'&&round.includes(v.round)){
        const a=step(model,field(M,v),rule)
        if(a!=='base')active=execute(actions.find(t=>t.name===a))(M,ctx,base,record)
      }
      return (active??base)(v)
    }
  }
}
export function learn(s,pair,views,decisions){
  if(pair.length!==2||pair[0].i!==pair[1].i||pair.some((v,k)=>v.seat!==k))
    throw Error('Expected a sealed duel')
  for(const [k,{b,trials}] of pair.entries()){
    for(const mode of modes){
      const a=decisions[k].route[mode],y=a==='base'?b:trials[a].y,t=s.credit[mode]
      t.saved+=+(!b.win&&y.win);t.lost+=+(b.win&&!y.win);t.time+=+y.timeout- +b.timeout
    }
    for(const r of round){
      const h=s.heads[r],x=input(views[k][r].f)
      update(h.base,x,+b.win-.5,1)
      for(const [a,g] of Object.entries(h.arms)){
        const y=trials[a].y
        update(b.win?g.loss:g.rescue,x,Number(y.win!==b.win)-.2,1)
        update(g.lift,x,+y.win- +b.win-.15*(+y.timeout- +b.timeout),1)
      }
    }
  }
  s.maps++
}
