// Fit one estimate of the paired effect for each possible commitment.
// Pool sparse cases within game type. Reweight earlier observations by
// initiative, distance and force readiness, never by identifiers.
import {actions,gates,execute} from './mistvale-evolution-inlet-ferry-lineup.mjs'
import {position} from './mistvale-evolution-inlet-ferry-position.mjs'
import {strict} from './mistvale-evolution-inlet-contact-model.mjs'
import {improve} from './mistvale-evolution-inlet-ferry-learn.mjs'
const sum=(ts,f)=>ts.reduce((v,t)=>v+f(t),0)
const names=actions.map(t=>t.name)
const value=y=>+y.win-.15*Number(y.timeout)
export function similarity(x,z){
  if(x.city!==z.city)return 0
  const group=.5*Number(x.large===z.large)+.5*Number(x.visible===z.visible)
  const gap=Math.abs(x.lead-z.lead)+Math.abs(x.position-z.position)+Math.abs(x.advantage-z.advantage)*.4
  const force=Math.abs(x.power-z.power)+Math.abs(x.ranged-z.ranged)+Math.abs(x.mobile-z.mobile)+
    Math.abs(x.stock-z.stock)+Math.abs(x.covered-z.covered)*.35+Math.abs(x.exposed-z.exposed)*.5
  return .04+(x.second===z.second?1:.18)*(.12+.5*group*group+.38*Math.exp(-gap-force))
}
export function fit(rows){
  return rows.map(t=>({x:t.x,delta:Object.fromEntries(actions.map(({name})=>[
    name,value(t.trials[name].y)-value(t.b)]))}))
}
export function advantage(model,x,r){
  const options=actions.filter(q=>q.start===r)
  const weights=model.map(t=>similarity(x,t.x[r]))
  const mass=sum(weights,w=>w)
  if(mass<1)return []
  return options.map(({name})=>{
    let delta=0,noise=0,benefit=0
    for(const [j,t] of model.entries()){
      const d=weights[j]*t.delta[name]
      delta+=d;noise+=d*d
      if(d>0)benefit+=d
    }
    return {name,gain:benefit>=.65?(delta-.4*Math.sqrt(noise))/(mass+2):0}
  }).sort((a,b)=>b.gain-a.gain)
}
export function pick(model,x,r){
  if(!x)return 'base'
  const top=advantage(model,x,r)[0]
  return top?.gain>.015?top.name:'base'
}
export function live(model){
  return (M,ctx,base,record)=>{
    let selected
    return v=>{
      if(!selected&&gates.includes(v.round)&&v.config.sides===2&&v.config.victory==='leaders'){
        const name=pick(model,position(M,v),v.round)
        if(name!=='base')selected=execute(actions.find(t=>t.name===name))(M,ctx,base,record)
      }
      return (selected??base)(v)
    }
  }
}
export function simulate(t,order){
  return improve(t.b,t.offset,order,(name,cut,room)=>{
    const y=t.trials[name].y,n=y.actions-cut
    return n>room?{paid:room}:{paid:n,y}
  })
}
// Optimize the portfolio jointly. Once a prefix succeeds on a historical
// map, further credit on it requires a second strict improvement. Repeated
// or over-budget suffixes cannot earn a second hit.
export function portfolio(rows,x,b){
  const past=rows.filter(t=>t.x[1].city===x[1].city&&t.b.win===b.win)
  const fallback=names.filter(name=>name!=='release8').concat('release8')
  if(!past.length)return fallback
  const weights=past.map(t=>.4+.6*similarity(x[4],t.x[4]))
  const order=[]
  let remaining=fallback.slice()
  for(let j=0;j<4;j++){
    const current=past.map(t=>simulate(t,order))
    let high=-Infinity,choice
    for(const name of remaining){
      const proposal=order.concat(name)
      let score=0
      for(const [k,t] of past.entries()){
        const before=current[k],after=simulate(t,proposal)
        const extra=after.best.length>before.best.length
        const reward=extra?(before.best.length ? .35 : 1):0
        const cost=(after.spent-before.spent)/t.b.actions
        const r=t.trials[name].y,duplicate=order.some(a=>t.trials[a].y.hash===r.hash)
        const slack=before.spent<2*t.b.actions
        score+=weights[k]*(reward-.09*cost-(duplicate&&slack ? .18 : 0))
      }
      if(score>high){high=score;choice=name}
    }
    order.push(choice)
    remaining=remaining.filter(k=>k!==choice)
  }
  return order.concat(remaining)
}
export function decide(model,past,x,b){
  const route=gates.map(r=>pick(model,x[r],r)).find(k=>k!=='base')??'base'
  return {route,order:portfolio(past,x,b)}
}
export function statistics(rows){
  const out={seats:rows.length,budget:2*sum(rows,t=>t.b.actions),players:{},search:{}}
  for(const k of ['b','auto','shift']){
    out.players[k]={wins:sum(rows,t=>+t[k].win),saved:sum(rows,t=>+(!t.b.win&&t[k].win)),
      lost:sum(rows,t=>+(t.b.win&&!t[k].win)),timeouts:sum(rows,t=>+t[k].timeout)}
  }
  for(const k of ['fixed','auto','shift']){
    const result=t=>t.runs[k]
    out.search[k]={hit:sum(rows,t=>+!!result(t).best.length),saved:sum(rows,t=>+(!t.b.win&&!!result(t).best.length)),
      again:sum(rows,t=>Math.max(0,result(t).best.length-1)),spent:sum(rows,t=>result(t).spent)}
  }
  out.coverage=sum(rows,t=>+t.possible)
  out.risk=sum(rows,t=>+t.atRisk)
  return out
}
export function evaluate(t,guess,previous){
  const shift=guess.route==='base'?t.b:t.trials[guess.route].y
  const any=Object.values(t.trials)
  return {i:t.i,seat:t.seat,b:t.b,auto:previous.results.auto,shift,
    possible:any.some(v=>strict(t.b,v.y)),atRisk:t.b.win&&any.some(v=>!v.y.win),
    runs:{auto:previous.runs.auto,fixed:previous.runs.fixed,shift:simulate(t,guess.order)}}
}
